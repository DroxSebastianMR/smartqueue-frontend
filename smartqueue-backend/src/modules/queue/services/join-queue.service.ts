import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "@/common/prisma/prisma.service";
import { CacheStoreService } from "@/common/cache/cache-store.service";
import { invalidateDashboardCache } from "@/modules/metrics/services/invalidate-dashboard-cache";
import { QueueCacheService } from "@/modules/queue/services/queue-cache.service";
import { OperationalTelemetryService } from "@/modules/metrics/services/operational-telemetry.service";

import {
  QUEUE_REPOSITORY,
  type QueueRepository,
} from "@/modules/queue/repositories/queue.repository";

@Injectable()
export class JoinQueueService {
  constructor(
    @Inject(QUEUE_REPOSITORY) private readonly queue: QueueRepository,
    private readonly cache: CacheStoreService,
    private readonly queueCache: QueueCacheService,
    private readonly telemetry: OperationalTelemetryService,
    private readonly db: PrismaService,
  ) {}
  async execute(eventId: string, participantToken: string) {
    const event = await this.db.event.findUnique({ where: { id: eventId }, select: { showtimeId: true } });
    if (event?.showtimeId) throw new ForbiddenException("Usa el acceso de la función");
    const entry = await this.telemetry.capture(
      { requestType: "QUEUE_JOIN", eventId, participantToken },
      () => this.queue.join(eventId, participantToken),
    );
    await this.queueCache.invalidate(eventId);
    await invalidateDashboardCache(this.cache);
    return { ...entry, turnNumber: Number(entry.turnNumber) };
  }
}
