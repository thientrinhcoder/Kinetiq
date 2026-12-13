import { describe, it } from "vitest";

describe("EnergyCard", () => {
  it.todo("đầy đủ: vòng 58, nhãn Ổn, ba số Lúc dậy 94, Nạp 64, Tiêu 36 và dòng 'Body Battery (Garmin) 61 · Cập nhật lúc 16:12'");
  it.todo("cả thẻ là một liên kết tới /chi-so/stress#nang-luong, cao ≥ 44, không có nút con");
  it.todo("đang xem ngày cũ 09/12/2026: liên kết là /chi-so/stress?ngay=2026-12-09#nang-luong");
  it.todo("đang hiệu chỉnh ngày đầu: chip 'Đang hiệu chỉnh (1/3 ngày)', Lúc dậy '—' kèm chữ ẩn 'chưa có dữ liệu', Nạp 0, Tiêu 0");
  it.todo("Body Battery null: dòng cuối 'Body Battery (Garmin) —', câu đọc 'Body Battery của Garmin: không có dữ liệu.'");
  it.todo("kinetiqEnergy vắng hoặc null: vòng '—', 'Chưa có Năng lượng' và lời nhắc đeo đồng hồ, không có ba số và dòng cuối, vẫn là liên kết");
  it.todo("band Cần nghỉ (5–25): nhãn 'Cần nghỉ', không có cảnh báo riêng");
  it.todo("ngày đã qua: dòng cuối 'Số cuối ngày 09/12' thay 'Cập nhật lúc'");
  it.todo("updatedAt khác ngày đang xem (hôm nay): 'Cập nhật lúc 22:35, 11/12'");
  it.todo("câu đọc bắt đầu bằng 'Năng lượng (Kinetiq)', 'Cập nhật lúc 16 giờ 12', kết thúc 'Xem chi tiết Năng lượng.'; vòng và chữ bên trong aria-hidden");
  it.todo("updatedAt hỏng: bỏ phần 'Cập nhật lúc', không ghi giờ bịa");
  it.todo("không cuộn ngang ở 402×874 và 430×932");
});

describe("energyStampText", () => {
  it.todo("hôm nay: 'Cập nhật lúc 14:02' theo giờ Asia/Ho_Chi_Minh");
  it.todo("ngày cũ: 'Số cuối ngày 09/12'");
});
