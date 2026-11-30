import { IsIn, IsInt, Max, Min } from "class-validator";
import { liveDemoProfiles, type LiveDemoProfile } from "../live-demo-profile";

export class StartLiveExperimentDto {
  @IsInt() @Min(5) @Max(1000)
  count!: number;

  @IsIn(liveDemoProfiles)
  profile: LiveDemoProfile = "PRESSURE";
}
