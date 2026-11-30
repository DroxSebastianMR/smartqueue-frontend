import type {
  DemoUsersRequest,
  DemoUsersResult,
  MonitoringDashboard,
  ExperimentRunSummary,
} from "@/features/monitoring/types/dashboard.types";
import { apiGet, apiPost } from "@/infrastructure/api/client/axios.instance";
import { API_ENDPOINTS } from "@/infrastructure/api/endpoints";

export type SystemProbe = { state: 'online' | 'degraded' | 'offline' | 'disabled'; latencyMs: number | null };
export type SystemSnapshot = {
  intervalMs: number;
  uptimeSeconds: number;
  history: {
    at: string;
    eventLoopPercent: number | null;
    heapPercent: number;
    api: SystemProbe;
    database: SystemProbe;
    redis: SystemProbe & { memoryBytes: number | null; memoryPercent: number | null };
    ml: SystemProbe;
  }[];
};

export const monitoringService = {
  system: () => apiGet<SystemSnapshot>('/admin/system-monitor'),
  startLive: (input: { count: number; profile: 'NORMAL' | 'PRESSURE' }) =>
    apiPost<{ id: string; count: number; durationSeconds: number }>('/experiments/live-demo', input),
  dashboard: (runId?: string): Promise<MonitoringDashboard> =>
    apiGet(
      API_ENDPOINTS.METRICS.DASHBOARD +
        (runId ? `?runId=${encodeURIComponent(runId)}` : ""),
    ),
  runs: (): Promise<ExperimentRunSummary[]> => apiGet("/experiments"),
  injectDemoUsers: (
    runId: string,
    payload: DemoUsersRequest,
  ): Promise<DemoUsersResult> =>
    apiPost(API_ENDPOINTS.EXPERIMENTS.DEMO_USERS(runId), payload),
};
