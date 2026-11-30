import type { Prisma, ShowtimeStatus, AuditoriumStatus, CinemaStatus } from "@prisma/client";

export const issuedTicketStatuses = ["PAID", "USED"] as const;
export const publicShowtimeGenerator = "public-showtime-v1";

export function occupiedTickets(now: Date): Prisma.TicketWhereInput {
  return { OR: [
    { status: { in: [...issuedTicketStatuses] } },
    { status: "RESERVED", OR: [
      { orderId: null },
      { order: { status: "PENDING_PAYMENT", expiresAt: { gt: now } } },
      { order: { status: "PAID" } },
    ] },
  ] };
}

export function isShowtimeBookable(
  showtime: { status: ShowtimeStatus; startsAt: Date; bookingOpensAt: Date | null },
  room: { status: AuditoriumStatus; cinema: { status: CinemaStatus } },
  now: Date,
) {
  return showtime.status === "ON_SALE" && showtime.startsAt > now &&
    (!showtime.bookingOpensAt || showtime.bookingOpensAt <= now) &&
    room.status === "ACTIVE" && room.cinema.status === "ACTIVE";
}
