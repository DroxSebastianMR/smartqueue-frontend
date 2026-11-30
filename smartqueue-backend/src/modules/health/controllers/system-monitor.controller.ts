import { Controller, Get, Header, UseGuards } from "@nestjs/common";
import { Permissions } from "@/modules/auth/decorators/permissions.decorator";
import { Permission } from "@/modules/auth/enums/permission.enum";
import { AccessTokenGuard } from "@/modules/auth/guards/access-token.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { SystemMonitorService } from "../services/system-monitor.service";

@UseGuards(AccessTokenGuard, PermissionsGuard)
@Permissions(Permission.METRICS_READ)
@Controller("admin/system-monitor")
export class SystemMonitorController {
  constructor(private readonly monitor: SystemMonitorService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  snapshot() {
    return this.monitor.snapshot();
  }
}
