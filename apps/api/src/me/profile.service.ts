import { Inject, Injectable } from "@nestjs/common";
import { ProfileSchema, type Profile, type UpdateProfileRequest } from "@kinetiq/contracts";
import { profiles } from "@kinetiq/db";
import { eq } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { profileValidationException } from "./profile-body.pipe.js";
import { RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";

/** Thông báo khi không xếp được job tính lại: hồ sơ chưa đổi, người dùng chỉ cần lưu lại. */
export const PROFILE_RECOMPUTE_UNAVAILABLE_MESSAGE =
  "Chưa lưu được hồ sơ vì hệ thống tạm chưa tính lại được điểm. Hồ sơ của bạn chưa thay đổi, hãy thử lại sau ít phút.";

/** Hồ sơ khi người dùng chưa lưu lần nào; công thức điểm khi đó dùng mặc định của Spec §11. */
export const DEFAULT_PROFILE: Profile = {
  birthYear: null,
  sex: "unspecified",
  sleepNeedBaseMin: null,
  heightCm: null,
  smokingStatus: "unspecified",
  smokingQuitYear: null,
};

/**
 * Trường hồ sơ đi vào công thức điểm; đổi chiều cao hay hút thuốc thì điểm không đổi nên không tính lại. Cân
 * nặng nhập theo từng lần khám (`BodyMeasurementsService`).
 */
const SCORE_INPUT_FIELDS = ["birthYear", "sex", "sleepNeedBaseMin"] as const;

type ProfileRow = Pick<
  typeof profiles.$inferSelect,
  "birthYear" | "sex" | "sleepNeedBaseMin" | "heightCm" | "smokingStatus" | "smokingQuitYear"
>;

const columns = {
  birthYear: profiles.birthYear,
  sex: profiles.sex,
  sleepNeedBaseMin: profiles.sleepNeedBaseMin,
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
   * chỉ đi với `former`) và sai thì 400 `VALIDATION_FAILED`. Khi thân đổi năm sinh, giới tính hoặc nhu cầu
   * ngủ thì trong cùng giao dịch xếp job `recompute-scores` cho 28 ngày gần nhất để điểm khớp hồ sơ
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
      // Xếp job trong cùng giao dịch: lỗi ở đây làm rollback lần ghi hồ sơ.
      if (affectsScores && rows.length > 0) {
        await this.recomputeQueue.sendRecent(session.user.id, "profile", PROFILE_RECOMPUTE_UNAVAILABLE_MESSAGE, tx);
      }
      return rows;
    });
    if (!row) throw new Error("ProfileService: upsert không trả về dòng nào");
    return toProfile(row);
  }

}

/** Kiểm lại theo hợp đồng: giá trị lệch (ví dụ `sex` ngoài danh sách) thành lỗi 500 thay vì trả sai. */
function toProfile(row: ProfileRow): Profile {
  return ProfileSchema.parse(row);
}
