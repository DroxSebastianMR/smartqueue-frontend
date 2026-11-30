import { IsInt, Max, Min } from "class-validator";

export class StartLiveExperimentDto {
  @IsInt() @Min(5) @Max(1000)
  count!: number;
}
