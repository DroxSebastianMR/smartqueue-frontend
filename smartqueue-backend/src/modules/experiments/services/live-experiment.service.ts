import { ConflictException, ForbiddenException, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { CacheStoreService } from "@/common/cache/cache-store.service";
import { PrismaService } from "@/common/prisma/prisma.service";
import { AdmissionOrchestratorService } from "@/modules/admission/services/admission-orchestrator.service";
import { RunAdmissionService } from "@/modules/admission/services/run-admission.service";
import { invalidateDashboardCache } from "@/modules/metrics/services/invalidate-dashboard-cache";
import { ConfirmPurchaseService } from "@/modules/sales/services/confirm-purchase.service";
import { ReserveTicketsService } from "@/modules/sales/services/reserve-tickets.service";
import { ExperimentsService } from "./experiments.service";
import { InjectDemoUsersService } from "./inject-demo-users.service";
import { liveDemoGenerator, liveDemoMaxSeconds, type LiveDemoProfile } from "../live-demo-profile";

const windowMs = 10_000;
const initialLimit = 12;
const activeStatuses = ["ADMITTED", "RESERVED"] as const;
const leaseMs = 10_000;
const leaseExpiry = () => new Date(Date.now() + leaseMs).toISOString();

class SimulatedCheckoutTimeout extends Error {}

@Injectable()
export class LiveExperimentService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LiveExperimentService.name);
  private readonly shutdown = new AbortController();
  private readonly owner = randomUUID();
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly db: PrismaService,
    private readonly config: ConfigService,
    private readonly cache: CacheStoreService,
    private readonly experiments: ExperimentsService,
    private readonly demoUsers: InjectDemoUsersService,
    private readonly admission: AdmissionOrchestratorService,
    private readonly admit: RunAdmissionService,
    private readonly reserve: ReserveTicketsService,
    private readonly confirm: ConfirmPurchaseService,
  ) {}

  onModuleInit() {
    if (this.config.get("NODE_ENV") !== "development") return;
    this.timer = setInterval(() => void this.recover(), 2_000).unref();
    void this.recover();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
    this.shutdown.abort();
  }

  async start(count: number, profile: LiveDemoProfile) {
    if (this.config.get("NODE_ENV") !== "development") {
      throw new ForbiddenException("La simulación está disponible en el entorno de desarrollo");
    }
    const now = new Date();
    const run = await this.db.$transaction(async tx => {
        const [lock] = await tx.$queryRaw<{ acquired: boolean }[]>`SELECT pg_try_advisory_xact_lock(804192, 1) AS acquired`;
        if (!lock.acquired) throw new ConflictException("Se está iniciando otra simulación");
        if (await tx.experimentRun.count({ where: { generatorVersion: liveDemoGenerator, status: "RUNNING" } })) {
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
            eventId: event.id, generatorVersion: liveDemoGenerator, scenario: profile === "PRESSURE" ? "STEPPED" : "NORMAL", controlMode: "PREDICTIVE",
            seed: 0, durationSeconds: liveDemoMaxSeconds, windowSeconds: windowMs / 1_000,
            minLimit: 2, maxLimit: 30, currentLimit: initialLimit, fixedLimit: initialLimit,
            arrivalProfile: { participants: count, profile },
          },
          select: { id: true, eventId: true, durationSeconds: true },
        });
    });
    void this.recover();
    return { id: run.id, count, durationSeconds: run.durationSeconds };
  }

  private async recover() {
    if (this.running || this.shutdown.signal.aborted) return;
    this.running = true;
    try {
      const job = await this.db.$transaction(async tx => {
        // A short row lock assigns one worker. A lease expires if the process is killed.
        const [claimed] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM "ExperimentRun"
          WHERE "generatorVersion" = ${liveDemoGenerator} AND status = 'RUNNING'
            AND COALESCE("arrivalProfile"->>'leaseUntil', '') <= ${new Date().toISOString()}
          ORDER BY "startedAt"
          LIMIT 1 FOR UPDATE SKIP LOCKED
        `;
        if (!claimed) return null;
        const run = await tx.experimentRun.findUniqueOrThrow({ where: { id: claimed.id } });
        const saved = run.arrivalProfile as Prisma.JsonObject | null;
        const count = saved?.participants;
        if (typeof count !== "number" || !Number.isInteger(count) || count < 5 || count > 1000) {
          await tx.experimentRun.update({ where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date() } });
          return null;
        }
        const profile: LiveDemoProfile = saved?.profile === "PRESSURE" ? "PRESSURE" : "NORMAL";
        await tx.experimentRun.update({
          where: { id: run.id },
          data: { arrivalProfile: { participants: count, profile, owner: this.owner, leaseUntil: leaseExpiry() } },
        });
        return { run, count, profile };
      });
      if (job) await this.execute(job.run.id, job.run.eventId, job.count, job.profile, job.run.currentLimit);
    } catch (error) {
      if (!this.shutdown.signal.aborted) {
        this.logger.warn(`No se pudo recuperar la simulación: ${error instanceof Error ? error.message : "Error desconocido"}`);
      }
    } finally {
      this.running = false;
    }
  }

  private async execute(runId: string, eventId: string, count: number, profile: LiveDemoProfile, initial: number) {
    const lostLease = new AbortController();
    const signal = AbortSignal.any([this.shutdown.signal, lostLease.signal]);
    let renewedAt = Date.now();
    let renewing = false;
    const heartbeat = setInterval(async () => {
      if (renewing || signal.aborted) return;
      renewing = true;
      try {
        const changed = await this.db.$executeRaw`
          UPDATE "ExperimentRun"
          SET "arrivalProfile" = jsonb_set("arrivalProfile", '{leaseUntil}', to_jsonb(${leaseExpiry()}::text))
          WHERE id = ${runId} AND status = 'RUNNING' AND "arrivalProfile"->>'owner' = ${this.owner}
        `;
        if (changed === 0) lostLease.abort();
        else renewedAt = Date.now();
      } catch {
        if (Date.now() - renewedAt >= leaseMs - 2_000) lostLease.abort();
      } finally {
        renewing = false;
      }
    }, 2_000).unref();
    try {
      const [existing, closed] = await Promise.all([
        this.db.queueEntry.count({ where: { eventId } }),
        this.db.metricWindow.count({ where: { runId, prediction: { is: { failureReason: null } } } }),
      ]);
      // Start the arrivals inside a full telemetry window, independently of request timing.
      const boundary = (Math.floor(Date.now() / windowMs) + 1) * windowMs;
      await delay(Math.max(0, boundary + 50 - Date.now()), undefined, { signal });
      if (existing < count) {
        await this.demoUsers.execute(runId, { count: count - existing, admitImmediately: 0 });
        await delay(1_500, undefined, { signal });
      }
      let limit = initial;
      const timedOut = new Set<string>();
      const maxWindows = liveDemoMaxSeconds * 1_000 / windowMs;
      for (let index = closed; index < maxWindows; index++) {
        const end = boundary + (index - closed + 1) * windowMs;
        const pressure = profile === "PRESSURE" && (index === 1 || index === 2);
        let drained = false;
        while (Date.now() < end - 150) {
          await delay(450, undefined, { signal });
          if (Date.now() >= end - (pressure ? 1_600 : 150)) break;
          const active = await this.db.queueEntry.count({ where: { eventId, status: { in: [...activeStatuses] } } });
          if (active < limit) await this.admit.execute(eventId, limit - active);
          const buyers = await this.db.queueEntry.findMany({
            where: { eventId, status: { in: [...activeStatuses] }, accessExpiresAt: { gt: new Date() } },
            orderBy: { turnNumber: "asc" }, take: limit, select: { id: true, turnNumber: true },
          });
          if (!buyers.length) {
            drained = !await this.db.queueEntry.count({ where: { eventId, status: { in: ["WAITING", ...activeStatuses] } } });
            break;
          }
          await Promise.all(buyers.map(async buyer => {
            try {
              const reservation = await this.reserve.execute(eventId, buyer.id, 1, pressure ? async () => {
                await delay(1_100, undefined, { signal });
                if (buyer.turnNumber % 7n === 0n && !timedOut.has(buyer.id)) {
                  timedOut.add(buyer.id);
                  throw new SimulatedCheckoutTimeout("Timeout simulado del checkout");
                }
              } : undefined);
              await this.confirm.execute(reservation.id);
            } catch (error) {
              if (!(error instanceof SimulatedCheckoutTimeout) && !signal.aborted) {
                this.logger.warn(`Compra simulada fallida en ${runId}: ${error instanceof Error ? error.message : "Error desconocido"}`);
              }
            }
          }));
        }
        await delay(Math.max(0, end + 40 - Date.now()), undefined, { signal });
        const decision = await this.admission.execute(runId, new Date(end));
        limit = decision.appliedLimit;
        if (drained) {
          await this.experiments.finish(runId);
          return;
        }
      }
      if (!signal.aborted) await this.experiments.fail(runId);
    } catch (error) {
      if (!signal.aborted) {
        this.logger.warn(`Simulación interrumpida ${runId}: ${error instanceof Error ? error.message : "Error desconocido"}`);
        await this.experiments.fail(runId).catch(() => undefined);
      }
    } finally {
      clearInterval(heartbeat);
      await invalidateDashboardCache(this.cache, runId);
    }
  }
}
