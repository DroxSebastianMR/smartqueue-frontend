import { HttpStatus, Injectable } from "@nestjs/common";
import { AppException } from "@/common/exceptions/app.exception";
import { AuthSessionService } from "@/modules/auth/services/auth-session.service";
import { PasswordService } from "@/modules/auth/services/password.service";
import { AuthErrorCode } from "@/modules/auth/enums/auth-error-code.enum";
import { AuthRepository } from "@/modules/auth/repositories/auth.repository";

@Injectable()
export class RegistrationService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly passwords: PasswordService,
    private readonly sessions: AuthSessionService,
  ) {}
  async execute(email: string, password: string) {
    const normalized = email.trim().toLowerCase();
    const customer = await this.repository.createCustomer(normalized, this.passwords.hash(password));
    if (!customer)
      throw new AppException(
        AuthErrorCode.EMAIL_TAKEN,
        "El correo ya está registrado",
        HttpStatus.CONFLICT,
      );
    return this.sessions.issue(customer);
  }
}
