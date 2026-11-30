import { Module } from "@nestjs/common";

import { AuthModule } from "@/modules/auth/auth.module";
import { QueueModule } from "@/modules/queue/queue.module";
import { ExperimentsController } from "@/modules/experiments/controllers/experiments.controller";
import { ExperimentsService } from "@/modules/experiments/services/experiments.service";
import { InjectDemoUsersService } from "@/modules/experiments/services/inject-demo-users.service";
import { AdmissionModule } from "@/modules/admission/admission.module";
import { SalesModule } from "@/modules/sales/sales.module";
import { LiveExperimentService } from "./services/live-experiment.service";

@Module({
  imports: [AuthModule, QueueModule, AdmissionModule, SalesModule],
  controllers: [ExperimentsController],
  providers: [ExperimentsService, InjectDemoUsersService, LiveExperimentService],
  exports: [ExperimentsService],
})
export class ExperimentsModule {}
