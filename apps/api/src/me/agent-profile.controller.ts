import { Body, Controller, Get, Inject, Put } from "@nestjs/common";
import type { AgentProfile, PutAgentProfileRequest } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { AgentProfileBodyPipe } from "./agent-profile-body.pipe.js";
import { AgentProfileService } from "./agent-profile.service.js";

/**
 * Hồ sơ an toàn của trợ lý (thuốc ảnh hưởng nhịp tim, bệnh nền, chấn thương, thai kỳ) của chính người đang đăng nhập;
 * không nhận mã người dùng từ ngoài. Bị chặn khi đang dùng mật khẩu tạm như các route dữ liệu khác.
 */
@Controller("me/agent-profile")
export class AgentProfileController {
  constructor(@Inject(AgentProfileService) private readonly agentProfiles: AgentProfileService) {}

  /** Chưa lưu lần nào thì trả hồ sơ mặc định với `updatedAt: null`. */
  @Get()
  get(@CurrentSession() session: AuthSession): Promise<AgentProfile> {
    return this.agentProfiles.get(session);
  }

  /** Thay cả hồ sơ, trả 200 với hồ sơ sau khi lưu; nam mà `pregnant` thì 400. */
  @Put()
  put(@CurrentSession() session: AuthSession, @Body(new AgentProfileBodyPipe()) body: PutAgentProfileRequest): Promise<AgentProfile> {
    return this.agentProfiles.put(session, body);
  }
}
