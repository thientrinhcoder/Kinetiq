import { Body, Controller, Get, Inject, Put } from "@nestjs/common";
import type { Profile, UpdateProfileRequest } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ProfileBodyPipe } from "./profile-body.pipe.js";
import { ProfileService } from "./profile.service.js";

/**
 * Hồ sơ cho công thức điểm của chính người đang đăng nhập; không nhận mã người dùng từ ngoài.
 * Khác `MeController`, route này bị chặn khi đang dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED).
 */
@Controller("me/profile")
export class ProfileController {
  constructor(@Inject(ProfileService) private readonly profiles: ProfileService) {}

  /** Chưa lưu lần nào thì trả mặc định `{ birthYear: null, sex: "unspecified", sleepNeedBaseMin: null }`. */
  @Get()
  get(@CurrentSession() session: AuthSession): Promise<Profile> {
    return this.profiles.get(session);
  }

  /** Cập nhật trường có trong thân (upsert), trả 200 với hồ sơ sau khi lưu; 503 khi chưa xếp được job tính lại điểm. */
  @Put()
  update(
    @CurrentSession() session: AuthSession,
    @Body(new ProfileBodyPipe()) body: UpdateProfileRequest,
  ): Promise<Profile> {
    return this.profiles.update(session, body);
  }
}
