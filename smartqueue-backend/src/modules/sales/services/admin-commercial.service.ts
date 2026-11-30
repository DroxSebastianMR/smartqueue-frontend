import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import { isShowtimeBookable, issuedTicketStatuses, occupiedTickets } from "@/modules/showtimes/services/showtime-availability";

@Injectable()
export class AdminCommercialService {
  constructor(private readonly db: PrismaService) {}

  async overview(from: Date, until: Date, cinemaId?: string) {
    const now = new Date();
    const [cinemas, shows] = await this.db.$transaction([
      this.db.cinema.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      this.db.showtime.findMany({
        where: {
          startsAt: { gte: from, lt: until },
          ...(cinemaId ? { auditorium: { cinemaId } } : {}),
        },
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        select: {
          id: true, startsAt: true, status: true, bookingOpensAt: true,
          auditorium: { select: {
            name: true, status: true,
            cinema: { select: { id: true, name: true, status: true } },
            seats: { where: { status: "AVAILABLE" }, select: { id: true } },
          } },
          movieVersion: { select: { format: true, movie: { select: { title: true } } } },
          tickets: { where: occupiedTickets(now), select: { userId: true, seatId: true, status: true, orderId: true } },
          bookingOrders: {
            where: { OR: [{ status: "PAID" }, { status: "PENDING_PAYMENT", expiresAt: { gt: now } }] },
            select: { status: true, userId: true, currency: true, totalCents: true },
          },
        },
      }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

    const buyers = new Set<string>();
    const revenue = new Map<string, number>();
    const rows = shows.map(show => {
      const issued = show.tickets.filter(ticket => issuedTicketStatuses.some(status => status === ticket.status));
      const occupied = new Set(show.tickets.map(ticket => ticket.seatId));
      const confirmed = new Set(issued.map(ticket => ticket.seatId));
      const enabled = show.auditorium.seats;
      const soldSeats = enabled.filter(seat => confirmed.has(seat.id)).length;
      const reserved = enabled.filter(seat => occupied.has(seat.id) && !confirmed.has(seat.id)).length;
      const paid = show.bookingOrders.filter(order => order.status === "PAID");
      for (const ticket of issued) {
        if (!ticket.orderId) buyers.add(ticket.userId);
      }
      for (const order of paid) {
        buyers.add(order.userId);
        revenue.set(order.currency, (revenue.get(order.currency) ?? 0) + order.totalCents);
      }
      const bookable = isShowtimeBookable(show, show.auditorium, now);
      return {
        id: show.id, startsAt: show.startsAt, status: show.status,
        cinemaId: show.auditorium.cinema.id, cinema: show.auditorium.cinema.name,
        room: show.auditorium.name, film: show.movieVersion.movie.title, format: show.movieVersion.format,
        sales: paid.length, tickets: issued.length, reserved, soldSeats, capacity: enabled.length,
        available: bookable ? enabled.length - soldSeats - reserved : null,
        pendingOrders: show.bookingOrders.length - paid.length,
      };
    });

    return { observedAt: now, cinemas, rows, buyers: buyers.size,
      revenue: Array.from(revenue, ([currency, cents]) => ({ currency, cents })),
    };
  }
}
