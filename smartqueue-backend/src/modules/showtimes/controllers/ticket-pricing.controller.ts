import { Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiConflictResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TicketPricingService } from '../services/ticket-pricing.service';
import { TicketQuoteDto, TicketQuoteRequestDto, TicketRatesDto } from '../dto/ticket-pricing.dto';
import { ShowtimeAdmissionService } from '../services/showtime-admission.service';

@ApiTags('showtimes')
@Controller('showtimes')
export class TicketPricingController {
  constructor(private readonly pricing: TicketPricingService, private readonly admission: ShowtimeAdmissionService) {}
  @Get(':id/ticket-rates')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Tarifas por función', description: 'Aplica la configuración de tarifas al precio base guardado de la función.' })
  @ApiOkResponse({ type: TicketRatesDto })
  @ApiNotFoundResponse({ description: 'Función inexistente' })
  rates(@Param('id', ParseUUIDPipe) id: string) { return this.pricing.rates(id); }

  @Post(':id/ticket-quotes') @HttpCode(200)
  @ApiOperation({ summary: 'Cotizar entradas por categoría', description: 'Revalida las butacas y calcula importes en céntimos en el servidor. No reserva ni cobra.' })
  @ApiOkResponse({ type: TicketQuoteDto })
  @ApiBadRequestResponse({ description: 'Categorías o cantidades incorrectas; debe existir una entrada por butaca.' })
  @ApiConflictResponse({ description: 'Butacas o función no disponibles' })
  quote(@Param('id', ParseUUIDPipe) id: string, @Body() input: TicketQuoteRequestDto, @Headers('authorization') authorization?: string) {
    return this.admission.withAccess(id, authorization, () => this.pricing.quote(id, input), true);
  }
}
