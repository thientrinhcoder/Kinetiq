import { describe, it } from "vitest";

describe("overlappingCopy", () => {
  it.todo("bản chèn có activityId = id gốc + 1.000.000.000.000, typeKey stop_watch, distance 0");
  it.todo("startTimeGMT, startTimeLocal sớm hơn 2 phút, giữ định dạng chuỗi gốc (dấu cách hay T, phần thập phân)");
  it.todo("beginTimestamp sớm hơn 120.000 ms, duration và elapsedDuration dài hơn 420 giây");
  it.todo("giây theo vùng hrTimeInZone_1..5 giữ nguyên như buổi gốc");
  it.todo("buổi gốc không bị sửa (không đổi đối tượng đầu vào)");
  it.todo("buổi thiếu activityId số hoặc duration thì không có bản chèn");
  it.todo("chuỗi giờ sai dạng giữ nguyên, không ném lỗi");
});

describe("withOverlappingActivities", () => {
  it.todo("mỗi buổi được theo sau bởi đúng một bản chèn; mảng rỗng cho mảng rỗng");
  it.todo("không chèn thêm cho phần tử đã là bản chèn");
  it.todo("bản chèn giao 100% buổi gốc nên quy tắc trùng ≥ 50% nhận là một buổi");
});
