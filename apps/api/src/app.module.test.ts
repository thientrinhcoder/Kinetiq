import { describe, it } from "vitest";

describe("AppModule", () => {
  it.todo("mọi route nằm dưới tiền tố toàn cục /api");
  it.todo("giới hạn tần suất 60 yêu cầu mỗi phút cho mỗi IP; yêu cầu thứ 61 nhận 429 RATE_LIMITED");
  it.todo("KINETIQ_RATE_LIMIT_PER_MIN=600 nới hạn mức lên 600 yêu cầu mỗi phút; không đặt thì giữ 60");
  it.todo("biên: bộ đếm giới hạn reset sau 60 giây");
});
