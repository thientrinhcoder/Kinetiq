import { describe, it } from "vitest";

describe("sync: POST /api/sync", () => {
  it.todo("lần đầu (đã kết nối Garmin active): 202 với thân khớp SyncRunSchema, status queued, cooldownRemainingSec 300, nextAllowedAt = requestedAt + 5 phút");
  it.todo("tạo đúng một dòng sync_runs trigger manual, status queued của chính người gọi và gửi một job sync-user priority 10 có runId của dòng đó");
  it.todo("kết nối unverified vẫn được đồng bộ (lần chạy sẽ kiểm key)");
  it.todo("lỗi: bấm lần hai sau 1 phút 48 giây nhận 429 SyncCooldownError, retryAfterSec 252, message 'Bạn vừa đồng bộ. Thử lại sau 04:12.', header Retry-After: 252");
  it.todo("lỗi: lần 429 không tạo dòng sync_runs và không gửi job");
  it.todo("biên: requested_at lần trước cách đúng 300 giây thì được bấm lại (202)");
  it.todo("biên: requested_at lần trước cách 299,2 giây thì 429 với retryAfterSec 1 (làm tròn lên, tối thiểu 1)");
  it.todo("biên: lần đồng bộ theo lịch (trigger schedule) hay trước tin sáng (morning) vừa chạy không tính vào giãn cách");
  it.todo("biên: lần thủ công trước đã failed vẫn tính giãn cách 5 phút");
  it.todo("biên: hai POST đồng thời của cùng người chỉ một nhận 202, cái còn lại 429; sync_runs chỉ thêm một dòng");
  it.todo("biên: hai người khác nhau bấm cùng lúc đều nhận 202 (khoá tư vấn theo người, không chặn nhau)");
  it.todo("biên: Admin bấm khi Admin khác vừa bấm vẫn 202; giãn cách chỉ tính trên dòng của chính người gọi");
  it.todo("biên: chấp nhận body có thêm trường lạ và bỏ qua trường đó");
  it.todo("lỗi: chưa có source_connections thì 409 SOURCE_NOT_CONNECTED 'Bạn chưa kết nối Garmin…', details path source, không tạo dòng");
  it.todo("lỗi: source_connections status invalid thì 409 SOURCE_NOT_CONNECTED 'Key Garmin không còn dùng được…', không tạo dòng");
  it.todo("GET /api/sync/status: lần chạy queued do worker hẹn thử lại sau 429 trả retryNotice là lời hẹn, errorMessage null");
  it.todo("lỗi: gửi job pg-boss lỗi thì 500 INTERNAL, dòng sync_runs vừa tạo bị xoá nên bấm lại được ngay");
  it.todo("lỗi: body { source: 123 } trả 400 VALIDATION_FAILED, details có path \"source\"");
  it.todo("lỗi: body rỗng hoặc thiếu source trả 400 VALIDATION_FAILED");
  it.todo("lỗi: JSON hỏng cú pháp trả 400 VALIDATION_FAILED thay vì trang HTML");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
  it.todo("lỗi: người dùng đang mustChangePassword thì 403 PASSWORD_CHANGE_REQUIRED");
});

describe("sync: GET /api/sync/status", () => {
  it.todo("latestRun bỏ qua các khúc nạp lịch sử (trigger backfill): ngay sau khi kết nối, 4 dòng backfill không làm nút hiện Đang đồng bộ");
  it.todo("chưa có lần chạy nào: latestRun null, lastSucceededAt null, cooldownRemainingSec 0, nextAllowedAt null");
  it.todo("vừa bấm: latestRun queued, cooldownRemainingSec ≈ 300, nextAllowedAt = requestedAt + 5 phút");
  it.todo("latestRun là lần mới nhất theo requested_at của mọi trigger (schedule, manual, morning)");
  it.todo("lastSucceededAt là finished_at lớn nhất của các lần succeeded, không phải của lần mới nhất");
  it.todo("biên: lần mới nhất failed thì latestRun có errorMessage, lastSucceededAt vẫn là lần thành công trước đó");
  it.todo("biên: chỉ có lần theo lịch thì cooldownRemainingSec 0, nextAllowedAt null");
  it.todo("biên: Admin chỉ thấy trạng thái của chính mình dù RLS cho Admin đọc mọi dòng");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
});

describe("sync: GET /api/sync/:runId", () => {
  it.todo("run của chính mình: 200 SyncRun với status hiện tại (queued → running → succeeded)");
  it.todo("run failed: errorMessage là error_message của dòng");
  it.todo("lỗi: run của người khác (kể cả khi người gọi là Admin) thì 404 NOT_FOUND 'Không tìm thấy lần đồng bộ này.'");
  it.todo("lỗi: runId không tồn tại thì 404 NOT_FOUND");
  it.todo("lỗi: runId không phải UUID (ví dụ 'abc') thì 404, không phải 500");
  it.todo("biên: GET /api/sync/status không bị bắt nhầm bởi route :runId");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
});
