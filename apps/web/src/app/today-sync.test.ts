import { describe, it } from "vitest";

describe("TodaySync", () => {
  describe("ca thường", () => {
    it.todo("dựng lần đầu hiện mốc dự phòng (TodayResponse.updatedAt) rồi thay bằng lastSucceededAt của GET /api/sync/status");
    it.todo("bấm 'Đồng bộ ngay' chuyển ngay sang 'Đang đồng bộ…' trước khi POST /api/sync trả");
    it.todo("POST trả queued: hỏi GET /api/sync/:runId mỗi 2 giây, không chồng yêu cầu (hẹn giờ nối tiếp sau khi lần trước trả)");
    it.todo("lần chạy succeeded: thôi hỏi, nút về 'Đồng bộ ngay', dòng 'Cập nhật lúc <giờ finishedAt>', gọi router.refresh() một lần");
    it.todo("vùng sống đọc 'Đồng bộ xong. Cập nhật lúc HH:MM.' khi xong");
    it.todo("bấm lại trong 5 phút: POST trả 429, nút 'Thử lại sau 04:12' đếm lùi theo retryAfterSec của thân lỗi");
    it.todo("hết thời gian chờ: onCooldownEnd đưa trạng thái về idle, nút 'Đồng bộ ngay' bấm được");
    it.todo("mở màn khi có lần chạy theo lịch đang dở: hiện 'Đang đồng bộ…' và tự hỏi tới khi xong");
  });
  describe("ca biên", () => {
    it.todo("rời màn (unmount) khi đang hỏi: huỷ hẹn giờ, không còn yêu cầu GET /api/sync/:runId nào sau đó");
    it.todo("tab ẩn (visibilitychange hidden): ngừng hỏi; hiện lại: hỏi tiếp sau 2 giây với cùng runId");
    it.todo("quay lại sau khi đã quá 90 giây kể từ lúc bấm: hỏi một lần, vẫn chưa xong thì báo lỗi hết giờ");
    it.todo("trạng thái mở màn về sau khi người dùng đã bấm: không ghi đè kết quả lần bấm, không theo dõi lần chạy cũ");
    it.todo("POST trả lần chạy đã xong ngay (succeeded): không hỏi lại, làm mới màn luôn");
    it.todo("lỗi hỏi tạm thời (1–2 lần liên tiếp): giữ 'Đang đồng bộ…' và hỏi tiếp ở nhịp sau");
    it.todo("thời gian chờ của lỗi (failed có retryAfterSec) hết: vẫn giữ khối lỗi và nút 'Thử lại'");
    it.todo("StrictMode chạy effect hai lần: chỉ một chuỗi hỏi lại hoạt động, không gọi router.refresh hai lần");
  });
  describe("ca lỗi", () => {
    it.todo("lần chạy failed: khối lỗi 'Chưa đồng bộ được' với errorMessage, nút 'Thử lại', nếu còn chờ thì 'Thử lại sau mm:ss'");
    it.todo("quá 90 giây vẫn queued/running: thôi hỏi, khối lỗi 'Lần đồng bộ lâu hơn thường lệ…'");
    it.todo("3 lần hỏi lỗi liên tiếp (mạng, 5xx): thôi hỏi, hiện khối lỗi");
    it.todo("hỏi trả 404 (không còn lần chạy): thôi hỏi ngay, hiện khối lỗi với thông điệp máy chủ");
    it.todo("401 khi đọc trạng thái, bấm hoặc hỏi: gọi refresh() của phiên để về màn đăng nhập");
    it.todo("GET /api/sync/status lỗi lúc mở màn: giữ mốc dự phòng, không hiện khối lỗi, nút vẫn bấm được");
    it.todo("POST lỗi mạng: failed với lời kiểm tra mạng; 500: failed với lời mặc định 'Máy chủ Kinetiq chưa phản hồi…'");
  });
});
