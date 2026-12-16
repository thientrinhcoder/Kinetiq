import { Inject, Injectable } from "@nestjs/common";
import {
  DEFAULT_MORNING_TIME,
  DEFAULT_TRAINING_GOAL,
  ProfileSchema,
  type Profile,
  type UpdateProfileRequest,
} from "@kinetiq/contracts";
import { notificationPrefs, profiles, type UserTransaction } from "@kinetiq/db";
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
  weeklyIntensityGoalMin: null,
  trainingGoal: DEFAULT_TRAINING_GOAL,
  morningTime: DEFAULT_MORNING_TIME,
};

/**
 * Trường hồ sơ đi vào công thức điểm; đổi chiều cao, hút thuốc, mục tiêu phút cường độ, mục tiêu thể lực hay giờ buổi
 * sáng thì điểm không đổi nên không tính lại (khuyến nghị đọc mục tiêu mới từ lần dựng sau, không tính lại lịch sử).
 * Cân nặng nhập theo từng lần khám (`BodyMeasurementsService`).
 */
const SCORE_INPUT_FIELDS = ["birthYear", "sex", "sleepNeedBaseMin"] as const;

/** Hồ sơ trừ giờ buổi sáng: các cột của bảng `profiles`. */
type ProfileColumns = Omit<Profile, "morningTime">;

const columns = {
  birthYear: profiles.birthYear,
  sex: profiles.sex,
  sleepNeedBaseMin: profiles.sleepNeedBaseMin,
  heightCm: profiles.heightCm,
  smokingStatus: profiles.smokingStatus,
  smokingQuitYear: profiles.smokingQuitYear,
  weeklyIntensityGoalMin: profiles.weeklyIntensityGoalMin,
  trainingGoal: profiles.trainingGoal,
};

type ProfileRow = { [K in keyof typeof columns]: (typeof profiles.$inferSelect)[K] };

const { morningTime: _defaultMorningTime, ...DEFAULT_PROFILE_COLUMNS } = DEFAULT_PROFILE;

/**
 * Hồ sơ của chính người gọi, đọc và ghi qua `UserContextService` (RLS). Luôn lọc theo mã của phiên:
 * Admin đọc được dòng của mọi người ở tầng RLS nhưng route `/api/me/profile` chỉ trả hồ sơ của mình. Giờ buổi sáng
 * (`morningTime`) nằm ở `notification_prefs.morning_time`, các trường còn lại ở `profiles`.
 */
@Injectable()
export class ProfileService {
  constructor(
    @Inject(UserContextService) private readonly userContext: UserContextService,
    @Inject(RecomputeScoresQueueService) private readonly recomputeQueue: RecomputeScoresQueueService,
  ) {}

  async get(session: UserContextSession): Promise<Profile> {
    return this.userContext.run(session, async (tx) => {
      const [row] = await tx.select(columns).from(profiles).where(eq(profiles.userId, session.user.id)).limit(1);
      return toProfile(row ?? DEFAULT_PROFILE_COLUMNS, await readMorningTime(tx, session.user.id));
    });
  }

  /**
   * Upsert: chưa có dòng thì tạo với mặc định cho trường không gửi; đã có thì chỉ đổi trường có trong
   * thân (gửi `null` là xoá giá trị). Hồ sơ sau khi gộp được kiểm lại theo hợp đồng (ví dụ năm bỏ thuốc
   * chỉ đi với `former`) và sai thì 400 `VALIDATION_FAILED`. `morningTime` ghi vào `notification_prefs` (upsert, giữ
   * các cài đặt khác); thân chỉ có `morningTime` thì không tạo dòng `profiles`. Khi thân đổi năm sinh, giới tính hoặc
   * nhu cầu ngủ thì trong cùng giao dịch xếp job `recompute-scores` cho 28 ngày gần nhất để điểm khớp hồ sơ mới; trường
   * khác không vào công thức điểm nên không xếp job. Xếp job lỗi thì huỷ giao dịch và trả 503 `SERVICE_UNAVAILABLE`:
   * hồ sơ không bao giờ đổi mà điểm không được tính lại. Trả hồ sơ sau khi lưu.
   */
  async update(session: UserContextSession, changes: UpdateProfileRequest): Promise<Profile> {
    const userId = session.user.id;
    const { morningTime, ...profileChanges } = changes;
    const affectsScores = SCORE_INPUT_FIELDS.some((field) => changes[field] !== undefined);
    const hasProfileChanges = Object.keys(profileChanges).length > 0;
    return this.userContext.run(session, async (tx) => {
      const [current] = await tx.select(columns).from(profiles).where(eq(profiles.userId, userId)).limit(1);
      const currentTime = await readMorningTime(tx, userId);
      const merged = ProfileSchema.safeParse({ ...(current ?? DEFAULT_PROFILE_COLUMNS), morningTime: currentTime, ...changes });
      if (!merged.success) throw profileValidationException(merged.error.issues);

      let row: ProfileRow | ProfileColumns = current ?? DEFAULT_PROFILE_COLUMNS;
      if (hasProfileChanges) {
        const [saved] = await tx
          .insert(profiles)
          .values({ userId, ...DEFAULT_PROFILE_COLUMNS, ...profileChanges })
          .onConflictDoUpdate({ target: profiles.userId, set: { ...profileChanges, updatedAt: new Date() } })
          .returning(columns);
        if (!saved) throw new Error("ProfileService: upsert không trả về dòng nào");
        row = saved;
      }
      if (morningTime !== undefined) {
        await tx
          .insert(notificationPrefs)
          .values({ userId, morningTime })
          .onConflictDoUpdate({ target: notificationPrefs.userId, set: { morningTime, updatedAt: new Date() } });
      }
      // Xếp job trong cùng giao dịch: lỗi ở đây làm rollback lần ghi hồ sơ.
      if (affectsScores) {
        await this.recomputeQueue.sendRecent(userId, "profile", PROFILE_RECOMPUTE_UNAVAILABLE_MESSAGE, tx);
      }
      return toProfile(row, morningTime ?? currentTime);
    });
  }
}

/** Giờ buổi sáng `HH:MM` của người dùng; chưa có dòng `notification_prefs` thì mặc định 06:25. */
async function readMorningTime(tx: UserTransaction, userId: string): Promise<string> {
  const [prefs] = await tx
    .select({ morningTime: notificationPrefs.morningTime })
    .from(notificationPrefs)
    .where(eq(notificationPrefs.userId, userId))
    .limit(1);
  // Cột `time` trả `HH:MM:SS`; hợp đồng dùng `HH:MM`.
  return prefs ? prefs.morningTime.slice(0, 5) : DEFAULT_MORNING_TIME;
}

/** Kiểm lại theo hợp đồng: giá trị lệch (ví dụ `sex` ngoài danh sách) thành lỗi 500 thay vì trả sai. */
function toProfile(row: ProfileRow | ProfileColumns, morningTime: string): Profile {
  return ProfileSchema.parse({ ...row, morningTime });
}
