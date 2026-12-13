import { randomUUID } from "node:crypto";
import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { DEFAULT_TIMEZONE, ProfileSchema, type Profile, type UpdateProfileRequest } from "@kinetiq/contracts";
import { profiles } from "@kinetiq/db";
import { eq } from "drizzle-orm";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { profileValidationException } from "./profile-body.pipe.js";
import { RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";

/** Số ngày gần nhất tính lại khi hồ sơ đổi (cùng cửa sổ nền 28 ngày của công thức điểm). */
export const PROFILE_RECOMPUTE_DAYS = 28;

const DAY_MS = 86_400_000;

/** Thông báo khi không xếp được job tính lại: hồ sơ chưa đổi, người dùng chỉ cần lưu lại. */
export const PROFILE_RECOMPUTE_UNAVAILABLE_MESSAGE =
  "Chưa lưu được hồ sơ vì hệ thống tạm chưa tính lại được điểm. Hồ sơ của bạn chưa thay đổi, hãy thử lại sau ít phút.";

/** `count` ngày liền nhau kết thúc ở ngày hiện tại theo giờ Việt Nam (gồm cả hai đầu), tăng dần. */
export function recentVietnamDays(count: number = PROFILE_RECOMPUTE_DAYS, now: Date = new Date()): string[] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE }).format(now);
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(end - (count - 1 - i) * DAY_MS).toISOString().slice(0, 10));
}

/** Hồ sơ khi người dùng chưa lưu lần nào; công thức điểm khi đó dùng mặc định của Spec §11. */
export const DEFAULT_PROFILE: Profile = {
  birthYear: null,
  sex: "unspecified",
  sleepNeedBaseMin: null,
  weightKg: null,
  heightCm: null,
  smokingStatus: "unspecified",
  smokingQuitYear: null,
};

/** Trường hồ sơ đi vào công thức điểm; đổi chiều cao hay hút thuốc thì điểm không đổi nên không tính lại. */
const SCORE_INPUT_FIELDS = ["birthYear", "sex", "sleepNeedBaseMin", "weightKg"] as const;

type ProfileRow = Pick<
  typeof profiles.$inferSelect,
  "birthYear" | "sex" | "sleepNeedBaseMin" | "weightKg" | "heightCm" | "smokingStatus" | "smokingQuitYear"
>;

const columns = {
  birthYear: profiles.birthYear,
  sex: profiles.sex,
  sleepNeedBaseMin: profiles.sleepNeedBaseMin,
  weightKg: profiles.weightKg,
  heightCm: profiles.heightCm,
  smokingStatus: profiles.smokingStatus,
  smokingQuitYear: profiles.smokingQuitYear,
};

/**
 * Hồ sơ của chính người gọi, đọc và ghi qua `UserContextService` (RLS). Luôn lọc theo mã của phiên:
 * Admin đọc được dòng của mọi người ở tầng RLS nhưng route `/api/me/profile` chỉ trả hồ sơ của mình.
 */
@Injectable()
export class ProfileService {
  private readonly logger = new Logger(ProfileService.name);

  constructor(
    @Inject(UserContextService) private readonly userContext: UserContextService,
    @Inject(RecomputeScoresQueueService) private readonly recomputeQueue: RecomputeScoresQueueService,
  ) {}

  async get(session: UserContextSession): Promise<Profile> {
    const [row] = await this.userContext.run(session, (tx) =>
      tx.select(columns).from(profiles).where(eq(profiles.userId, session.user.id)).limit(1),
    );
    return row ? toProfile(row) : DEFAULT_PROFILE;
  }

  /**
   * Upsert: chưa có dòng thì tạo với mặc định cho trường không gửi; đã có thì chỉ đổi trường có trong
   * thân (gửi `null` là xoá giá trị). Hồ sơ sau khi gộp được kiểm lại theo hợp đồng (ví dụ năm bỏ thuốc
   * chỉ đi với `former`) và sai thì 400 `VALIDATION_FAILED`. Khi thân đổi năm sinh, giới tính, nhu cầu ngủ
   * hoặc cân nặng, trong cùng giao dịch xếp job `recompute-scores` cho 28 ngày gần nhất để điểm khớp hồ sơ
   * mới; đổi riêng chiều cao hay hút thuốc thì không xếp job vì hai trường chưa vào công thức nào. Xếp job
   * lỗi thì huỷ giao dịch và trả 503 `SERVICE_UNAVAILABLE`: hồ sơ không bao giờ đổi mà điểm không được tính
   * lại. Trả hồ sơ sau khi lưu.
   */
  async update(session: UserContextSession, changes: UpdateProfileRequest): Promise<Profile> {
    const affectsScores = SCORE_INPUT_FIELDS.some((field) => changes[field] !== undefined);
    const [row] = await this.userContext.run(session, async (tx) => {
      const [current] = await tx.select(columns).from(profiles).where(eq(profiles.userId, session.user.id)).limit(1);
      const merged = ProfileSchema.safeParse({ ...(current ?? DEFAULT_PROFILE), ...changes });
      if (!merged.success) throw profileValidationException(merged.error.issues);
      const rows = await tx
        .insert(profiles)
        .values({ userId: session.user.id, ...DEFAULT_PROFILE, ...changes })
        .onConflictDoUpdate({ target: profiles.userId, set: { ...changes, updatedAt: new Date() } })
        .returning(columns);
      // Xếp job trước khi giao dịch commit: lỗi ở đây làm rollback lần ghi hồ sơ.
      if (affectsScores && rows.length > 0) await this.enqueueRecompute(session.user.id);
      return rows;
    });
    if (!row) throw new Error("ProfileService: upsert không trả về dòng nào");
    return toProfile(row);
  }

  private async enqueueRecompute(userId: string): Promise<void> {
    try {
      await this.recomputeQueue.send({ userId, dates: recentVietnamDays() }, `profile-${randomUUID()}`);
    } catch (error) {
      this.logger.error(`Không xếp được job tính lại điểm sau khi đổi hồ sơ: ${error instanceof Error ? error.message : String(error)}`);
      throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SERVICE_UNAVAILABLE", PROFILE_RECOMPUTE_UNAVAILABLE_MESSAGE);
    }
  }
}

/** Kiểm lại theo hợp đồng: giá trị lệch (ví dụ `sex` ngoài danh sách) thành lỗi 500 thay vì trả sai. */
function toProfile(row: ProfileRow): Profile {
  return ProfileSchema.parse(row);
}
