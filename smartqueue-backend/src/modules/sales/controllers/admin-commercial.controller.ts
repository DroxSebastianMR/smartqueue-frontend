import { BadRequestException, Controller, Get, Query, UseGuards } from "@nestjs/common";
import { IsDateString, IsOptional, IsUUID, Matches } from "class-validator";
import { Permissions } from "@/modules/auth/decorators/permissions.decorator";
import { Permission } from "@/modules/auth/enums/permission.enum";
import { AccessTokenGuard } from "@/modules/auth/guards/access-token.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { AdminCommercialService } from "../services/admin-commercial.service";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const dayMs = 86_400_000;

class CommercialQueryDto {
  @Matches(datePattern) @IsDateString({ strict: true }) from!: string;
  @Matches(datePattern) @IsDateString({ strict: true }) through!: string;
  @IsOptional() @IsUUID() cinemaId?: string;
}

@UseGuards(AccessTokenGuard, PermissionsGuard)
@Permissions(Permission.CINEMA_MANAGE_GLOBAL)
@Controller("admin/commercial")
export class AdminCommercialController {
  constructor(private readonly commercial: AdminCommercialService) {}

  @Get()
  overview(@Query() query: CommercialQueryDto) {
    const from = new Date(`${query.from}T00:00:00-05:00`);
    const endDay = new Date(`${query.through}T00:00:00-05:00`);
    const days = (endDay.getTime() - from.getTime()) / dayMs;
    if (days < 0 || days >= 31) throw new BadRequestException("Elige un rango de hasta 31 días");
    return this.commercial.overview(from, new Date(endDay.getTime() + dayMs), query.cinemaId);
  }
}
