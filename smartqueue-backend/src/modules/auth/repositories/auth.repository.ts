import { createHash } from "node:crypto";
import { Injectable, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma } from "@prisma/client";
import { PrismaService } from "@/common/prisma/prisma.service";
import { UserRole } from "@/modules/auth/enums/user-role.enum";
import { PasswordService } from "@/modules/auth/services/password.service";

const accountRoles = { roles: { select: { role: true } } } as const;
type AccountRecord = Prisma.UserGetPayload<{ include: typeof accountRoles }>;
export interface AuthAccount {
  id: string;
  email: string;
  passwordHash: string;
  roles: UserRole[];
  status: "ACTIVE" | "DISABLED" | "LOCKED";
}
type SessionWrite = Pick<Prisma.AuthSessionUncheckedCreateInput, "id" | "userId" | "tokenHash" | "expiresAt">;
const account = (user: AccountRecord | null): AuthAccount | null => user && ({
  id: user.id, email: user.email, passwordHash: user.passwordHash, status: user.status,
  roles: [...new Set(user.roles.map(item => item.role as UserRole))],
});

@Injectable()
export class AuthRepository implements OnModuleInit {
  constructor(private readonly config: ConfigService, private readonly passwords: PasswordService, private readonly db: PrismaService) {}

  async onModuleInit() {
    if (this.config.get("NODE_ENV") === "production") return;
    await this.seed(this.config.get("AUTH_DEMO_EMAIL", "demo@cinetrux.test"), this.config.get("AUTH_DEMO_PASSWORD", "CinetruxDemo2026!"), UserRole.CUSTOMER);
    await this.seed(this.config.get("AUTH_ADMIN_EMAIL", "admin@cinetrux.test"), this.config.get("AUTH_ADMIN_PASSWORD", "CinetruxAdmin2026!"), UserRole.ADMIN);
  }

  private async seed(configuredEmail: string, password: string, role: UserRole) {
    const email = configuredEmail.trim().toLowerCase();
    if (await this.findByEmail(email)) return;
    try {
      await this.db.user.create({ data: { email, passwordHash: this.passwords.hash(password), roles: { create: { role } } } });
    } catch (error) {
      if (!this.isDuplicate(error)) throw error;
    }
  }

  private isDuplicate(error: unknown) {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
  }

  async findByEmail(email: string) {
    return account(await this.db.user.findUnique({ where: { email: email.toLowerCase() }, include: accountRoles }));
  }

  async findById(id: string) {
    return account(await this.db.user.findUnique({ where: { id }, include: accountRoles }));
  }

  async createCustomer(email: string, passwordHash: string) {
    try {
      return account(await this.db.user.create({
        data: { email, passwordHash, roles: { create: { role: UserRole.CUSTOMER } } },
        include: accountRoles,
      }));
    } catch (error) {
      if (this.isDuplicate(error)) return null;
      throw error;
    }
  }

  async updatePassword(userId: string, passwordHash: string) {
    await this.db.$transaction([
      this.db.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.db.authSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ]);
  }

  async saveSession(session: SessionWrite) {
    await this.db.authSession.create({ data: session });
  }

  async findSession(id: string) {
    const result = await this.db.authSession.findUnique({
      where: { id },
      include: { user: { include: accountRoles } },
    });
    return result && { ...result, account: account(result.user) };
  }

  async rotateSession(id: string, tokenHash: string, next: SessionWrite) {
    return this.db.$transaction(async tx => {
      const now = new Date();
      const old = await tx.authSession.updateMany({
        where: { id, userId: next.userId, tokenHash, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (!old.count) return false;
      await tx.authSession.create({ data: next });
      return true;
    });
  }

  listSessions(userId: string) {
    return this.db.authSession.findMany({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() } } });
  }

  async revokeSession(id: string, userId: string) {
    const changed = await this.db.authSession.updateMany({ where: { id, userId, revokedAt: null }, data: { revokedAt: new Date() } });
    return changed.count > 0;
  }

  async revokeAll(userId: string) {
    await this.db.authSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async storeReset(rawToken: string, userId: string, expiresAt: number) {
    await this.db.passwordResetRequest.create({ data: { userId, tokenHash: this.digest(rawToken), expiresAt: new Date(expiresAt) } });
  }

  async redeemReset(rawToken: string) {
    const tokenHash = this.digest(rawToken);
    return this.db.$transaction(async tx => {
      const now = new Date();
      const result = await tx.passwordResetRequest.updateMany({ where: { tokenHash, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } });
      return result.count ? (await tx.passwordResetRequest.findUnique({ where: { tokenHash } }))?.userId : undefined;
    });
  }

  digest(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }
}