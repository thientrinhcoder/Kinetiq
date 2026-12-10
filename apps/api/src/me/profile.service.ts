import { Inject, Injectable } from "@nestjs/common";
import { ProfileSchema, type Profile, type UpdateProfileRequest } from "@kinetiq/contracts";
import { profiles } from "@kinetiq/db";
import { eq } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";

/** Hồ sơ khi người dùng chưa lưu lần nào; công thức điểm khi đó dùng mặc định của Spec §11. */
export const DEFAULT_PROFILE: Profile = { birthYear: null, sex: "unspecified", sleepNeedBaseMin: null };

type ProfileRow = Pick<typeof profiles.$inferSelect, "birthYear" | "sex" | "sleepNeedBaseMin">;

const columns = {
  birthYear: profiles.birthYear,
  sex: profiles.sex,
  sleepNeedBaseMin: profiles.sleepNeedBaseMin,
};

/**
 * Hồ sơ của chính người gọi, đọc và ghi qua `UserContextService` (RLS). Luôn lọc theo mã của phiên:
 * Admin đọc được dòng của mọi người ở tầng RLS nhưng route `/api/me/profile` chỉ trả hồ sơ của mình.
 */
@Injectable()
export class ProfileService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  async get(session: UserContextSession): Promise<Profile> {
    const [row] = await this.userContext.run(session, (tx) =>
      tx.select(columns).from(profiles).where(eq(profiles.userId, session.user.id)).limit(1),
    );
    return row ? toProfile(row) : DEFAULT_PROFILE;
  }

  /**
   * Upsert: chưa có dòng thì tạo với mặc định cho trường không gửi; đã có thì chỉ đổi trường có trong
   * thân (gửi `null` là xoá giá trị). Trả hồ sơ sau khi lưu.
   */
  async update(session: UserContextSession, changes: UpdateProfileRequest): Promise<Profile> {
    const [row] = await this.userContext.run(session, (tx) =>
      tx
        .insert(profiles)
        .values({ userId: session.user.id, ...DEFAULT_PROFILE, ...changes })
        .onConflictDoUpdate({ target: profiles.userId, set: { ...changes, updatedAt: new Date() } })
        .returning(columns),
    );
    if (!row) throw new Error("ProfileService: upsert không trả về dòng nào");
    return toProfile(row);
  }
}

/** Kiểm lại theo hợp đồng: giá trị lệch (ví dụ `sex` ngoài danh sách) thành lỗi 500 thay vì trả sai. */
function toProfile(row: ProfileRow): Profile {
  return ProfileSchema.parse(row);
}
