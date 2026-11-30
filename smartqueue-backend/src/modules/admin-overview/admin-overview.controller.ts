import { BadRequestException, Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import { Permissions } from "@/modules/auth/decorators/permissions.decorator";
import { Permission } from "@/modules/auth/enums/permission.enum";
import { AccessTokenGuard } from "@/modules/auth/guards/access-token.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";

const limaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" });
const dayMillis = 86_400_000;

@UseGuards(AccessTokenGuard, PermissionsGuard)
@Permissions(Permission.CINEMA_MANAGE_GLOBAL)
@Controller("admin/overview")
export class AdminOverviewController {
  constructor(private readonly db: PrismaService, private readonly config: ConfigService) {}

  @Get()
  async overview(@Query("date") date?: string, @Query("cinemaId") cinemaId?: string) {
    if (cinemaId !== undefined && (typeof cinemaId !== "string" || !cinemaId.trim() || cinemaId.length > 64)) {
      throw new BadRequestException("Sede inválida");
    }
    const now = new Date();
    const selectedDate = date ?? limaDate.format(now);
    const start = new Date(`${selectedDate}T00:00:00-05:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate) || !Number.isFinite(start.getTime()) || limaDate.format(start) !== selectedDate) {
      throw new BadRequestException("Fecha inválida");
    }
    const end = new Date(start.getTime() + dayMillis);
    const weekEnd = new Date(start.getTime() + 7 * dayMillis);
    const scope: Prisma.ShowtimeWhereInput = {
      status: { not: "CANCELLED" },
      auditorium: { cinemaId },
    };
    const day: Prisma.ShowtimeWhereInput = { ...scope, startsAt: { gte: start, lt: end } };
    const publishedMovie: Prisma.MovieWhereInput = { publicationStatus: "PUBLISHED" };
    const movieScope: Prisma.MovieWhereInput = cinemaId
      ? { ...publishedMovie, versions: { some: { showtimes: { some: day } } } }
      : publishedMovie;

    const [cinemas, movies, rooms, performances, upcoming, issued, reserved, revenue, products, ml] = await Promise.all([
      this.db.cinema.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      this.db.movie.count({ where: movieScope }),
      this.db.auditorium.count({ where: { cinemaId, status: "ACTIVE", cinema: { status: "ACTIVE" } } }),
      this.db.showtime.findMany({
        where: { ...scope, startsAt: { gte: start, lt: weekEnd } },
        select: {
          startsAt: true,
          auditorium: { select: { _count: { select: { seats: { where: { status: "AVAILABLE" } } } } } },
          _count: { select: { tickets: { where: { status: { in: ["PAID", "USED"] } } } } },
        },
      }),
      this.db.showtime.findMany({
        where: { ...scope, status: { in: ["SCHEDULED", "ON_SALE", "SOLD_OUT"] }, startsAt: { gte: new Date(Math.max(start.getTime(), now.getTime())), lt: weekEnd } },
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        take: 8,
        select: {
          id: true, startsAt: true, status: true,
          movieVersion: { select: { movie: { select: { title: true } } } },
          auditorium: { select: { name: true, cinema: { select: { name: true } } } },
        },
      }),
      this.db.ticket.count({ where: { showtime: day, status: { in: ["PAID", "USED"] } } }),
      this.db.bookingOrder.count({ where: { showtime: day, status: "PENDING_PAYMENT", expiresAt: { gt: now } } }),
      this.db.bookingOrder.groupBy({ by: ["currency"], where: { showtime: day, status: "PAID" }, _sum: { totalCents: true } }),
      cinemaId ? Promise.resolve(null) : this.db.concessionProduct.count({ where: { available: true } }),
      this.mlHealth(),
    ]);
    const weekly = Array.from({ length: 7 }, (_, index) => ({ date: limaDate.format(new Date(start.getTime() + index * dayMillis)), count: 0 }));
    let capacity = 0;
    let occupied = 0;
    for (const performance of performances) {
      const index = Math.floor((performance.startsAt.getTime() - start.getTime()) / dayMillis);
      weekly[index].count++;
      if (index === 0) {
        capacity += performance.auditorium._count.seats;
        occupied += performance._count.tickets;
      }
    }
    return {
      cinemas,
      metrics: { movies, cinemas: cinemaId ? Number(cinemas.some(cinema => cinema.id === cinemaId)) : cinemas.length, rooms, showtimes: weekly[0].count, issued, reserved, products, occupancy: capacity ? occupied / capacity : null },
      revenue: revenue.map(row => ({ currency: row.currency, cents: row._sum.totalCents ?? 0 })),
      weekly,
      upcoming: upcoming.map(row => ({ id: row.id, startsAt: row.startsAt, status: row.status, movie: row.movieVersion.movie.title, room: row.auditorium.name, cinema: row.auditorium.cinema.name })),
      services: { api: true, database: true, ml },
    };
  }

  private async mlHealth() {
    const baseUrl = this.config.get("ML_SERVICE_URL", "http://localhost:5001");
    try {
      const response = await fetch(new URL("/health", baseUrl), { signal: AbortSignal.timeout(1500) });
      if (!response.ok) return "unavailable";
      const status = await response.json();
      return status.model_loaded === true ? "available" : "degraded";
    } catch {
      return "unavailable";
    }
  }
}
