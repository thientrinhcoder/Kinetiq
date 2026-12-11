import { HttpStatus, type PipeTransform } from "@nestjs/common";
import { ApiException } from "../common/api-exception.js";
import { ScoreDatePipe } from "../scores/score-date.pipe.js";
import { todayInVietnam } from "./today-date.js";

export const FUTURE_DATE_MESSAGE = "Không xem được ngày trong tương lai.";

/**
 * Kiểm query `date` của `GET /api/today`: bỏ trống thì là hôm nay giờ Việt Nam; sai dạng thì dùng lại
 * câu lỗi của `ScoreDatePipe`; ngày sau hôm nay thì `400 VALIDATION_FAILED` kèm câu tiếng Việt (path `date`).
 */
export class TodayDatePipe implements PipeTransform<unknown, string> {
  private readonly shape = new ScoreDatePipe();

  constructor(private readonly now: () => Date = () => new Date()) {}

  transform(value: unknown): string {
    const today = todayInVietnam(this.now());
    if (value === undefined) return today;
    const date = this.shape.transform(value);
    if (date > today) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", [
        { path: "date", message: FUTURE_DATE_MESSAGE },
      ]);
    }
    return date;
  }
}
