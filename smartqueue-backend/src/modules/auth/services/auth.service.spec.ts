import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import { PrismaService } from "@/common/prisma/prisma.service";
import { AppException } from "@/common/exceptions/app.exception";

import { AuthService } from "@/modules/auth/services/auth.service";
import { AuthSessionService } from "@/modules/auth/services/auth-session.service";
import { LoginService } from "@/modules/auth/services/login.service";
import { RegistrationService } from "@/modules/auth/services/registration.service";
import { PasswordRecoveryService } from "@/modules/auth/services/password-recovery.service";
import { CacheStoreService } from "@/common/cache/cache-store.service";
import type { CacheConfig } from "@/config/cache/cache-config.interface";
import { PasswordService } from "@/modules/auth/services/password.service";
import { TokenService } from "@/modules/auth/services/token.service";
import { AuthRepository } from "@/modules/auth/repositories/auth.repository";
import { UserRole } from "@/modules/auth/enums/user-role.enum";

const prefix = `auth-test-${randomUUID()}`;
const customerEmail = `${prefix}-demo@cinetrux.test`;
const adminEmail = `${prefix}-admin@cinetrux.test`;
const config = {
  get(key: string, fallback?: string) {
    if (key === "NODE_ENV") return "test";
    if (key === "AUTH_DEMO_EMAIL") return customerEmail;
    if (key === "AUTH_ADMIN_EMAIL") return adminEmail;
    return fallback;
  },
} as ConfigService;

describe("AuthService", () => {
  const passwords = new PasswordService();
  const db = new PrismaService();
  const repository = new AuthRepository(config, passwords, db);
  beforeAll(() => repository.onModuleInit());
  afterAll(async () => {
    await db.user.deleteMany({ where: { email: { startsWith: prefix } } });
    await db.$disconnect();
  });
  const sessions = new AuthSessionService(repository, new TokenService(config));
  const cacheConfig: CacheConfig = {
    driver: "memory",
    maxMemoryEntries: 100,
    redis: { host: "localhost", port: 6379, database: 0, keyPrefix: "test:" },
  };
  const cache = new CacheStoreService({
    getOrThrow: () => cacheConfig,
  } as unknown as ConfigService);
  const service = new AuthService(
    new LoginService(repository, passwords, sessions, cache),
    new RegistrationService(repository, passwords, sessions),
    sessions,
    new PasswordRecoveryService(repository, passwords, config),
  );

  it("emite y verifica la sesión del cliente", async () => {
    const session = await service.login(
      customerEmail,
      "CinetruxDemo2026!",
    );
    expect(session.user.role).toBe(UserRole.CUSTOMER);
    await expect(service.verify(session.accessToken)).resolves.toEqual(session.user);
  });

  it("emite y verifica la sesión del administrador", async () => {
    const session = await service.login(
      adminEmail,
      "CinetruxAdmin2026!",
    );
    expect(session.user.role).toBe(UserRole.ADMIN);
    await expect(service.verify(session.accessToken)).resolves.toEqual(session.user);
  });

  it("rechaza credenciales y tokens inválidos", async () => {
    await expect(
      service.login(customerEmail, "incorrecta"),
    ).rejects.toThrow(AppException);
    await expect(service.verify("token-invalido")).rejects.toThrow(AppException);
  });

  it("rota el refresh token e invalida el anterior", async () => {
    const first = await service.login(
      customerEmail,
      "CinetruxDemo2026!",
    );
    const second = await service.refresh(first.refreshToken);
    await expect(service.refresh(first.refreshToken)).rejects.toThrow(AppException);
    await expect(service.verify(first.accessToken)).rejects.toThrow(AppException);
    await expect(service.verify(second.accessToken)).resolves.toMatchObject({ id: first.user.id });
  });

  it("registra clientes y revoca las sesiones al cambiar contraseña", async () => {
    const session = await service.register(
      `${prefix}-nuevo@cinetrux.test`,
      "PasswordSeguro123!",
    );
    expect(session.user.role).toBe(UserRole.CUSTOMER);
    await service.changePassword(
      session.user.id,
      "PasswordSeguro123!",
      "PasswordNuevo123!",
    );
    await expect(service.verify(session.accessToken)).rejects.toThrow(AppException);
    expect(
      (await service.login(`${prefix}-nuevo@cinetrux.test`, "PasswordNuevo123!")).user.id,
    ).toBe(session.user.id);
  });

  it("consume el token de recuperación una sola vez", async () => {
    const session = await service.register(
      `${prefix}-recuperar@cinetrux.test`,
      "PasswordSeguro123!",
    );
    const reset = await service.forgotPassword(session.user.email);
    expect(reset.developmentResetToken).toBeDefined();
    await service.resetPassword(reset.developmentResetToken!, "PasswordNuevo123!");
    await expect(service.resetPassword(reset.developmentResetToken!, "OtroPassword123!")).rejects.toThrow(AppException);
    await expect(service.verify(session.accessToken)).rejects.toThrow(AppException);
    expect(
      (await service.login(session.user.email, "PasswordNuevo123!")).user.id,
    ).toBe(session.user.id);
  });

  it("cierra la sesión actual sin afectar a otra sesión", async () => {
    const first = await service.login(
      customerEmail,
      "CinetruxDemo2026!",
    );
    const second = await service.login(
      customerEmail,
      "CinetruxDemo2026!",
    );
    await service.logout(first.user.id, service.sessionId(first.accessToken));
    await expect(service.verify(first.accessToken)).rejects.toThrow(AppException);
    await expect(service.verify(second.accessToken)).resolves.toMatchObject({ id: second.user.id });
  });

  it("limita intentos de login usando el almacén de caché", async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await expect(
        service.login("bloqueado@cinetrux.test", "incorrecta"),
      ).rejects.toThrow(AppException);
    }
    await expect(
      service.login("bloqueado@cinetrux.test", "incorrecta"),
    ).rejects.toMatchObject({
      response: { code: "AUTH_RATE_LIMITED" },
    });
  });
});
