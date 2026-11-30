import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";

import { Permissions } from "@/modules/auth/decorators/permissions.decorator";
import { Permission } from "@/modules/auth/enums/permission.enum";
import { AccessTokenGuard } from "@/modules/auth/guards/access-token.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { StartExperimentDto } from "@/modules/experiments/dto/start-experiment.dto";
import { DemoQueueResponseDto } from "@/modules/experiments/dto/demo-queue-response.dto";
import { InjectDemoUsersDto } from "@/modules/experiments/dto/inject-demo-users.dto";
import { ExperimentsService } from "@/modules/experiments/services/experiments.service";
import { InjectDemoUsersService } from "@/modules/experiments/services/inject-demo-users.service";
import { StartLiveExperimentDto } from "../dto/start-live-experiment.dto";
import { LiveExperimentService } from "../services/live-experiment.service";

@ApiTags("experiments")
@ApiBearerAuth("access-token")
@UseGuards(AccessTokenGuard, PermissionsGuard)
@Controller("experiments")
export class ExperimentsController {
  constructor(
    private readonly experiments: ExperimentsService,
    private readonly demoUsers: InjectDemoUsersService,
    private readonly liveExperiment: LiveExperimentService,
  ) {}

  @Post()
  @Permissions(Permission.QUEUE_CONTROL)
  @ApiOperation({ summary: "Iniciar una corrida reproducible" })
  start(@Body() dto: StartExperimentDto) {
    return this.experiments.start(dto);
  }

  @Post("live-demo")
  @Permissions(Permission.QUEUE_CONTROL)
  @ApiOperation({ summary: "Ejecutar una demostración predictiva aislada" })
  startLive(@Body() dto: StartLiveExperimentDto) {
    return this.liveExperiment.start(dto.count, dto.profile);
  }

  @Post(":id/demo-users")
  @Permissions(Permission.QUEUE_CONTROL)
  @ApiOperation({
    summary:
      "Crear usuarios demostrativos y comprobar el orden FIFO de una corrida",
  })
  @ApiParam({ name: "id", format: "uuid" })
  @ApiCreatedResponse({ type: DemoQueueResponseDto })
  injectDemoUsers(@Param("id") id: string, @Body() dto: InjectDemoUsersDto) {
    return this.demoUsers.execute(id, dto);
  }

  @Patch(":id/finish")
  @Permissions(Permission.QUEUE_CONTROL)
  @ApiOperation({ summary: "Cerrar una corrida experimental" })
  finish(@Param("id") id: string) {
    return this.experiments.finish(id);
  }

  @Get()
  @Permissions(Permission.METRICS_READ)
  list() {
    return this.experiments.list();
  }

  @Patch(":id/fail")
  @Permissions(Permission.QUEUE_CONTROL)
  @ApiOperation({
    summary:
      "Marcar una corrida interrumpida como fallida, conservando sus métricas",
  })
  fail(@Param("id") id: string) {
    return this.experiments.fail(id);
  }

  @Get(":id")
  @Permissions(Permission.METRICS_READ)
  find(@Param("id") id: string) {
    return this.experiments.find(id);
  }
}
