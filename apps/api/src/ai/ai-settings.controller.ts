import { Body, Controller, Delete, Get, Inject, Patch, Put } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import {
  AiCoachProfileSchema,
  PatchAiKeyRequestSchema,
  PutAiConsentRequestSchema,
  PutAiKeyRequestSchema,
  type AiCoachProfile,
  type AiSettings,
  type PatchAiKeyRequest,
  type PutAiConsentRequest,
  type PutAiKeyRequest,
} from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { AiSettingsService } from "./ai-settings.service.js";

/** Hai route này hỏi hãng AI: chặn chặt hơn mức chung để không ai dùng Kinetiq dò khoá. */
const KeyCheckThrottle = () => Throttle({ default: { limit: 10, ttl: 60_000 } });

/** Cài đặt trợ lý của chính người đang đăng nhập; không nhận mã người dùng từ ngoài, không bao giờ trả khoá. */
@Controller("me/ai")
export class AiSettingsController {
  constructor(@Inject(AiSettingsService) private readonly settings: AiSettingsService) {}

  @Get("settings")
  get(@CurrentSession() session: AuthSession): Promise<AiSettings> {
    return this.settings.get(session);
  }

  @Put("key")
  @KeyCheckThrottle()
  putKey(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(PutAiKeyRequestSchema)) body: PutAiKeyRequest,
  ): Promise<AiSettings> {
    return this.settings.putKey(session, body);
  }

  @Patch("key")
  @KeyCheckThrottle()
  patchKey(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(PatchAiKeyRequestSchema)) body: PatchAiKeyRequest,
  ): Promise<AiSettings> {
    return this.settings.patchKey(session, body);
  }

  @Delete("key")
  removeKey(@CurrentSession() session: AuthSession): Promise<AiSettings> {
    return this.settings.removeKey(session);
  }

  @Put("consent")
  putConsent(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(PutAiConsentRequestSchema)) body: PutAiConsentRequest,
  ): Promise<AiSettings> {
    return this.settings.putConsent(session, body);
  }

  /** Chưa lưu lần nào thì trả mặc định. */
  @Get("profile")
  getProfile(@CurrentSession() session: AuthSession): Promise<AiCoachProfile> {
    return this.settings.getProfile(session);
  }

  @Put("profile")
  putProfile(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(AiCoachProfileSchema)) body: AiCoachProfile,
  ): Promise<AiCoachProfile> {
    return this.settings.putProfile(session, body);
  }
}
