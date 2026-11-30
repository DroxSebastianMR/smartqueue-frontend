import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { performance } from "node:perf_hooks";
import { getHeapStatistics } from "node:v8";
import { CacheStoreService } from "@/common/cache/cache-store.service";
import { PrismaService } from "@/common/prisma/prisma.service";

type ServiceState = "online" | "degraded" | "offline" | "disabled";
type Probe = { state: ServiceState; latencyMs: number | null };
type SystemSample = {
  at: string;
  eventLoopPercent: number | null;
  heapPercent: number;
  api: Probe;
  database: Probe;
  redis: Probe & { memoryBytes: number | null; memoryPercent: number | null };
  ml: Probe;
};

const intervalMs = 5_000;
const deadlineMs = 2_000;

async function probe<T>(operation: () => Promise<T>) {
  const start = performance.now();
  let timer: NodeJS.Timeout | undefined;
  try {
    const value = await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Tiempo de espera agotado")), deadlineMs);
      }),
    ]);
    return { value, latencyMs: Math.round(performance.now() - start) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

@Injectable()
export class SystemMonitorService implements OnModuleInit, OnModuleDestroy {
  private readonly history: SystemSample[] = [];
  private timer?: NodeJS.Timeout;
  private sampling = false;
  private previousLoop = performance.eventLoopUtilization();

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheStoreService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    void this.sample();
    this.timer = setInterval(() => void this.sample(), intervalMs).unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  snapshot() {
    return {
      intervalMs,
      uptimeSeconds: Math.floor(process.uptime()),
      history: this.history,
    };
  }

  private async sample() {
    if (this.sampling) return;
    this.sampling = true;
    try {
      const nextLoop = performance.eventLoopUtilization();
      const loop = performance.eventLoopUtilization(nextLoop, this.previousLoop);
      this.previousLoop = nextLoop;
      const heap = getHeapStatistics();
      const baseUrl = this.config.get("ML_SERVICE_URL", "http://localhost:5001");
      const [database, redis, ml] = await Promise.all([
        probe(() => this.prisma.$queryRaw`SELECT 1`),
        probe(() => this.cache.inspectRedis()),
        probe(async () => {
          const response = await fetch(new URL("/health", baseUrl), { signal: AbortSignal.timeout(1_800) });
          if (!response.ok) throw new Error("Servicio ML no disponible");
          const result: { model_loaded?: boolean } = await response.json();
          return result.model_loaded === true;
        }),
      ]);
      this.history.push({
        at: new Date().toISOString(),
        eventLoopPercent: loop.active + loop.idle > 0 ? Math.min(100, Math.max(0, loop.utilization * 100)) : null,
        heapPercent: heap.used_heap_size / heap.heap_size_limit * 100,
        api: { state: "online", latencyMs: null },
        database: { state: database ? "online" : "offline", latencyMs: database?.latencyMs ?? null },
        redis: {
          state: !redis ? "offline" : redis.value ? "online" : "disabled",
          latencyMs: redis?.value?.latencyMs ?? null,
          memoryBytes: redis?.value?.memoryBytes ?? null,
          memoryPercent: redis?.value?.memoryPercent ?? null,
        },
        ml: { state: !ml ? "offline" : ml.value ? "online" : "degraded", latencyMs: ml?.latencyMs ?? null },
      });
      if (this.history.length > 60) this.history.shift();
    } finally {
      this.sampling = false;
    }
  }
}
