import { describe, it } from "vitest";

describe("withLateHeartRate", () => {
  it.todo("mảng 720 mẫu: 360 mẫu đầu giữ nguyên, 360 mẫu sau tăng đúng 1 nhịp/phút");
  it.todo("mẫu có nhịp null giữ null");
  it.todo("không sửa đối tượng đầu vào (kho spike cache payload)");
  it.todo("payload không có heartRateValues, null hoặc mảng thì trả nguyên");
  it.todo("cùng đầu vào cho cùng đầu ra: hai lần gọi có cùng băm");
});

describe("withoutActivitiesOn", () => {
  it.todo("bỏ mọi buổi có startTimeLocal '2026-11-12 …', giữ buổi ngày khác");
  it.todo("buổi thiếu startTimeLocal được giữ");
  it.todo("mảng rỗng cho mảng rỗng");
});
