import { BadRequestException, ConflictException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Prisma, type ProjectionFormat } from '@prisma/client';
import { PrismaService } from '@/common/prisma/prisma.service';
import { SeatMapService } from './seat-map.service';
import { TicketCategory, TicketQuoteDto, TicketQuoteRequestDto, TicketRatesDto } from '../dto/ticket-pricing.dto';

const BUILT_IN_RATES = [
  { category: TicketCategory.GENERAL, label: 'General', description: 'Tarifa regular', percentage: 100 },
  { category: TicketCategory.CHILD, label: 'Niños', description: 'Menores de 12 años, según clasificación de la película', percentage: 80 },
  { category: TicketCategory.SENIOR, label: 'Adulto mayor', description: 'Desde 60 años', percentage: 70 },
] as const;
const defaultTariffs = { twoDCents: 2500, threeDCents: 3200, infinityCents: 3800, childPercent: 80, seniorPercent: 70 };

@Injectable()
export class TicketPricingService {
  constructor(private readonly seats: SeatMapService, @Optional() private readonly db?: PrismaService) {}
  async tariffs() {
    return (await this.db?.ticketTariff.findUnique({ where: { id: 1 } })) ?? defaultTariffs;
  }
  saveTariffs(input: typeof defaultTariffs) {
    return this.db!.ticketTariff.upsert({ where: { id: 1 }, create: { id: 1, ...input }, update: input });
  }
  async categories() {
    return (await this.db?.customTicketCategory.findMany({ orderBy: { label: 'asc' } })) ?? [];
  }
  async saveCategory(input: { label: string; description: string; percent: number; formats: ProjectionFormat[]; enabled: boolean }, id?: string) {
    if (BUILT_IN_RATES.some(rate => rate.label.toLocaleLowerCase('es-PE') === input.label.toLocaleLowerCase('es-PE')))
      throw new ConflictException('Ese nombre corresponde a un tipo de entrada base');
    try {
      return id
        ? await this.db!.customTicketCategory.update({ where: { id }, data: input })
        : await this.db!.customTicketCategory.create({ data: input });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') throw new ConflictException('Ya existe un tipo de entrada con ese nombre');
        if (error.code === 'P2025') throw new NotFoundException('Tipo de entrada no encontrado');
      }
      throw error;
    }
  }
  async rates(id: string): Promise<TicketRatesDto> {
    const map = await this.seats.get(id);
    return this.calculate(map.basePriceCents, map.currency, map.format);
  }
  private async calculate(basePrice: number, currency: string, format: string): Promise<TicketRatesDto> {
    const [tariffs, custom] = await Promise.all([this.tariffs(), this.categories()]);
    const rates: TicketRatesDto['rates'] = BUILT_IN_RATES.map(({ category, label, description }) => {
      const percentage = category === TicketCategory.CHILD ? tariffs.childPercent : category === TicketCategory.SENIOR ? tariffs.seniorPercent : 100;
      return { category, label, description, unitPriceCents: Math.round(basePrice * percentage / 100) };
    });
    for (const category of custom) {
      if (category.enabled && (!category.formats.length || category.formats.some(option => option === format))) {
        rates.push({ category: category.id, label: category.label, description: category.description, unitPriceCents: Math.round(basePrice * category.percent / 100) });
      }
    }
    return { currency, policy: 'CINETRUX_TARIFFS', rates };
  }
  async quote(id: string, input: TicketQuoteRequestDto): Promise<TicketQuoteDto> {
    if (new Set(input.tickets.map((line) => line.category)).size !== input.tickets.length ||
      input.tickets.reduce((sum, line) => sum + line.quantity, 0) !== input.seatIds.length) {
      throw new BadRequestException('Selecciona una entrada por butaca y no repitas categorías');
    }
    const selection = await this.seats.validate(id, input.seatIds);
    const catalog = await this.calculate(selection.totalCents / selection.seats.length, selection.currency, selection.format);
    const lines = input.tickets.map((line) => {
      const rate = catalog.rates.find((rate) => rate.category === line.category);
      if (!rate) throw new BadRequestException('Tarifa no disponible');
      return { ...rate, quantity: line.quantity, subtotalCents: rate.unitPriceCents * line.quantity };
    });
    return { showtimeId: id, currency: catalog.currency, totalCents: lines.reduce((sum, line) => sum + line.subtotalCents, 0), reserved: false, lines };
  }
}
