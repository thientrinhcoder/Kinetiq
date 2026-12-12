import { describe, it } from "vitest";

describe("syncUser: sync_runs", () => {
  it.todo("không có runId: tạo dòng sync_runs mới status running, trigger theo đầu vào, started_at có giá trị");
  it.todo("có runId queued của chính người đó: chuyển sang running, started_at là lúc bắt đầu");
  it.todo("runId đang failed hoặc running (job được thử lại): chạy lại, xoá error_message và finished_at cũ");
  it.todo("runId đã succeeded, không tồn tại hoặc của người khác: ném lỗi, không kéo dữ liệu");
  it.todo("thành công: status succeeded, finished_at >= started_at, error_message null, cùng transaction với dữ liệu");
  it.todo("thất bại: status failed, finished_at có giá trị, error_message là lời tiếng Việt");
  it.todo("đầu vào sai (from sau to, ngày không có thật, quá 30 ngày): ném RangeError, không tạo sync_runs");
});

describe("syncUser: key và nguồn", () => {
  it.todo("đọc key bằng readSourceKey trong withUserContext của chính người đang đồng bộ");
  it.todo("chưa có source_connections: failed với 'Chưa kết nối Garmin…', không gọi nguồn");
  it.todo("key status invalid: failed với lời dán lại key, không gọi nguồn");
  it.todo("key status active thì gọi nguồn với previouslyActive true; unverified thì false");
  it.todo("429 từ nguồn: failed, errorCode RATE_LIMITED, retryAfterSec theo Retry-After, error_message lời của SourceError");
  it.todo("429 với onRateLimited trả queued: dòng sync_runs đi running → queued (không qua failed), finished_at rỗng, retryQueued true");
  it.todo("429 với onRateLimited trả failed: dòng failed với lời do onRateLimited trả, không có retryQueued");
  it.todo("onRateLimited chỉ được gọi với lỗi RATE_LIMITED, nhận runId và retryAfterSec của nguồn");
  it.todo("key hết hạn (KEY_EXPIRED): failed, trả errorCode để code gọi đánh dấu cần dán lại key");
  it.todo("lỗi không phải SourceError: error_message là lời chung, không lộ chi tiết kỹ thuật; lỗi gốc trả trong cause");
  it.todo("không ghi key, token vào sync_runs.error_message hay kết quả trả về");
  it.todo("lỗi giữa chừng khi ghi bảng: không còn dòng raw_payloads hay dòng chuẩn hoá nào của lần đó (transaction huỷ)");
});

describe("syncUser: raw_payloads", () => {
  it.todo("mỗi payload của fetchWindow thành một dòng theo (user_id, source, endpoint, window_start)");
  it.todo("payload_hash là SHA-256 hex 64 ký tự của JSON chuẩn hoá thứ tự khoá");
  it.todo("hai payload cùng nội dung nhưng khác thứ tự khoá có cùng payload_hash");
  it.todo("đồng bộ lại cùng khoảng, băm trùng: chỉ cập nhật fetched_at; id, payload, payload_hash, updated_at giữ nguyên; không thêm dòng");
  it.todo("đồng bộ lại cùng khoảng, băm khác (dữ liệu về muộn): thay payload, payload_hash, updated_at; không thêm dòng");
  it.todo("trigger backfill (khúc nạp lịch sử) được CHECK của sync_runs chấp nhận");
  it.todo("cửa sổ 10/11–12/11/2026 với máy chủ giả lập: 11 dòng (daily-summaries 1, sleep/hrv/heart-rate mỗi loại 3, activities 1)");
  it.todo("ngày nguồn không có dữ liệu (204) không sinh dòng");
});

describe("syncUser: chuẩn hoá", () => {
  it.todo("chuẩn hoá từ các dòng raw_payloads đọc lại từ database, không từ đối tượng trong bộ nhớ");
  it.todo("upsert daily_metrics, sleeps, hr_samples, activities theo khoá chống trùng, mỗi dòng có raw_payload_id");
  it.todo("đồng bộ cùng khoảng hai lần: số dòng chín bảng chuẩn hoá không đổi");
  it.todo("trả counts gồm rawPayloads, rawPayloadsChanged và số dòng từng bảng");
  it.todo("người B không đọc được dòng nào của người A sau khi A đồng bộ (RLS)");
  it.todo("không cần pg-boss: tham số hàng đợi để trống vẫn chạy đủ");
});

describe("syncUser: dữ liệu về muộn", () => {
  it.todo("đồng bộ lần đầu cửa sổ 10–12/11: changedDays gồm mọi ngày có dữ liệu, kể cả 09/11 (mẫu trước giờ dậy 10/11), một job recompute-scores");
  it.todo("đồng bộ lại cùng cửa sổ, nguồn không đổi: rawPayloadsChanged 0, changedDays rỗng, recomputeJobId null, không job mới");
  it.todo("nhịp tim buổi chiều 10/11 đổi: changedDays đúng [2026-11-10], đúng một job với dates ['2026-11-10']");
  it.todo("buổi tập 10/11 bị xoá trên Garmin: dòng activities bị xoá, changedDays có 10/11");
  it.todo("cửa sổ trượt 11–13/11 sau 10–12/11, ngày chung không đổi: changedDays chỉ có ngày mới (13/11 và ngày sinh lý 12/11 nếu mẫu sáng 13/11 trước giờ dậy)");
  it.todo("payload đổi băm nhưng không đổi cột chuẩn hoá nào: changedDays rỗng, không job");
  it.todo("job recompute-scores có id = jobIdFromKey('recompute-scores', '<user>:<run>') và dates tăng dần không trùng");
  it.todo("job được ghi trong cùng transaction với dữ liệu: xếp job lỗi thì sync_runs failed, raw_payloads và bảng chuẩn hoá không đổi, lần sau phát hiện lại ngày đổi");
  it.todo("không truyền hàng đợi (lệnh dev): vẫn trả changedDays, recomputeJobId null");
  it.todo("mọi trigger (schedule, morning, manual, backfill) đều xếp job khi có ngày đổi");
  it.todo("upsertRawPayloads trả written và changed: dòng mới và dòng băm khác được đếm, dòng băm trùng không");
});

describe("syncUser: key hết hạn", () => {
  it.todo("kết nối needs_reauth thì dừng ngay, không gọi nguồn, sync_runs failed với lời nhập lại key");
  it.todo("nguồn trả KEY_EXPIRED thì chuyển kết nối sang needs_reauth đúng một lần và không thử lại");
});


describe("syncUser: hồ sơ nhịp tim từ heart-rate-zones", () => {
  it.todo("đồng bộ qua máy chủ giả lập ghi một dòng raw_payloads heart-rate-zones và một dòng source_hr_profiles");
  it.todo("đồng bộ lại cùng ngày không thêm dòng raw_payloads heart-rate-zones hay source_hr_profiles");
  it.todo("hồ sơ nhịp tim ghi trong cùng transaction với bản thô; transaction huỷ thì không có cả hai");
  it.todo("đổi hồ sơ nhịp tim không xếp recompute-scores cho ngày nào (changedDays chỉ theo các bảng chuẩn hoá)");
  it.todo("biên: nguồn không trả heart-rate-zones thì đồng bộ vẫn succeeded, dòng source_hr_profiles cũ giữ nguyên");
});

describe("syncUser: chỉ số mở rộng", () => {
  it.todo("đọc mã buổi đã có chi tiết rồi truyền knownActivityDetailIds cho fetchWindow");
  it.todo("lần đồng bộ thứ hai cùng khoảng không gọi lại chi tiết của buổi đã có");
  it.todo("ngày đổi ở day_series, activity_details, fitness_metrics, body_measurements, cycle_days xếp recompute-scores trong cùng giao dịch");
  it.todo("204 của menstrual-summary không làm lần đồng bộ thất bại và không sinh dòng cycle_days");
});

describe("syncUser: chi tiết buổi tập", () => {
  it.todo("buổi tập bắt đầu trong 3 ngày gần nhất (giờ Việt Nam, gồm hôm nay) được kéo lại chi tiết dù đã có bản thô");
  it.todo("buổi sửa trên Garmin (cắt bớt thời lượng, RPE mới) trong 3 ngày: activity_details khớp lại activities sau lần đồng bộ kế tiếp");
  it.todo("buổi cũ hơn 3 ngày đã có bản thô chi tiết thì không gọi lại (lấp lịch sử không tốn thêm lời gọi)");
  it.todo("chi tiết một buổi lỗi 500: lần đồng bộ vẫn succeeded, counts.activityDetailsSkipped = 1, activity_details của buổi đó detail_fetched false");
  it.todo("buổi bị bỏ được ghi console.warn kèm runId, mã buổi và mã lỗi; không in payload, key hay token");
  it.todo("buổi đã có bản thô mà lần kéo lại lỗi thì giữ bản thô cũ, activity_details không mất dữ liệu chi tiết");
  it.todo("lần đồng bộ sau khi Garmin hết lỗi kéo được chi tiết của buổi đã bị bỏ");
});
