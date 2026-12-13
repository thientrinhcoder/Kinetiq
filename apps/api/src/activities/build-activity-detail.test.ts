import { describe, it } from "vitest";

describe("physiologicalDate", () => {
  it.todo("buổi 07:10 giờ Việt Nam sau giờ thức 06:30 thuộc ngày lịch đó");
  it.todo("buổi 01:30 trước giờ thức thuộc ngày hôm trước");
  it.todo("không có giấc ngủ chính: mốc là 04:00 giờ Việt Nam");
});

describe("splitSummariesFrom", () => {
  it.todo("bỏ dòng INTERVAL_ACTIVE và dòng thiếu noOfSplits");
  it.todo("giây thành phút một chữ số thập phân; mỗi splitType giữ dòng đầu");
  it.todo("đầu vào không phải mảng trả danh sách rỗng");
});

describe("zonesFrom", () => {
  it.todo("năm vùng giây thành phút; cả năm vùng vắng trả null");
});

describe("buildActivityDetail", () => {
  it.todo("hoạt động của người khác hoặc không tồn tại trả null");
  it.todo("workout.rpe thô 70 thành 7; strain và tải cơ bắp lấy từ điểm Strain của ngày sinh lý");
  it.todo("route luôn unsupported; planSteps rỗng");
  it.todo("splitSummaries đọc từ bản thô activity-detail hoặc phần tử activities-search theo activityId");
});
