import { describe, it } from "vitest";

describe("today: hợp đồng màn Hôm nay", () => {
  it.todo("chấp nhận ba điểm Hồi phục 0–100, Giấc ngủ 0–100, Strain 0–21 kèm algoVersion");
  it.todo("chấp nhận đúng bốn ô chỉ số: HRV đêm, nhịp tim nghỉ, thời gian ngủ, số bước");
  it.todo("chấp nhận trạng thái \"đang học cơ thể bạn\" với 5/14 ngày và điểm Hồi phục null");
  it.todo("recoveryZoneOf trả green khi ≥ 67, yellow khi 34–66, red khi ≤ 33");
  it.todo("biên: chấp nhận Hồi phục 0 và 100, Strain 0 và 21, ngày học 14/14");
  it.todo("biên: recoveryZoneOf(67) là green, recoveryZoneOf(66) là yellow, recoveryZoneOf(33) là red");
  it.todo("từ chối Hồi phục 101, Giấc ngủ -1, Strain 21,1");
  it.todo("từ chối vùng hồi phục không khớp điểm, ví dụ 72 điểm mà vùng red");
  it.todo("từ chối số ô chỉ số khác 4 hoặc trùng key");
  it.todo("từ chối daysCollected lớn hơn daysRequired hoặc trạng thái ready khi chưa đủ ngày");
  it.todo("từ chối date không đúng dạng YYYY-MM-DD hoặc updatedAt thiếu độ lệch múi giờ");
});
