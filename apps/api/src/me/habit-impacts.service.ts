import { Inject, Injectable } from "@nestjs/common";
import { HabitImpactListResponseSchema, type HabitImpactListResponse } from "@kinetiq/contracts";
import { habitImpacts } from "@kinetiq/scoring";
import { readHabitImpactInput } from "@kinetiq/worker";
import { serverNow } from "../advice/advice-window.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { todayInVietnam } from "../today/today-date.js";

// Đầu vào đọc bằng `readHabitImpactInput` của `@kinetiq/worker` (dùng chung với job buổi sáng và tổng kết tuần).
export { readHabitImpactInput };

/**
 * Tác động thói quen của chính người gọi (Spec §10.7), tính khi đọc, không lưu. Đọc qua `UserContextService` (RLS),
 * luôn lọc theo mã của phiên; ngày tính là hôm nay theo giờ Việt Nam.
 */
@Injectable()
export class HabitImpactsService {
  /** Đồng hồ của máy chủ (`KINETIQ_NOW` khi không phải production, như lời khuyên); test thay bằng thời điểm cố định. */
  now: () => Date = () => serverNow();

  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  async list(session: UserContextSession): Promise<HabitImpactListResponse> {
    const today = todayInVietnam(this.now());
    const input = await this.userContext.run(session, (tx) => readHabitImpactInput(tx, session.user.id, today));
    // Lệch hợp đồng thì ném lỗi (500), không trả số sai.
    return HabitImpactListResponseSchema.parse(habitImpacts(input));
  }
}
