import { describe, it } from "vitest";

describe("GarminFakeServer đổi key lấy token", () => {
  it.todo("POST token với ApiKey hợp lệ trả 200 và token dạng JWT có exp");
  it.todo("ApiKey không thuộc GARMIN_FAKE_VALID_KEYS trả 401");
  it.todo("thiếu header Authorization trả 401");
  it.todo("thiếu key hợp lệ lúc khởi tạo thì ném lỗi tiếng Việt");
});

describe("GarminFakeServer phát lại dữ liệu", () => {
  it.todo("GET endpoint dữ liệu với Bearer token hợp lệ trả JSON spike theo ngày");
  it.todo("token lạ hoặc đã hết hạn trả 401");
  it.todo("GET /biometric-service/heartRateZones/v2 trả heart-rate-zones/static.json của spike, không theo ngày");
  it.todo("endpoint chưa hỗ trợ trả 404");
  it.todo("phương thức khác GET và POST token trả 405");
});

describe("GarminFakeServer chế độ lỗi", () => {
  it.todo("expire-after-token: token đã cấp bị 401 và đổi token mới cũng bị 401");
  it.todo("rate-limit=N: N lời gọi kế tiếp trả 429 kèm Retry-After rồi chạy lại bình thường");
  it.todo("fail-after=N: sau N lời gọi máy chủ đóng kết nối, client nhận lỗi mạng");
  it.todo("server-error-after=N: sau N lời gọi trả 503");
  it.todo("chế độ theo key chỉ áp cho key đó, key khác vẫn chạy bình thường");
  it.todo("reset không kèm key xoá mọi chế độ; reset kèm key chỉ xoá chế độ của key đó");
  it.todo("GARMIN_FAKE_MODE áp chế độ chung lúc khởi động");
  it.todo("late-hr=D: dailyHeartRate?date=D trả payload khác bản spike, ngày khác giữ nguyên; tắt chế độ thì về bản spike");
  it.todo("drop-activity=D: tìm hoạt động không còn buổi của ngày D, kết hợp được với overlap-activity");
});

describe("GarminFakeServer quản trị và bảo mật", () => {
  it.todo("POST /__fake/mode với chế độ sai trả 400 kèm lời tiếng Việt");
  it.todo("POST /__fake/mode với thân không phải JSON trả 400");
  it.todo("trang quản trị từ chối địa chỉ không phải loopback với 403");
  it.todo("GET /__fake/requests liệt kê lời gọi với mã key 8 ký tự, không có key hay token");
  it.todo("log console và GET /__fake/mode không chứa key hay token");
  it.todo("close dừng máy chủ và đóng mọi kết nối đang mở");
});
