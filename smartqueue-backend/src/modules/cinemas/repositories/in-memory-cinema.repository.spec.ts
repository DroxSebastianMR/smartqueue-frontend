import { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import { InMemoryCinemaRepository } from "./in-memory-cinema.repository";

describe("Persistent cinema registration", () => {
  const input = {
    slug: "nueva-sede",
    name: "Nueva sede",
    city: "Lima",
    address: "Av. Principal 123",
    timeZone: "America/Lima",
  };
  const create = jest.fn();
  const update = jest.fn();
  const db = { cinema: { create }, auditorium: { update } } as unknown as PrismaService;

  beforeEach(() => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      NODE_ENV: "development",
      DATABASE_URL: "configured-for-test",
    });
    create.mockReset();
    update.mockReset();
  });
  afterEach(() => jest.restoreAllMocks());

  it("registers in PostgreSQL and updates the read snapshot using the database ID", async () => {
    create.mockResolvedValue({ id: "persisted-id", countryCode: "PE" });
    const repository = new InMemoryCinemaRepository(db);

    await expect(repository.registerCinema(input)).resolves.toMatchObject({ id: "persisted-id", status: "ACTIVE" });
    expect(create).toHaveBeenCalledWith({ data: input });
    expect(repository.findCinema(input.slug)?.id).toBe("persisted-id");
  });

  it("keeps the snapshot unchanged when PostgreSQL rejects a duplicate slug", async () => {
    create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError("duplicate", { code: "P2002", clientVersion: "6" }));
    const repository = new InMemoryCinemaRepository(db);

    await expect(repository.registerCinema(input)).resolves.toBeUndefined();
    expect(repository.findCinema(input.slug)).toBeUndefined();
  });

  it("persists a room edit before replacing the read snapshot", async () => {
    const repository = new InMemoryCinemaRepository(db);
    const cinema = repository.createCinema(input)!;
    const { id } = repository.createAuditorium(cinema.slug, {
      name: "Sala original", capacity: 100, supportedFormats: [],
    })!;
    update.mockRejectedValueOnce(new Error("write failed"));
    await expect(repository.updateAuditorium(id, { name: "Sala nueva" })).rejects.toThrow("write failed");
    expect(repository.findAuditorium(id)?.name).toBe("Sala original");
    update.mockResolvedValueOnce({
      name: "Sala nueva", capacity: 100, status: "ACTIVE", supportedFormats: ["TWO_D"], cleanupBufferMinutes: 15,
    });
    await expect(repository.updateAuditorium(id, { name: "Sala nueva" })).resolves.toMatchObject({ name: "Sala nueva" });
    expect(update).toHaveBeenLastCalledWith({ where: { id }, data: { name: "Sala nueva" } });
    expect(repository.findAuditorium(id)?.name).toBe("Sala nueva");
  });
});
