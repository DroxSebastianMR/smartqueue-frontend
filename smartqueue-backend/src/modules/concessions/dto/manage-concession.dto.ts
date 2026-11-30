import { Transform } from "class-transformer";
import { IsBoolean, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength } from "class-validator";

const trim = ({ value }: { value: unknown }) => typeof value === "string" ? value.trim() : value;

export class SaveConcessionCategoryDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(60) name!: string;
}

export class SaveConcessionProductDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) description?: string | null;
  @IsString() @MinLength(1) @MaxLength(80) category!: string;
  @IsOptional() @MaxLength(2048) @IsUrl({ protocols: ["http", "https"], require_protocol: true }) imageUrl?: string | null;
  @IsInt() @Min(0) @Max(1000000) priceCents!: number;
  @IsBoolean() available!: boolean;
  @IsBoolean() featured!: boolean;
  @IsInt() @Min(0) @Max(9999) priority!: number;
}
