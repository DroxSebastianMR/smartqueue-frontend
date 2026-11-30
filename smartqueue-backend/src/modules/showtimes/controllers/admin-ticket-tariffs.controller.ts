import { Body, Controller, Get, Param, Post, Put, UseGuards } from "@nestjs/common";
import { ProjectionFormat } from "@prisma/client";
import { Transform } from "class-transformer";
import { ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsInt, IsString, Max, MaxLength, Min, MinLength } from "class-validator";
import { Permissions } from "@/modules/auth/decorators/permissions.decorator";
import { Permission } from "@/modules/auth/enums/permission.enum";
import { AccessTokenGuard } from "@/modules/auth/guards/access-token.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { TicketPricingService } from "../services/ticket-pricing.service";

class TicketTariffDto {
  @IsInt() @Min(0) @Max(100000) twoDCents!: number;
  @IsInt() @Min(0) @Max(100000) threeDCents!: number;
  @IsInt() @Min(0) @Max(100000) infinityCents!: number;
  @IsInt() @Min(0) @Max(100) childPercent!: number;
  @IsInt() @Min(0) @Max(100) seniorPercent!: number;
}

class CustomCategoryDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString() @MinLength(2) @MaxLength(60) label!: string;
  @IsString() @MaxLength(180) description!: string;
  @IsInt() @Min(0) @Max(100) percent!: number;
  @IsArray() @ArrayMaxSize(3) @ArrayUnique() @IsEnum(ProjectionFormat, { each: true }) formats!: ProjectionFormat[];
  @IsBoolean() enabled!: boolean;
}

@UseGuards(AccessTokenGuard, PermissionsGuard)
@Permissions(Permission.SHOWTIME_MANAGE_GLOBAL)
@Controller("admin/ticket-tariffs")
export class AdminTicketTariffsController {
  constructor(private readonly pricing: TicketPricingService) {}

  @Get()
  get() { return this.pricing.tariffs(); }

  @Put()
  save(@Body() input: TicketTariffDto) { return this.pricing.saveTariffs(input); }

  @Get("categories")
  categories() { return this.pricing.categories(); }

  @Post("categories")
  createCategory(@Body() input: CustomCategoryDto) { return this.pricing.saveCategory(input); }

  @Put("categories/:id")
  updateCategory(@Param("id") id: string, @Body() input: CustomCategoryDto) {
    return this.pricing.saveCategory(input, id);
  }
}
