import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import { AdminResetPasswordRequestSchema, type AdminResetPasswordRequest } from "@kinetiq/contracts";
import { CurrentSession, Roles, type AuthSession } from "../auth/auth-decorators.js";
import { PasswordService } from "../auth/password.service.js";
import { PasswordBodyPipe } from "../common/password-body.pipe.js";

@Controller("admin/users")
@Roles("admin")
export class AdminUsersController {
  constructor(@Inject(PasswordService) private readonly passwords: PasswordService) {}

  /** Admin đặt mật khẩu tạm cho thành viên theo email; thành công trả 204. */
  @Post("reset-password")
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @CurrentSession() session: AuthSession,
    @Body(new PasswordBodyPipe(AdminResetPasswordRequestSchema, "temporaryPassword")) body: AdminResetPasswordRequest,
  ): Promise<void> {
    await this.passwords.adminResetPassword({
      adminUserId: session.user.id,
      email: body.email,
      temporaryPassword: body.temporaryPassword,
    });
  }
}
