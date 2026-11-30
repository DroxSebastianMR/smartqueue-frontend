import { AdminCommercialService } from "./admin-commercial.service";
import { occupiedTickets } from "@/modules/showtimes/services/showtime-availability";

describe("AdminCommercialService", () => {
  it("counts buyers once, excludes unavailable seats and applies the checkout rules", async () => {
    const now = new Date("2026-12-01T12:00:00Z");
    jest.useFakeTimers().setSystemTime(now);
    try {
      const show = {
        id: "show-1", status: "ON_SALE", startsAt: new Date("2026-12-01T20:00:00Z"), bookingOpensAt: null,
        auditorium: { name: "Sala", status: "ACTIVE", cinema: { id: "site", name: "Sede", status: "ACTIVE" },
          seats: ["a", "b", "c"].map(id => ({ id })) },
        movieVersion: { format: "TWO_D", movie: { title: "Película" } },
        tickets: [
          { seatId: "a", userId: "guest", status: "PAID", orderId: "order" },
          { seatId: "b", userId: "pending", status: "RESERVED", orderId: "hold" },
          { seatId: "disabled", userId: "buyer", status: "USED", orderId: null },
        ],
        bookingOrders: [
          { status: "PAID", userId: "buyer", currency: "PEN", totalCents: 2500 },
          { status: "PENDING_PAYMENT", userId: "pending", currency: "PEN", totalCents: 2500 },
        ],
      };
      const findMany = jest.fn().mockResolvedValue([show, {
        ...show, id: "show-2", status: "SCHEDULED", tickets: [], bookingOrders: [
          { status: "PAID", userId: "buyer", currency: "PEN", totalCents: 5000 },
        ],
      }]);
      const db = {
        cinema: { findMany: jest.fn().mockResolvedValue([]) },
        showtime: { findMany },
        $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
      };
      const service = new AdminCommercialService(db as never);
      const result = await service.overview(now, new Date("2026-12-02"), "site");
      expect(result.buyers).toBe(1);
      expect(result.revenue).toEqual([{ currency: "PEN", cents: 7500 }]);
      expect(result.rows[0]).toMatchObject({ sales: 1, pendingOrders: 1, tickets: 2, soldSeats: 1, capacity: 3, reserved: 1, available: 1 });
      expect(result.rows[1].available).toBeNull();
      expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ auditorium: { cinemaId: "site" } }),
        select: expect.objectContaining({ tickets: expect.objectContaining({ where: occupiedTickets(now) }) }),
      }));
    } finally {
      jest.useRealTimers();
    }
  });
});
