import { Module } from "@nestjs/common";
import { HealthController } from "@/modules/health/controllers/health.controller";
import { AuthModule } from "@/modules/auth/auth.module";
import { SystemMonitorController } from "./controllers/system-monitor.controller";
import { SystemMonitorService } from "./services/system-monitor.service";

@Module({
  imports: [AuthModule],
  controllers: [HealthController, SystemMonitorController],
  providers: [SystemMonitorService],
})
export class HealthModule {}
