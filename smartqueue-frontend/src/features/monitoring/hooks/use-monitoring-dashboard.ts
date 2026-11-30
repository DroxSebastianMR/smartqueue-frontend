import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { monitoringService } from "@/features/monitoring/services/monitoring.service";
import type { DemoUsersRequest } from "@/features/monitoring/types/dashboard.types";

export function useMonitoringDashboard(runId?: string) {
  return useQuery({
    queryKey: ["monitoring", "dashboard", runId],
    queryFn: () => monitoringService.dashboard(runId),
    refetchInterval: query => query.state.data?.liveProgress && query.state.data.run?.status === 'RUNNING' ? 1_000 : 5_000,
  });
}

export function useExperimentRuns() {
  return useQuery({
    queryKey: ["monitoring", "runs"],
    queryFn: monitoringService.runs,
    refetchInterval: 5_000,
  });
}

export function useInjectDemoUsers(runId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DemoUsersRequest) => {
      if (!runId)
        throw new Error(
          "Selecciona una corrida activa antes de generar usuarios.",
        );
      return monitoringService.injectDemoUsers(runId, payload);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["monitoring", "dashboard"],
        }),
        queryClient.invalidateQueries({ queryKey: ["monitoring", "runs"] }),
      ]);
    },
  });
}
