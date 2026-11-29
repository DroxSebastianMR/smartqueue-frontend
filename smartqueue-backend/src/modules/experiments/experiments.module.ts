import { Module } from "@nestjs/common";

import { AuthModule } from "@/modules/auth/auth.module";
import { QueueModule } from "@/modules/queue/queue.module";
import { ExperimentsController } from "@/modules/experiments/controllers/experiments.controller";
import { ExperimentsService } from "@/modules/experiments/services/experiments.service";
import { InjectDemoUsersService } from "@/modules/experiments/services/inject-demo-users.service";

@Module({
  imports: [AuthModule, QueueModule],
  controllers: [ExperimentsController],
  providers: [ExperimentsService, InjectDemoUsersService],
  exports: [ExperimentsService],
})
export class ExperimentsModule {}
