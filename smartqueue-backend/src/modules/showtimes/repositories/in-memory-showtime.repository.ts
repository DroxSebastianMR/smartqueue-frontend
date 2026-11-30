import { randomUUID } from "node:crypto";
import { ConflictException, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import {
  type CreateShowtimeDto,
  type UpdateShowtimeDto,
} from "@/modules/showtimes/dto/showtime.dto";
import { ShowtimeStatus } from "@/modules/showtimes/enums/showtime-catalog.enum";

export interface ShowtimeRecord extends CreateShowtimeDto {
  id: string;
  cinemaSlug: string;
  status: ShowtimeStatus;
}

@Injectable()
export class InMemoryShowtimeRepository implements OnModuleInit {
  private readonly records = new Map<string, ShowtimeRecord>();
  constructor(@Optional() private readonly db?: PrismaService) {}

  async onModuleInit(): Promise<void> {
    if (!this.db || !process.env.DATABASE_URL || process.env.NODE_ENV === "test") return;
    const rows = await this.db.showtime.findMany({
      where: { endsAt: { gt: new Date() } },
      include: { movieVersion: { include: { movie: { select: { slug: true } } } }, auditorium: { include: { cinema: { select: { slug: true } } } } },
    });
    this.records.clear();
    for (const row of rows) this.records.set(row.id, {
      id: row.id, movieSlug: row.movieVersion.movie.slug,
      movieVersionId: row.movieVersionId, auditoriumId: row.auditoriumId,
      cinemaSlug: row.auditorium.cinema.slug, startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(), status: row.status as ShowtimeStatus,
      basePriceCents: row.basePriceCents, currency: row.currency,
      bookingOpensAt: row.bookingOpensAt?.toISOString() ?? null,
    });
  }
  list(): ShowtimeRecord[] {
    return [...this.records.values()].map((showtime) => ({ ...showtime }));
  }
  find(id: string): ShowtimeRecord | undefined {
    const showtime = this.records.get(id);
    return showtime ? { ...showtime } : undefined;
  }
  create(input: CreateShowtimeDto, cinemaSlug: string): ShowtimeRecord {
    const showtime: ShowtimeRecord = {
      ...input,
      currency: input.currency ?? "PEN",
      bookingOpensAt: input.bookingOpensAt ?? null,
      id: randomUUID(),
      cinemaSlug,
      status: ShowtimeStatus.SCHEDULED,
    };
    this.records.set(showtime.id, showtime);
    return { ...showtime };
  }
  async saveScheduled(input: CreateShowtimeDto, cinemaSlug: string, id?: string): Promise<ShowtimeRecord> {
    if (!this.db || !process.env.DATABASE_URL || process.env.NODE_ENV === "test")
      return id ? this.update(id, input)! : this.create(input, cinemaSlug);
    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(input.endsAt);
    const bookingOpensAt = input.bookingOpensAt ? new Date(input.bookingOpensAt) : null;
    const saved = await this.db.$transaction(async tx => {
      const [room] = await tx.$queryRaw<{ cleanupBufferMinutes: number; status: string }[]>`SELECT "cleanupBufferMinutes", status FROM "Auditorium" WHERE id = ${input.auditoriumId} FOR UPDATE`;
      if (!room || room.status !== "ACTIVE") throw new ConflictException("La sala no está activa");
      if (id && !(await tx.showtime.findFirst({ where: { id, status: "SCHEDULED" }, select: { id: true } })))
        throw new ConflictException("Solo se editan funciones programadas");
      const gap = room.cleanupBufferMinutes * 60_000;
      const overlap = await tx.showtime.findFirst({ where: {
        id: id ? { not: id } : undefined,
        auditoriumId: input.auditoriumId,
        status: { not: "CANCELLED" },
        startsAt: { lt: new Date(endsAt.getTime() + gap) },
        endsAt: { gt: new Date(startsAt.getTime() - gap) },
      }, select: { id: true } });
      if (overlap) throw new ConflictException("La sala tiene una función solapada o dentro del tiempo de limpieza");
      const data = { startsAt, endsAt, bookingOpensAt, basePriceCents: input.basePriceCents, currency: input.currency ?? "PEN" };
      if (id) {
        const result = await tx.showtime.updateMany({ where: { id, status: "SCHEDULED" }, data });
        if (result.count !== 1) throw new ConflictException("Solo se editan funciones programadas");
        return tx.showtime.findUniqueOrThrow({ where: { id } });
      }
      return tx.showtime.create({ data: { ...data, auditoriumId: input.auditoriumId, movieVersionId: input.movieVersionId } });
    });
    const record = { ...input, id: saved.id, cinemaSlug, status: saved.status as ShowtimeStatus, currency: saved.currency, bookingOpensAt: saved.bookingOpensAt?.toISOString() ?? null };
    this.records.set(record.id, record);
    return { ...record };
  }
  async saveStatus(id: string, status: ShowtimeStatus, previous: ShowtimeStatus): Promise<ShowtimeRecord> {
    if (this.db && process.env.DATABASE_URL && process.env.NODE_ENV !== "test") {
      const where: Prisma.ShowtimeWhereInput = { id, status: previous };
      if (status === ShowtimeStatus.ON_SALE) where.startsAt = { gt: new Date() };
      const result = await this.db.showtime.updateMany({ where, data: { status } });
      if (result.count !== 1) throw new ConflictException("La función cambió de estado. Actualiza la programación");
    }
    return this.setStatus(id, status)!;
  }
  update(id: string, input: UpdateShowtimeDto): ShowtimeRecord | undefined {
    const showtime = this.records.get(id);
    if (!showtime) return undefined;
    Object.assign(showtime, input);
    return { ...showtime };
  }
  setStatus(id: string, status: ShowtimeStatus): ShowtimeRecord | undefined {
    const showtime = this.records.get(id);
    if (!showtime) return undefined;
    showtime.status = status;
    return { ...showtime };
  }
  hasActiveForMovie(slug: string): boolean {
    return this.list().some(
      (showtime) => showtime.movieSlug === slug && this.isActive(showtime),
    );
  }
  hasActiveForVersion(id: string): boolean {
    return this.list().some(
      (showtime) => showtime.movieVersionId === id && this.isActive(showtime),
    );
  }
  hasActiveForCinema(slug: string): boolean {
    return this.list().some(
      (showtime) => showtime.cinemaSlug === slug && this.isActive(showtime),
    );
  }
  hasActiveForAuditorium(id: string): boolean {
    return this.list().some(
      (showtime) => showtime.auditoriumId === id && this.isActive(showtime),
    );
  }
  private isActive(showtime: ShowtimeRecord): boolean {
    return (
      showtime.status !== ShowtimeStatus.CANCELLED &&
      showtime.status !== ShowtimeStatus.FINISHED &&
      Date.parse(showtime.endsAt) > Date.now()
    );
  }
}
