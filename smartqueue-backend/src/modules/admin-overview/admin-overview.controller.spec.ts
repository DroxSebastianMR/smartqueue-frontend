import { BadRequestException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "@/common/prisma/prisma.service";
import { AdminOverviewController } from "./admin-overview.controller";

describe("AdminOverviewController", () => {
  const findShowtimes = jest.fn();
  const productCount = jest.fn();
  const db = {
    cinema: { findMany: jest.fn().mockResolvedValue([{ id: "cinema-1", name: "Centro" }]) },
    movie: { count: jest.fn().mockResolvedValue(0) },
    auditorium: { count: jest.fn().mockResolvedValue(0) },
    showtime: { findMany: findShowtimes },
    ticket: { count: jest.fn().mockResolvedValue(0) },
    bookingOrder: {
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    concessionProduct: { count: productCount },
  };
  const controller = new AdminOverviewController(db as unknown as PrismaService, new ConfigService());

  beforeEach(() => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response(JSON.stringify({ model_loaded: false })));
    findShowtimes.mockReset().mockResolvedValue([]);
    productCount.mockReset().mockResolvedValue(0);
  });

  afterEach(() => jest.restoreAllMocks());

  it("attributes a midnight showing to Lima and distinguishes zero occupancy from missing capacity", async () => {
    findShowtimes.mockResolvedValueOnce([{
      startsAt: new Date("2026-12-02T04:59:00.000Z"),
      auditorium: { _count: { seats: 20 } },
      _count: { tickets: 0 },
    }]);

    const result = await controller.overview("2026-12-01", "cinema-1");

    expect(findShowtimes).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        auditorium: { cinemaId: "cinema-1" },
        startsAt: { gte: new Date("2026-12-01T05:00:00.000Z"), lt: new Date("2026-12-08T05:00:00.000Z") },
      }),
    }));
    expect(result.weekly[0]).toEqual({ date: "2026-12-01", count: 1 });
    expect(result.metrics).toMatchObject({ showtimes: 1, occupancy: 0, products: null });
    expect(result.services.ml).toBe("degraded");
    expect(productCount).not.toHaveBeenCalled();

    const empty = await controller.overview("2026-12-01");
    expect(empty.metrics).toMatchObject({ showtimes: 0, occupancy: null, products: 0 });
  });

  it("rejects impossible calendar dates", async () => {
    await expect(controller.overview("2026-02-30")).rejects.toBeInstanceOf(BadRequestException);
  });
});
