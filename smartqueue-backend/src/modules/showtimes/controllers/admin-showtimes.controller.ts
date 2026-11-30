import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { ErrorResponseDto } from "@/common/dto/error-response.dto";
import { Permissions } from "@/modules/auth/decorators/permissions.decorator";
import { Permission } from "@/modules/auth/enums/permission.enum";
import { AccessTokenGuard } from "@/modules/auth/guards/access-token.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import {
  CreateShowtimeDto,
  ShowtimePageDto,
  ShowtimeQueryDto,
  ShowtimeResponseDto,
  UpdateShowtimeDto,
} from "@/modules/showtimes/dto/showtime.dto";
import { type ShowtimeRecord } from "@/modules/showtimes/repositories/in-memory-showtime.repository";
import { ShowtimesService } from "@/modules/showtimes/services/showtimes.service";

@ApiTags("admin/showtimes")
@ApiBearerAuth("access-token")
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@ApiForbiddenResponse({
  type: ErrorResponseDto,
  description: "Administración global requerida",
})
@ApiResponse({
  status: 400,
  type: ErrorResponseDto,
  description: "DTO u horario inválido",
})
@ApiResponse({
  status: 404,
  type: ErrorResponseDto,
  description: "Función no encontrada",
})
@ApiResponse({
  status: 409,
  type: ErrorResponseDto,
  description: "Solapamiento o estado incompatible",
})
@UseGuards(AccessTokenGuard, PermissionsGuard)
@Permissions(Permission.SHOWTIME_MANAGE_GLOBAL)
@Controller("admin/showtimes")
export class AdminShowtimesController {
  constructor(private readonly showtimes: ShowtimesService) {}

  @Get()
  @ApiOperation({
    summary: "Listar funciones, incluidas canceladas y terminadas",
  })
  @ApiOkResponse({ type: ShowtimePageDto })
  list(@Query() query: ShowtimeQueryDto) {
    return this.showtimes.listAdmin(query);
  }

  @Post()
  @ApiOperation({ summary: "Programar función en una sala" })
  @ApiCreatedResponse({ type: ShowtimeResponseDto })
  create(@Body() input: CreateShowtimeDto): Promise<ShowtimeRecord> {
    return this.showtimes.schedule(input);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Modificar función programada" })
  @ApiOkResponse({ type: ShowtimeResponseDto })
  update(
    @Param("id") id: string,
    @Body() input: UpdateShowtimeDto,
  ): Promise<ShowtimeRecord> {
    return this.showtimes.reschedule(id, input);
  }

  @Post(":id/on-sale")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Habilitar venta tras configurar butacas" })
  @ApiOkResponse({ type: ShowtimeResponseDto })
  onSale(@Param("id") id: string): Promise<ShowtimeRecord> {
    return this.showtimes.publish(id);
  }

  @Post(":id/cancel")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Cancelar función conservando el historial" })
  @ApiOkResponse({ type: ShowtimeResponseDto })
  cancel(@Param("id") id: string): Promise<ShowtimeRecord> {
    return this.showtimes.cancelScheduled(id);
  }
}
