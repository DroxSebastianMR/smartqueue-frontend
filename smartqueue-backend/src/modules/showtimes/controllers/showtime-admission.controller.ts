import { Controller, Delete, HttpCode, Param, ParseUUIDPipe, Post, Req, UseGuards } from "@nestjs/common";
import { AccessTokenGuard, type AuthenticatedRequest } from "@/modules/auth/guards/access-token.guard";
import { ShowtimeAdmissionService } from "../services/showtime-admission.service";

@UseGuards(AccessTokenGuard)
@Controller("showtimes/:id/admission")
export class ShowtimeAdmissionController {
  constructor(private readonly admission: ShowtimeAdmissionService) {}

  @Post()
  @HttpCode(200)
  enter(@Param("id", ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.admission.enter(id, request.user.id);
  }

  @Delete()
  @HttpCode(204)
  release(@Param("id", ParseUUIDPipe) id: string, @Req() request: AuthenticatedRequest) {
    return this.admission.release(id, request.user.id);
  }
}
