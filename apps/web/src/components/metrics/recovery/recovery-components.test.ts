import { describe, it } from "vitest";

describe("RecoveryAlerts", () => {
  it.todo("không có cảnh báo thì không dựng khối alerts");
  it.todo("section data-slot=alerts có h2 sr-only 'Cảnh báo lệch nền' và nằm trên thẻ tóm tắt");
  it.todo("mỗi cảnh báo một thẻ, một câu chung 'Đây là so sánh với mức nền của bạn, không phải chẩn đoán.' dưới thẻ cuối");
  it.todo("không role=alert, không nút tắt, không bấm được");
  it.todo("câu nhìn thấy aria-hidden kèm bản sr-only đọc ngày và đơn vị thành lời");
});

describe("RecoverySummary", () => {
  it.todo("vòng sm 72 'Hồi phục tốt', 'Cập nhật lúc 14:02'; updatedAt null hiện 'Chưa đồng bộ'");
  it.todo("ô HRV đêm qua '58 ms' + '+4 ms so với nền'; nhịp tim nghỉ '54 nhịp/phút' + '−2 nhịp/phút so với nền'");
  it.todo("đang học 5/14: vòng 5/14, chip, ô số không dòng so với nền");
  it.todo("ngày không có dữ liệu: vòng —, hai ô — kèm chữ ẩn, không hiện 0");
  it.todo("không có nền trong metric thì dùng dải baselineBands của ngày");
});

describe("RecoveryTrends", () => {
  it.todo("sáu thẻ đúng thứ tự: HRV đêm qua, Nhịp tim nghỉ, Nhịp thở khi ngủ, Hồi phục, SpO2 trung bình ngày, Body Battery cao nhất (Garmin)");
  it.todo("một xu hướng lỗi chỉ làm thẻ đó hiện lỗi, năm thẻ còn lại vẫn vẽ");
  it.todo("end của mọi xu hướng là ngày đang xem; khoảng theo ?khoang=");
  it.todo("ngày thiếu để trống, không nối đường, không vẽ 0");
});

describe("RecoveryNight", () => {
  it.todo("HRV trong đêm dùng trục theo khoảng ngủ của chuỗi; SpO2 theo giờ cả ngày");
  it.todo("chuỗi trống hiện trạng thái trống cùng chiều cao, không vẽ 0");
});

describe("RecoveryAbnormalHr", () => {
  it.todo("có ngưỡng và có lần vượt: liệt kê '14:22 · 128 nhịp/phút' sắp theo giờ");
  it.todo("có ngưỡng, không lần nào: 'Không có lần nào trong ngày này.'");
  it.todo("không có ngưỡng: 'Chưa đặt ngưỡng nhịp tim cao trên Garmin.'");
  it.todo("không có lời khuyên, không 'đi khám'");
});

describe("RecoveryAlertHistory", () => {
  it.todo("alertHistory vắng thì không dựng mục");
  it.todo("liệt kê tiêu đề, câu mô tả, ngày dd/mm theo thứ tự API (mới trước) và câu chung của API");
  it.todo("không có cảnh báo nào trong 90 ngày: 'Không có cảnh báo lệch nền nào trong 90 ngày qua.'");
});

describe("RecoveryDetails", () => {
  it.todo("năm nhóm đúng thứ tự: HRV, Nhịp tim nghỉ, SpO2, Nhịp thở ban ngày, Garmin không cung cấp");
  it.todo("nhóm toàn no_data gộp một dòng 'Không có dữ liệu'");
  it.todo("ba mã unsupported luôn hiện 'Thiết bị không hỗ trợ', không gộp, kể cả ngày không có dữ liệu");
  it.todo("HRV Status dịch 'Cân bằng'; giá trị lạ 'Chưa có bản dịch', không chữ thô tiếng Anh");
  it.todo("Khoảng nền HRV (Garmin) '48–63 ms' kèm 'Để đối chiếu với nền của Kinetiq'");
});

describe("RecoveryBody", () => {
  it.todo("API 401 hiện hết phiên, lỗi khác hiện 'Không tải được dữ liệu' kèm 'Thử lại', khung đầu vẫn có");
  it.todo("liên kết Liên quan mở /chi-so/stress giữ ?ngay= và ?khoang=");
  it.todo("kịch bản mock alert hiện thẻ cảnh báo HRV 53 → 51 → 49 ms · nền 58 ms");
});
