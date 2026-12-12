import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post } from "@nestjs/common";
import {
  ChangePasswordRequestSchema,
  MeResponseSchema,
  type ChangePasswordRequest,
  type MeResponse,
} from "@kinetiq/contracts";
import { passkey, type Database } from "@kinetiq/db";
import { eq } from "drizzle-orm";
import { AllowPasskeyRequired, AllowPasswordChangeRequired, CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { DATABASE } from "../auth/auth.module.js";
import { PasswordService } from "../auth/password.service.js";
import { PasswordBodyPipe } from "../common/password-body.pipe.js";

@Controller("me")
@AllowPasswordChangeRequired()
export class MeController {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(PasswordService) private readonly passwords: PasswordService,
  ) {}

  /**
   * Người dùng của phiên hiện tại, từ cookie phiên hoặc `Authorization: Bearer <token>`. Thành viên vừa vào
   * bằng link mời vẫn đọc được (hasPasskey = false) để web đưa tới bước tạo passkey.
   */
  @Get()
  @AllowPasskeyRequired()
  async me(@CurrentSession() session: AuthSession): Promise<MeResponse> {
    const { user } = session;
    const [firstPasskey] = await this.db
      .select({ id: passkey.id })
      .from(passkey)
      .where(eq(passkey.userId, user.id))
      .limit(1);
    return MeResponseSchema.parse({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: user.mustChangePassword ?? false,
        hasPasskey: firstPasskey !== undefined,
      },
    });
  }

  /** Đổi mật khẩu của chính mình; thành công trả 204, các phiên khác bị thu hồi. */
  @Post("password")
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentSession() session: AuthSession,
    @Body(new PasswordBodyPipe(ChangePasswordRequestSchema, "newPassword")) body: ChangePasswordRequest,
  ): Promise<void> {
    await this.passwords.changeOwnPassword({
      userId: session.user.id,
      currentSessionId: session.session.id,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });
  }
}
