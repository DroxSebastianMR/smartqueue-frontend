import { Module } from "@nestjs/common";
import { ConcessionsController } from "@/modules/concessions/controllers/concessions.controller";
import { ConcessionsService } from "@/modules/concessions/services/concessions.service";
import { AuthModule } from "@/modules/auth/auth.module";
import { AdminConcessionsController } from "./controllers/admin-concessions.controller";
import { AdminConcessionsService } from "./services/admin-concessions.service";

@Module({
  imports: [AuthModule],
  controllers: [ConcessionsController, AdminConcessionsController],
  providers: [ConcessionsService, AdminConcessionsService],
})
export class ConcessionsModule {}
