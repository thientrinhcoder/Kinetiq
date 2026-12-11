import { describe, it } from "vitest";

describe("pickTodayActivities", () => {
  it.todo("ngày có điểm Strain: lấy đúng các buổi trong strain.activities kèm Strain từng buổi một chữ số");
  it.todo("ngày có điểm Strain: không lấy buổi tập nằm ngoài cửa sổ ngày dù có trong bảng activities");
  it.todo("ngày chưa có điểm Strain nhưng có buổi tập 06:30 giờ Việt Nam: lấy từ bảng activities, strain null");
  it.todo("biên: buổi tập 23:50 giờ Việt Nam ngày D thuộc ngày D, buổi 00:10 ngày D+1 không thuộc");
  it.todo("sắp theo giờ bắt đầu tăng dần khi nguồn trả không theo thứ tự");
  it.todo("thời lượng làm tròn phút: 2.699 giây là 45 phút");
  it.todo("ngày không có buổi tập nào: trả mảng rỗng");
  it.todo("activityId là mã buổi tập phía nguồn, name có thể null");
});
