import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  AgentProfileSchema,
  agentProfilePregnancyIssue,
  DEFAULT_AGENT_PROFILE,
  SexSchema,
  type AgentProfile,
  type PutAgentProfileRequest,
} from "@kinetiq/contracts";
import { agentProfiles, profiles, recommendations, type UserTransaction } from "@kinetiq/db";
import { and, eq, inArray } from "drizzle-orm";
import { serverNow } from "../advice/advice-window.js";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { shiftDate, todayInVietnam } from "../today/today-date.js";

const columns = {
  hrMedication: agentProfiles.hrMedication,
  conditions: agentProfiles.conditions,
  injuries: agentProfiles.injuries,
  pregnant: agentProfiles.pregnant,
  updatedAt: agentProfiles.updatedAt,
};

type AgentProfileRow = { [K in keyof typeof columns]: (typeof agentProfiles.$inferSelect)[K] };

/**
 * Hồ sơ an toàn của chính người gọi (Spec §10.9), đọc và ghi qua `UserContextService` (RLS) và luôn lọc theo mã của
 * phiên: Admin đọc được dòng của mọi người ở tầng RLS nhưng route chỉ trả hồ sơ của mình.
 */
@Injectable()
export class AgentProfileService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** Chưa lưu lần nào thì `DEFAULT_AGENT_PROFILE` (không ghi gì). */
  async get(session: UserContextSession): Promise<AgentProfile> {
    const [row] = await this.userContext.run(session, (tx) =>
      tx.select(columns).from(agentProfiles).where(eq(agentProfiles.userId, session.user.id)).limit(1),
    );
    return row ? toAgentProfile(row) : DEFAULT_AGENT_PROFILE;
  }

  /**
   * Thay cả hồ sơ (upsert). Hồ sơ giới tính nam mà `pregnant = true` thì 400 với câu tiếng Việt. Trong cùng giao dịch
   * xoá bản lời khuyên buổi sáng đã lưu của hôm nay (và ngày mai): màn Hôm nay dựng lại bản luật với hồ sơ mới ngay
   * lần đọc sau, không giữ bài tập đã kê theo hồ sơ cũ. `updated_at` đổi theo mỗi lần lưu là phiên bản hồ sơ: job sáng
   * đang chạy dở với hồ sơ cũ thấy phiên bản đã đổi thì bỏ ghi.
   */
  async put(session: UserContextSession, body: PutAgentProfileRequest): Promise<AgentProfile> {
    const userId = session.user.id;
    const row = await this.userContext.run(session, async (tx) => {
      await assertPregnancyAllowed(tx, userId, body.pregnant);
      const values = { ...body, injuries: body.injuries.map((i) => ({ area: i.area, note: i.note })) };
      const [saved] = await tx
        .insert(agentProfiles)
        .values({ userId, ...values })
        .onConflictDoUpdate({ target: agentProfiles.userId, set: { ...values, updatedAt: new Date() } })
        .returning(columns);
      // Tin sáng 00:00–00:14 có mốc đồng bộ từ tối hôm trước nên bản sáng của ngày mai có thể đã sinh: xoá cả hai.
      const today = todayInVietnam(serverNow());
      await tx
        .delete(recommendations)
        .where(
          and(
            eq(recommendations.userId, userId),
            inArray(recommendations.date, [today, shiftDate(today, 1)]),
            eq(recommendations.window, "morning"),
          ),
        );
      return saved;
    });
    if (!row) throw new Error("AgentProfileService: upsert không trả về dòng nào");
    return toAgentProfile(row);
  }
}

async function assertPregnancyAllowed(tx: UserTransaction, userId: string, pregnant: boolean): Promise<void> {
  if (!pregnant) return;
  const [profile] = await tx.select({ sex: profiles.sex }).from(profiles).where(eq(profiles.userId, userId)).limit(1);
  const sex = SexSchema.catch("unspecified").parse(profile?.sex ?? "unspecified");
  const issue = agentProfilePregnancyIssue(pregnant, sex);
  if (issue !== null) {
    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", [
      { path: "pregnant", message: issue },
    ]);
  }
}

/** Kiểm lại theo hợp đồng: giá trị lệch thành lỗi 500 thay vì trả sai. */
function toAgentProfile(row: AgentProfileRow): AgentProfile {
  return AgentProfileSchema.parse({ ...row, updatedAt: row.updatedAt.toISOString() });
}
