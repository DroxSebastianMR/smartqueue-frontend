import { randomUUID } from "node:crypto";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ExperimentStatus, QueueStatus } from "@prisma/client";

import { CacheStoreService } from "@/common/cache/cache-store.service";
import { PrismaService } from "@/common/prisma/prisma.service";
import { InjectDemoUsersDto } from "@/modules/experiments/dto/inject-demo-users.dto";
import { invalidateDashboardCache } from "@/modules/metrics/services/invalidate-dashboard-cache";
import { QueueCacheService } from "@/modules/queue/services/queue-cache.service";

/** Creates deterministic-order laboratory participants so FIFO can be demonstrated safely. */
@Injectable()
export class InjectDemoUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheStoreService,
    private readonly queueCache: QueueCacheService,
  ) {}

  async execute(runId: string, dto: InjectDemoUsersDto) {
    const snapshot = await this.prisma.$transaction(async (tx) => {
      const run = await tx.experimentRun.findUnique({ where: { id: runId } });
      if (!run) throw new NotFoundException("Experiment not found");
      if (run.status !== ExperimentStatus.RUNNING) {
        throw new BadRequestException(
          "Demo users can only be added to a running experiment",
        );
      }

      // Same per-event lock used by normal queue admission: no duplicate or reordered turns.
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = ${run.eventId} FOR UPDATE`;
      const maximum = await tx.queueEntry.aggregate({
        where: { eventId: run.eventId },
        _max: { turnNumber: true },
      });
      const baseTurn = maximum._max.turnNumber ?? 0n;
      await tx.queueEntry.createMany({
        data: Array.from({ length: dto.count }, (_, index) => ({
          eventId: run.eventId,
          participantToken: `demo-${run.id}-${randomUUID()}`,
          turnNumber: baseTurn + BigInt(index + 1),
        })),
      });

      const active = await tx.queueEntry.count({
        where: {
          eventId: run.eventId,
          status: { in: [QueueStatus.ADMITTED, QueueStatus.RESERVED] },
        },
      });
      const freeSlots = Math.max(0, run.currentLimit - active);
      const requestedAdmissions = Math.min(dto.admitImmediately, freeSlots);
      const candidates = requestedAdmissions
        ? await tx.queueEntry.findMany({
            where: { eventId: run.eventId, status: QueueStatus.WAITING },
            orderBy: { turnNumber: "asc" },
            take: requestedAdmissions,
          })
        : [];
      if (candidates.length) {
        const now = new Date();
        const accessExpiresAt = new Date(now.getTime() + 300_000);
        await Promise.all(
          candidates.map((entry) =>
            tx.queueEntry.update({
              where: { id: entry.id },
              data: {
                status: QueueStatus.ADMITTED,
                admittedAt: now,
                accessExpiresAt,
              },
            }),
          ),
        );
      }

      const [waiting, admitted, lastAdmitted, firstWaiting] = await Promise.all(
        [
          tx.queueEntry.count({
            where: { eventId: run.eventId, status: QueueStatus.WAITING },
          }),
          tx.queueEntry.count({
            where: { eventId: run.eventId, status: QueueStatus.ADMITTED },
          }),
          tx.queueEntry.findFirst({
            where: { eventId: run.eventId, status: QueueStatus.ADMITTED },
            orderBy: { turnNumber: "desc" },
            select: { turnNumber: true },
          }),
          tx.queueEntry.findFirst({
            where: { eventId: run.eventId, status: QueueStatus.WAITING },
            orderBy: { turnNumber: "asc" },
            select: { turnNumber: true },
          }),
        ],
      );
      const total = waiting + admitted;
      const fifoPreserved =
        !lastAdmitted ||
        !firstWaiting ||
        lastAdmitted.turnNumber < firstWaiting.turnNumber;

      return {
        eventId: run.eventId,
        created: dto.count,
        admittedNow: candidates.length,
        total,
        waiting,
        admitted,
        waitingPercentage: total
          ? Number(((waiting / total) * 100).toFixed(1))
          : 0,
        admittedPercentage: total
          ? Number(((admitted / total) * 100).toFixed(1))
          : 0,
        fifoIntegrityPercentage: fifoPreserved ? 100 : 0,
        lastTurn: Number(baseTurn + BigInt(dto.count)),
      };
    }, {
      // Supabase adds network latency; a laboratory batch can legitimately exceed
      // Prisma's default five-second interactive transaction window.
      maxWait: 10_000,
      timeout: 30_000,
    });
    await invalidateDashboardCache(this.cache);
    await this.queueCache.invalidate(snapshot.eventId);
    const { eventId: _eventId, ...response } = snapshot;
    return response;
  }
}
