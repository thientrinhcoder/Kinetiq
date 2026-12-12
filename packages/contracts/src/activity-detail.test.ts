import { describe, it } from "vitest";

describe("activity-detail: chi tiết hoạt động", () => {
  it.todo("buổi chạy Fenix có đủ mã workout.*, đoạn đánh số từ 1, năm vùng nhịp tim và công suất, thời gian tốt nhất");
  it.todo("buổi sức mạnh có bài tập (nhóm, hiệp, số lần, mức tạ kg, khối lượng kg) và quãng đường, tốc độ no_data");
  it.todo("buổi đi bộ ghi bằng Cirqa có công suất, động lực chạy no_data; powerZones null");
  it.todo("route luôn { status: 'unsupported' } (giao diện ghi 'Chưa hỗ trợ bản đồ')");
  it.todo("biên: buổi không có nhịp tim có hrZones null; danh sách đoạn, bài tập, giáo án rỗng được nhận");
  it.todo("lỗi: thêm khoá toạ độ (startLatitude, lat, lon, locationName) ở bất kỳ cấp nào bị từ chối");
  it.todo("lỗi: route có thêm path hoặc status khác unsupported bị từ chối");
  it.todo("lỗi: thiếu mã workout.* hoặc lẫn mã màn khác bị từ chối");
  it.todo("lỗi: đoạn đánh số không liên tiếp, vùng không đủ 5 hoặc sai thứ tự, cự ly thời gian tốt nhất lạ (2000 m) bị từ chối");
});
