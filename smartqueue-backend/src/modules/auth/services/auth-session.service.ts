import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { HttpStatus, Injectable } from "@nestjs/common";
import { AppException } from "@/common/exceptions/app.exception";
import { TokenService } from "@/modules/auth/services/token.service";
import { permissionsFor } from "@/modules/auth/constants/role-permissions.constant";
import { AuthErrorCode } from "@/modules/auth/enums/auth-error-code.enum";
import { AuthRepository, type AuthAccount } from "@/modules/auth/repositories/auth.repository";
import type { LoginResponseDto, SessionUserDto } from "@/modules/auth/dto/login-response.dto";

@Injectable()
export class AuthSessionService {
  constructor(private readonly repository: AuthRepository, private readonly tokens: TokenService) {}

  private create(account: AuthAccount) {
    const id = randomUUID();
    const refreshToken = `${id}.${randomBytes(32).toString("base64url")}`;
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000);
    const record = { id, userId: account.id, tokenHash: this.repository.digest(refreshToken), expiresAt };
    const result: LoginResponseDto = {
      ...this.tokens.issue(account.id, id),
      tokenType: "Bearer",
      refreshToken,
      refreshExpiresAt: expiresAt.toISOString(),
      user: this.toUser(account),
    };
    return { record, result };
  }

  async issue(account: AuthAccount) {
    if (!account.roles.length) throw this.invalid();
    const { record, result } = this.create(account);
    await this.repository.saveSession(record);
    return result;
  }

  async refresh(rawToken: string) {
    const [id, secret, extra] = rawToken.split(".");
    const record = id && secret && !extra ? await this.repository.findSession(id) : null;
    const hash = this.repository.digest(rawToken);
    if (!record || record.revokedAt || record.expiresAt <= new Date() ||
        record.tokenHash.length !== hash.length || !timingSafeEqual(Buffer.from(hash), Buffer.from(record.tokenHash)) ||
        record.account?.status !== "ACTIVE" || !record.account.roles.length) throw this.invalid();
    const { record: next, result } = this.create(record.account);
    if (!await this.repository.rotateSession(id, hash, next)) throw this.invalid();
    return result;
  }

  async verify(token: string) {
    const claims = this.tokens.verify(token);
    const record = await this.repository.findSession(claims.sid);
    if (!record || record.revokedAt || record.expiresAt <= new Date() || record.userId !== claims.sub ||
        record.account?.status !== "ACTIVE" || !record.account.roles.length) throw this.invalid();
    return this.toUser(record.account);
  }

  sessionId(token: string) {
    return this.tokens.verify(token).sid;
  }

  async logout(userId: string, sessionId: string) {
    await this.repository.revokeSession(sessionId, userId);
  }

  logoutAll(userId: string) {
    return this.repository.revokeAll(userId);
  }

  async listSessions(userId: string) {
    return (await this.repository.listSessions(userId)).map(item => ({ id: item.id, expiresAt: item.expiresAt.toISOString() }));
  }

  async revokeSession(userId: string, sessionId: string) {
    if (!await this.repository.revokeSession(sessionId, userId)) {
      throw new AppException(AuthErrorCode.SESSION_REVOKED, "Sesión no encontrada", HttpStatus.NOT_FOUND);
    }
  }

  private invalid() {
    return new AppException(AuthErrorCode.SESSION_REVOKED, "Sesión inválida o vencida", HttpStatus.UNAUTHORIZED);
  }

  private toUser(account: AuthAccount): SessionUserDto {
    return { id: account.id, email: account.email, role: account.roles[0], roles: account.roles, permissions: permissionsFor(account.roles) };
  }
}
