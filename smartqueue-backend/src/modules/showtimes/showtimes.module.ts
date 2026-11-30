import { Module } from "@nestjs/common";
import { TicketPricingController } from './controllers/ticket-pricing.controller';
import { AdminTicketTariffsController } from './controllers/admin-ticket-tariffs.controller';
import { TicketPricingService } from './services/ticket-pricing.service';
import { SeatMapController } from '@/modules/showtimes/controllers/seat-map.controller';
import { SeatMapService } from '@/modules/showtimes/services/seat-map.service';
import { AuthModule } from "@/modules/auth/auth.module";
import { CatalogModule } from "@/modules/catalog/catalog.module";
import { CinemasModule } from "@/modules/cinemas/cinemas.module";
import { AdminShowtimesController } from "@/modules/showtimes/controllers/admin-showtimes.controller";
import {
  CinemaShowtimesController,
  MovieShowtimesController,
  ShowtimesController,
} from "@/modules/showtimes/controllers/showtimes.controller";
import { ShowtimesService } from "@/modules/showtimes/services/showtimes.service";
import { AdmissionModule } from "@/modules/admission/admission.module";
import { MetricsModule } from "@/modules/metrics/metrics.module";
import { ShowtimeAdmissionController } from "./controllers/showtime-admission.controller";
import { ShowtimeAdmissionService } from "./services/showtime-admission.service";

@Module({
  imports: [AuthModule, CatalogModule, CinemasModule, AdmissionModule, MetricsModule],
  controllers: [
    SeatMapController,
    TicketPricingController,
    AdminTicketTariffsController,
    ShowtimesController,
    CinemaShowtimesController,
    MovieShowtimesController,
    AdminShowtimesController,
    ShowtimeAdmissionController,
  ],
  providers: [ShowtimesService, SeatMapService, TicketPricingService, ShowtimeAdmissionService],
})
export class ShowtimesModule {}
