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
  it.todo("stats/stress/daily trong 7 ngày trả phần tử theo calendarDate; khoảng 8 ngày trả 400");
  it.todo("spo2acclimation/{ngày} trả spo2-daily của ngày đó, ngày không có tệp trả 204");
  it.todo("maxmet/daily lọc VO2 max theo generic.calendarDate trong khoảng");
  it.todo("fitnessage/v2/{ngày} trả tệp của ngày đó, ngày không có tệp trả 204");
  it.todo("weight/range trả dailyWeightSummaries tổng hợp, cùng khoảng gọi hai lần cho cùng thân");
  it.todo("menstrualcycle/summary trả chu kỳ chứa ngày đã hỏi, ngày sai dạng trả 400");
});

describe("GarminFakeServer tài khoản chỉ có Cirqa", () => {
  it.todo("key Cirqa: maxmet/daily trả mảng rỗng");
  it.todo("key Cirqa: tìm hoạt động không còn buổi có avgPower, chi tiết buổi đo công suất trả 404");
  it.todo("key Cirqa: weight/range trả dailyWeightSummaries rỗng, menstrualcycle/summary trả 204");
  it.todo("key Cirqa không nằm trong GARMIN_FAKE_VALID_KEYS thì khởi tạo ném lỗi tiếng Việt");
  it.todo("key thường cùng máy chủ vẫn nhận đủ VO2 max, cân nặng và chu kỳ");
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
  it.todo("dailySleepSummariesByDate?startDate=S&endDate=E trả các ngày trong khoảng, giữ nguyên dailyNapDTOS của spike");
  it.todo("detail-error=ID: /activity-service/activity/ID trả 500, chi tiết buổi khác và endpoint khác trả 200");
});

describe("GarminFakeServer quản trị và bảo mật", () => {
  it.todo("POST /__fake/mode với chế độ sai trả 400 kèm lời tiếng Việt");
  it.todo("POST /__fake/mode với thân không phải JSON trả 400");
  it.todo("trang quản trị từ chối địa chỉ không phải loopback với 403");
  it.todo("GET /__fake/requests liệt kê lời gọi với mã key 8 ký tự, không có key hay token");
  it.todo("log console và GET /__fake/mode không chứa key hay token");
  it.todo("close dừng máy chủ và đóng mọi kết nối đang mở");
});
