import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { ActivityDetail } from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { buildActivityDetail } from "./build-activity-detail.js";

export const ACTIVITY_NOT_FOUND_MESSAGE = "Không tìm thấy hoạt động này.";

/** Mã hoạt động hợp lệ: chữ, số, `.`, `_`, `:`, `-`, tối đa 100 ký tự (mã Garmin là số). */
const ACTIVITY_ID = /^[A-Za-z0-9._:-]{1,100}$/;

/** Chi tiết hoạt động của chính người gọi, đọc trong một transaction mang ngữ cảnh RLS của phiên. */
@Injectable()
export class ActivitiesService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /**
   * Không tồn tại, sai dạng hoặc của người khác đều cùng một `404 NOT_FOUND` tiếng Việt, để không lộ việc
   * mã đó có thuộc người khác hay không.
   */
  async getDetail(session: UserContextSession, activityId: string): Promise<ActivityDetail> {
    const detail = ACTIVITY_ID.test(activityId)
      ? await this.userContext.run(session, (tx) => buildActivityDetail(tx, session.user.id, activityId))
      : null;
    if (detail === null) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", ACTIVITY_NOT_FOUND_MESSAGE);
    return detail;
  }
}
