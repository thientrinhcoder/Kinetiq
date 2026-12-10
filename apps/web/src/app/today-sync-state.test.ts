import { describe, it } from "vitest";

describe("today-sync-state", () => {
  describe("ca thường", () => {
    it.todo("isRunActive: queued và running trả true; succeeded và failed trả false");
    it.todo("stateFromRun succeeded: idle với lastSucceededAt = finishedAt của lần chạy (Cập nhật lúc 14:04)");
    it.todo("stateFromRun queued hoặc running: running, giữ mốc cũ 14:02 của dữ liệu đang hiện");
    it.todo("stateFromRun failed: failed với errorMessage 'Garmin tạm thời từ chối yêu cầu, hệ thống sẽ thử lại sau.'");
    it.todo("stateFromStatus chưa có lần chạy (latestRun null): idle với lastSucceededAt của trạng thái");
    it.todo("stateFromStatus latestRun succeeded còn cooldownRemainingSec 135: vẫn idle, không đếm lùi sau khi vừa xong");
    it.todo("stateFromStatus latestRun queued hoặc running (kể cả lần chạy theo lịch): running");
    it.todo("stateFromSyncError 429 retryAfterSec 252: cooldown 252 giây, nút hiện 'Thử lại sau 04:12'");
    it.todo("hằng số: hỏi mỗi 2000 ms, hết giờ sau 90.000 ms, thôi hỏi sau 3 lần lỗi liên tiếp");
  });
  describe("ca biên", () => {
    it.todo("stateFromRun succeeded thiếu finishedAt: giữ mốc lastSucceededAt cũ");
    it.todo("stateFromRun failed cooldownRemainingSec 0: failed không có retryAfterSec, nút 'Thử lại' bấm được ngay");
    it.todo("stateFromRun failed cooldownRemainingSec 225: failed retryAfterSec 225, nút 'Thử lại sau 03:45'");
    it.todo("stateFromStatus latestRun failed: failed với errorMessage và retryAfterSec = cooldownRemainingSec của trạng thái");
    it.todo("stateFromStatus lastSucceededAt null: idle, dòng hiện 'Chưa đồng bộ lần nào'");
    it.todo("timedOutState giữ cooldownRemainingSec của lần hỏi cuối; không có lần hỏi nào thì không đếm lùi");
    it.todo("mọi hàm giữ nguyên lastSucceededAt được truyền vào khi lần chạy không thành công");
  });
  describe("ca lỗi", () => {
    it.todo("stateFromSyncError 429 thiếu retryAfterSec (thân và header đều không có): failed với lời 'Bạn thao tác quá nhanh…'");
    it.todo("stateFromSyncError lỗi mạng: failed với lời 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'");
    it.todo("stateFromSyncError ngoại tuyến: failed với lời 'Bạn đang ngoại tuyến. Kết nối mạng rồi thử lại.'");
    it.todo("stateFromSyncError 500 hoặc lệch hợp đồng: failed message null để nút dùng lời 'Máy chủ Kinetiq chưa phản hồi…'");
    it.todo("stateFromSyncError 401: failed với lời 'Phiên đăng nhập đã hết hạn…'");
    it.todo("stateFromSyncError 404 có thông điệp máy chủ: failed với đúng thông điệp đó");
    it.todo("stateFromSyncError lỗi không phải ApiClientError (TypeError): failed message null");
    it.todo("timedOutState: failed với lời 'Lần đồng bộ lâu hơn thường lệ…'");
  });
});
