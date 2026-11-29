import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, Max, Min } from "class-validator";

/** Controlled laboratory input; it creates queue participants, never real accounts. */
export class InjectDemoUsersDto {
  @ApiPropertyOptional({ minimum: 5, maximum: 1000, default: 100 })
  @IsInt()
  @Min(5)
  @Max(1000)
  count = 100;

  @ApiPropertyOptional({ minimum: 0, maximum: 50, default: 0 })
  @IsInt()
  @Min(0)
  @Max(50)
  admitImmediately = 0;
}
