import { ConflictException, HttpStatus, Injectable, Logger, NotFoundException, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import { AppException } from "@/common/exceptions/app.exception";
import { AuthErrorCode } from "@/modules/auth/enums/auth-error-code.enum";
import { AuthService } from "@/modules/auth/services/auth.service";
import { AdmissionOrchestratorService } from "@/modules/admission/services/admission-orchestrator.service";
import { OperationalTelemetryService } from "@/modules/metrics/services/operational-telemetry.service";
import { isShowtimeBookable, publicShowtimeGenerator } from "./showtime-availability";

const initialLimit = 12;
const accessMs = 300_000;
const windowMs = 10_000;
const waitingIdleMs = 90_000;
const activeEntries = ["ADMITTED", "RESERVED"] as const;
const showtimeScope = {
  movieVersion: { include: { movie: { select: { title: true, smartQueueEnabled: true, publicationStatus: true } } } },
  auditorium: { include: { cinema: true } },
  smartQueueEvent: { select: { id: true } },
} satisfies Prisma.ShowtimeInclude;

@Injectable()
export class ShowtimeAdmissionService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ShowtimeAdmissionService.name);
  private timer?: NodeJS.Timeout;
  private sweeping = false;

  constructor(
    private readonly db: PrismaService,
    private readonly auth: AuthService,
    private readonly admission: AdmissionOrchestratorService,
    private readonly telemetry: OperationalTelemetryService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === "test") return;
    this.timer = setInterval(() => void this.sweep(), 3_000).unref();
  }

  onModuleDestroy() { clearInterval(this.timer); }

  private async find(id: string) {
    const show = await this.db.showtime.findUnique({ where: { id }, include: showtimeScope });
    if (!show) throw new NotFoundException("La función no existe");
    return show;
  }

  async enter(id: string, userId: string) {
    const show = await this.find(id);
    const movie = show.movieVersion.movie;
    if (!movie.smartQueueEnabled) return { state: "DIRECT" } as const;
    if (movie.publicationStatus !== "PUBLISHED" || !isShowtimeBookable(show, show.auditorium, new Date())) {
      return { state: "CLOSED", opensAt: show.bookingOpensAt } as const;
    }

    if (!show.smartQueueEvent) {
      await this.db.event.createMany({
        data: [{
          showtimeId: id, slug: `showtime-${id}`, name: movie.title, description: "Control de acceso a la selección de butacas",
          startsAt: show.startsAt, capacity: show.auditorium.capacity, availableStock: 0, isActive: false,
        }],
        skipDuplicates: true,
      });
    }
    const event = show.smartQueueEvent ?? await this.db.event.findUniqueOrThrow({ where: { showtimeId: id }, select: { id: true } });
    const token = `checkout:${userId}`;
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${event.id} FOR UPDATE`;
      const now = new Date();
      const current = await tx.showtime.findUniqueOrThrow({ where: { id }, include: showtimeScope });
      if (!current.movieVersion.movie.smartQueueEnabled) return { state: "DIRECT" } as const;
      if (current.movieVersion.movie.publicationStatus !== "PUBLISHED" || !isShowtimeBookable(current, current.auditorium, now)) {
        return { state: "CLOSED", opensAt: current.bookingOpensAt } as const;
      }
      const run = await tx.experimentRun.findFirst({ where: { eventId: event.id, generatorVersion: publicShowtimeGenerator, status: "RUNNING" } })
        ?? await tx.experimentRun.create({ data: {
          eventId: event.id, scenario: "NORMAL", controlMode: "PREDICTIVE", seed: 0, generatorVersion: publicShowtimeGenerator,
          durationSeconds: Math.max(1, Math.ceil((current.startsAt.getTime() - now.getTime()) / 1_000)),
          minLimit: 2, maxLimit: 30, currentLimit: initialLimit, fixedLimit: initialLimit,
        } });
      const key = { eventId_participantToken: { eventId: event.id, participantToken: token } };
      await this.expireIdleWaiting(event.id, now, tx);
      let entry = await tx.queueEntry.findUnique({ where: key });
      if (entry?.status === "ADMITTED" && entry.accessExpiresAt && entry.accessExpiresAt > now) {
        return { state: "ADMITTED", turn: Number(entry.turnNumber), expiresAt: entry.accessExpiresAt } as const;
      }
      if (!entry || entry.status !== "WAITING") {
        const turns = await tx.queueEntry.aggregate({ where: { eventId: event.id }, _max: { turnNumber: true } });
        const data = { turnNumber: (turns._max.turnNumber ?? 0n) + 1n, status: "WAITING" as const, admittedAt: null, accessExpiresAt: null, createdAt: now };
        entry = await tx.queueEntry.upsert({ where: key, create: { ...data, eventId: event.id, participantToken: token }, update: data });
      } else {
        await tx.queueEntry.update({ where: { id: entry.id }, data: { updatedAt: now } });
      }
      const inCheckout = await tx.queueEntry.count({
        where: { eventId: event.id, status: { in: [...activeEntries] }, accessExpiresAt: { gt: now } },
      });
      const ahead = await tx.queueEntry.count({
        where: { eventId: event.id, status: "WAITING", turnNumber: { lt: entry.turnNumber } },
      });
      if (ahead === 0 && inCheckout < run.currentLimit) {
        const expiresAt = new Date(Math.min(current.startsAt.getTime(), now.getTime() + accessMs));
        await tx.queueEntry.update({ where: { id: entry.id }, data: { status: "ADMITTED", admittedAt: now, accessExpiresAt: expiresAt } });
        return { state: "ADMITTED", turn: Number(entry.turnNumber), expiresAt } as const;
      }
      return { state: "WAITING", turn: Number(entry.turnNumber), ahead } as const;
    });
  }

  async release(id: string, userId: string) {
    const show = await this.find(id);
    const eventId = show.smartQueueEvent?.id;
    if (!eventId) return;
    await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${eventId} FOR UPDATE`;
      await tx.queueEntry.updateMany({
        where: { eventId, participantToken: `checkout:${userId}`, status: { in: ["WAITING", "ADMITTED"] } },
        data: { status: "CANCELLED", accessExpiresAt: null },
      });
    });
  }

  async withAccess<T>(id: string, authorization: string | undefined, operation: () => Promise<T>, quote = false) {
    const show = await this.find(id);
    if (!show.movieVersion.movie.smartQueueEnabled) return operation();
    if (show.movieVersion.movie.publicationStatus !== "PUBLISHED" || !isShowtimeBookable(show, show.auditorium, new Date())) {
      throw new ConflictException("La venta de esta función está cerrada");
    }
    const [scheme, token] = authorization?.split(" ") ?? [];
    if (scheme !== "Bearer" || !token) {
      throw new AppException(AuthErrorCode.TOKEN_INVALID, "Inicia sesión para ingresar a la venta", HttpStatus.UNAUTHORIZED);
    }
    const user = await this.auth.verify(token);
    const eventId = show.smartQueueEvent?.id;
    const entry = eventId && await this.db.queueEntry.findFirst({
      where: { eventId, participantToken: `checkout:${user.id}`, status: "ADMITTED", accessExpiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (!eventId || !entry) throw new AppException("SHOWTIME_ADMISSION_REQUIRED", "Espera tu turno antes de seleccionar butacas", HttpStatus.FORBIDDEN);
    return quote ? this.telemetry.capture({ requestType: "TICKET_QUOTE", eventId, queueEntryId: entry.id }, operation) : operation();
  }

  private expireIdleWaiting(eventId: string, now: Date, db: Prisma.TransactionClient) {
    return db.queueEntry.updateMany({
      where: { eventId, status: "WAITING", updatedAt: { lt: new Date(now.getTime() - waitingIdleMs) } },
      data: { status: "EXPIRED" },
    });
  }

  private async sweep() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const now = new Date();
      const boundary = new Date(Math.floor(now.getTime() / windowMs) * windowMs);
      const runs = await this.db.experimentRun.findMany({
        where: { generatorVersion: publicShowtimeGenerator, status: "RUNNING" },
        include: { event: { include: { showtime: { include: showtimeScope } } } },
      });
      for (const run of runs) {
        const show = run.event.showtime;
        if (!show || !show.movieVersion.movie.smartQueueEnabled || show.movieVersion.movie.publicationStatus !== "PUBLISHED" || !isShowtimeBookable(show, show.auditorium, now)) {
          await this.db.experimentRun.updateMany({ where: { id: run.id, status: "RUNNING" }, data: { status: "COMPLETED", finishedAt: now } });
          continue;
        }
        if (boundary.getTime() - run.startedAt.getTime() < windowMs) continue;
        await this.db.$transaction(async tx => {
          const [lock] = await tx.$queryRaw<{ acquired: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtext(${run.id}), 2) AS acquired`;
          if (!lock.acquired) return;
          await this.expireIdleWaiting(run.eventId, now, this.db);
          const pending = await tx.queueEntry.findFirst({
            where: { eventId: run.eventId, OR: [{ status: "WAITING" }, { status: "ADMITTED", accessExpiresAt: { gt: now } }] },
            select: { id: true },
          });
          const recentQuote = pending ? null : await tx.operationalRequestLog.findFirst({
            where: { runId: run.id, timestamp: { gt: new Date(boundary.getTime() - windowMs) } },
            select: { id: true },
          });
          if (!pending && !recentQuote) return;
          const window = await tx.metricWindow.findUnique({ where: { runId_windowEnd: { runId: run.id, windowEnd: boundary } }, include: { prediction: true } });
          if (!window?.prediction) await this.admission.execute(run.id, boundary);
        }, { timeout: 10_000 });
      }
    } catch (error) {
      this.logger.warn(`No se pudo actualizar la admisión de cartelera: ${error instanceof Error ? error.message : "Error desconocido"}`);
    } finally {
      this.sweeping = false;
    }
  }
}
