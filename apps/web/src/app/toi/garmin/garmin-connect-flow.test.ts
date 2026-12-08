import { describe, it } from "vitest";

describe("hàm chọn màn của luồng kết nối", () => {
  it.todo("stepFromScreen: guide → màn hướng dẫn; checking → đang kiểm tra có waitingForServer true; result giữ state");
  it.todo("stepFromCheckResult: ok false INVALID_KEY ra màn lỗi INVALID_KEY dù connection còn active");
  it.todo("stepFromCheckResult: RATE_LIMITED mang retryAfterSec 120 sang màn kết quả; không có thì null");
  it.todo("formStateForReentry: lỗi INVALID_KEY → invalid-key; KEY_EXPIRED hoặc connection needs_reauth → needs-reauth; còn lại idle");
  it.todo("formStateForReentry ca lỗi trả đối tượng mới mỗi lần để biểu mẫu đưa con trỏ về ô key");
  it.todo("formStateForError: lỗi network khi navigator.onLine false → offline; network khi còn mạng, 500, 401 → server-error");
  it.todo("isPollingStep: true với backfilling và checking chờ máy chủ; false với checking do màn tự gửi, connected, lỗi");
  it.todo("retryMomentText: hiện '22:49, 08/12/2026' khi retryAfterSec 120 và màn hiện lúc 22:47; null khi không giới hạn");
});

describe("GarminConnectFlow (/toi/garmin)", () => {
  it.todo("gửi key gặp lỗi máy chủ: quay về màn dán key mà khung màn không giành focus khỏi ô key");
  it.todo("không tải được trạng thái (lỗi hoặc ngoại tuyến): màn có đúng một h1 \"Chưa tải được kết nối Garmin\"");
  describe("ca thường", () => {
    it.todo("mở màn: 'Đang tải kết nối Garmin…' role='status', rồi màn theo GET /api/sources/garmin");
    it.todo("not_connected: màn 1 'Tạo key Garmin'; 'Tôi đã có key' sang màn 2 'Dán key Garmin', con trỏ về đầu màn mới");
    it.todo("dán key hợp lệ, bấm 'Kiểm tra kết nối': màn 3 'Đang kiểm tra kết nối' rồi màn 4 'Đã kết nối Garmin' với 'Đang chuẩn bị nạp lịch sử 28 ngày'");
    it.todo("đang nạp lịch sử: hỏi lại GET mỗi 3 giây, thanh tiến độ tăng, tới 28/28 thì sang 'Lịch sử đã nạp xong'");
    it.todo("hỏi lại định kỳ không giành focus; đổi màn do người dùng bấm mới chuyển focus");
    it.todo("đã kết nối: khối 'Quản lý kết nối' có 'Kiểm tra lần cuối 21:14, 08/12/2026' và nút 'Kiểm tra kết nối'");
    it.todo("bấm 'Kiểm tra kết nối' khi active: qua màn 3 rồi về màn 4 đã kết nối");
    it.todo("'Ngắt kết nối Garmin' mở bước xác nhận, con trỏ tới 'Giữ kết nối'; bấm 'Giữ kết nối' đóng và con trỏ về nút ngắt");
    it.todo("xác nhận 'Ngắt kết nối': gọi DELETE, về màn 1 kèm thông báo 'Đã ngắt kết nối Garmin'");
    it.todo("'Về Hôm nay' về '/'; 'Để sau' ở màn 1 về '/toi'");
  });
  describe("ca biên", () => {
    it.todo("needs_reauth: màn 4 'Key Garmin đã hết hạn' kèm 'Đồng bộ thành công lần cuối 22:00, 07/12/2026'; 'Nhập key mới' sang màn 2 'Nhập key Garmin mới'");
    it.todo("needs_reauth không có nút 'Kiểm tra kết nối' trong khối quản lý, vẫn có 'Ngắt kết nối Garmin'");
    it.todo("unverified không mã lỗi khi mở: màn 3 và hỏi lại GET tới khi có kết quả");
    it.todo("rời màn khi đang nạp lịch sử: huỷ hẹn giờ, không gọi GET nữa");
    it.todo("key không vào state, URL, localStorage, sessionStorage; ô key mất khỏi DOM khi sang màn 3");
    it.todo("bấm 'Kiểm tra kết nối' khi navigator.onLine false: ở lại màn 2 với 'Bạn đang ngoại tuyến', key còn trong ô, không gọi PUT");
    it.todo("RATE_LIMITED kèm retryAfterSec: màn 4 'Garmin đang tạm giới hạn lượt kiểm tra' và dòng 'Garmin cho kiểm tra lại từ …'");
    it.todo("StrictMode gọi tải hai lần: lần bị huỷ không ghi đè màn");
  });
  describe("ca lỗi", () => {
    it.todo("key sai: màn 4 'Garmin không nhận key này' role='alert' kèm 'Cách khắc phục' ba bước và 'Mở Garmin Connect'");
    it.todo("key sai, bấm 'Nhập lại key': màn 2 có khối đỏ 'Garmin không nhận key này' và ô key trống");
    it.todo("Garmin bận (UPSTREAM_UNAVAILABLE): 'Kiểm tra lại' gọi POST check với key đang lưu");
    it.todo("PUT lỗi 500: về màn 2 'Máy chủ Kinetiq chưa phản hồi', ô key trống");
    it.todo("POST check lỗi mạng: quay lại màn trước kèm khối đỏ 'Chưa kiểm tra được kết nối'");
    it.todo("DELETE lỗi: giữ màn, khối đỏ 'Chưa ngắt được kết nối'");
    it.todo("GET lỗi khi mở: 'Chưa tải được kết nối Garmin' với nút 'Thử lại'; ngoại tuyến hiện khối ngoại tuyến");
    it.todo("401 ở bất kỳ lời gọi nào: đọc lại phiên để AuthGate chuyển về đăng nhập");
    it.todo("lỗi khi hỏi lại định kỳ: giữ màn, hỏi lại ở nhịp sau");
  });
});
