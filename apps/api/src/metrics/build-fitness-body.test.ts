import { describe, it } from "vitest";

describe("zoneFloors và fitnessAgeComponents", () => {
  it.todo("hồ sơ nhịp tim có ngưỡng 5 vùng thành mức sàn từng vùng");
  it.todo("hồ sơ thiếu: trả null, không suy ra");
});

describe("buildFitnessScreen", () => {
  it.todo("VO2 max và tuổi thể lực là giá trị mới nhất không sau ngày xem");
  it.todo("tài khoản chỉ có Cirqa chưa từng có VO2 max: fitness.vo2max là unsupported");
});

describe("buildBodyScreen", () => {
  it.todo("bước chân, mục tiêu, dinh dưỡng của ngày; cân nặng là lần đo mới nhất không sau ngày xem");
  it.todo("body.weight_goal không có cột lưu: no_data");
  it.todo("giai đoạn chu kỳ của ngày lấy từ cycle_days");
});
