import { Type } from "class-transformer";
import { IsBoolean, IsOptional, IsString, MaxLength } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { ListQueryDto } from "@/modules/catalog/dto/list-query.dto";

export class ListConcessionsQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ example: "CANDY" })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  category?: string;

  @ApiPropertyOptional({ type: Boolean, description: "Solo productos destacados" })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  featured?: boolean;
}
