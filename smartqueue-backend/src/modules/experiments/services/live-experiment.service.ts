import { ConflictException, ForbiddenException, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { CacheStoreService } from "@/common/cache/cache-store.service";
import { PrismaService } from "@/common/prisma/prisma.service";
import { AdmissionOrchestratorService } from "@/modules/admission/services/admission-orchestrator.service";
import { invalidateDashboardCache } from "@/modules/metrics/services/invalidate-dashboard-cache";
import { ConfirmPurchaseService } from "@/modules/sales/services/confirm-purchase.service";
import { ReserveTicketsService } from "@/modules/sales/services/reserve-tickets.service";
import { ExperimentsService } from "./experiments.service";
import { InjectDemoUsersService } from "./inject-demo-users.service";

const generator = "admin-live-demo-v1";
const windows = 5;
const windowMs = 10_000;
const initialLimit = 12;
const staleAfterMs = 120_000;

@Injectable()
export class LiveExperimentService implements OnModuleDestroy {
  private readonly logger = new Logger(LiveExperimentService.name);
  private readonly shutdown = new AbortController();
  private running = false;

  constructor(
    private readonly db: PrismaService,
    private readonly config: ConfigService,
    private readonly cache: CacheStoreService,
    private readonly experiments: ExperimentsService,
    private readonly demoUsers: InjectDemoUsersService,
    private readonly admission: AdmissionOrchestratorService,
    private readonly reserve: ReserveTicketsService,
    private readonly confirm: ConfirmPurchaseService,
  ) {}

  onModuleDestroy() {
    this.shutdown.abort();
  }

  async start(count: number) {
    if (this.config.get("NODE_ENV") !== "development") {
      throw new ForbiddenException("La simulación está disponible en el entorno de desarrollo");
    }
    if (this.running) throw new ConflictException("Ya hay una simulación en curso");
    this.running = true;
    try {
      const now = new Date();
      const run = await this.db.$transaction(async tx => {
        const [lock] = await tx.$queryRaw<{ acquired: boolean }[]>`SELECT pg_try_advisory_xact_lock(804192, 1) AS acquired`;
        if (!lock.acquired) throw new ConflictException("Se está iniciando otra simulación");
        await tx.experimentRun.updateMany({
          where: { generatorVersion: generator, status: "RUNNING", startedAt: { lt: new Date(now.getTime() - staleAfterMs) } },
          data: { status: "FAILED", finishedAt: now },
        });
        if (await tx.experimentRun.count({ where: { generatorVersion: generator, status: "RUNNING" } })) {
          throw new ConflictException("Ya hay una simulación en curso");
        }
        const event = await tx.event.create({
          data: {
            name: "Laboratorio SmartQueue ML", slug: `laboratorio-${randomUUID()}`,
            description: "Evento aislado para participantes y transacciones simulados.",
            startsAt: now, isActive: false, capacity: count, availableStock: count,
          },
        });
        return tx.experimentRun.create({
          data: {
            eventId: event.id, generatorVersion: generator, scenario: "STEPPED", controlMode: "PREDICTIVE",
            seed: 0, durationSeconds: windows * windowMs / 1_000, windowSeconds: windowMs / 1_000,
            minLimit: 2, maxLimit: 30, currentLimit: initialLimit, fixedLimit: initialLimit,
            arrivalProfile: { participants: count },
          },
          select: { id: true, eventId: true, durationSeconds: true },
        });
      });
      void this.execute(run.id, run.eventId, count);
      return { id: run.id, count, durationSeconds: run.durationSeconds };
    } catch (error) {
      this.running = false;
      throw error;
    }
  }

  private async execute(runId: string, eventId: string, count: number) {
    const signal = this.shutdown.signal;
    try {
      // Start the arrivals inside a full telemetry window, independently of request timing.
      const boundary = Math.ceil(Date.now() / windowMs) * windowMs;
      await delay(Math.max(0, boundary + 50 - Date.now()), undefined, { signal });
      for (let index = 0; index < windows; index++) {
        const batch = Math.floor(count * (index + 1) / windows) - Math.floor(count * index / windows);
        await this.demoUsers.execute(runId, { count: batch, admitImmediately: index === 0 ? initialLimit : 1 });
        const buyers = await this.db.queueEntry.findMany({
          where: { eventId, status: "ADMITTED", accessExpiresAt: { gt: new Date() } },
          orderBy: { turnNumber: "asc" }, take: 4, select: { id: true },
        });
        // Exercise the same reservation and checkout services that record operational telemetry.
        for (const buyer of buyers) {
          try {
            const reservation = await this.reserve.execute(eventId, buyer.id, 1);
            await this.confirm.execute(reservation.id);
          } catch (error) {
            this.logger.warn(`Compra simulada fallida en ${runId}: ${error instanceof Error ? error.message : "Error desconocido"}`);
          }
        }
        const end = boundary + (index + 1) * windowMs;
        await delay(Math.max(0, end + 40 - Date.now()), undefined, { signal });
        await this.admission.execute(runId, new Date(end));
      }
      await this.experiments.finish(runId);
    } catch (error) {
      this.logger.warn(`Simulación interrumpida ${runId}: ${error instanceof Error ? error.message : "Error desconocido"}`);
      await this.experiments.fail(runId).catch(() => undefined);
    } finally {
      this.running = false;
      await invalidateDashboardCache(this.cache, runId);
    }
  }
}
