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
  it.todo("đồng bộ cùng khoảng hai lần: số dòng bốn bảng không đổi");
  it.todo("trả counts gồm rawPayloads và số dòng từng bảng");
  it.todo("người B không đọc được dòng nào của người A sau khi A đồng bộ (RLS)");
  it.todo("không cần pg-boss: tham số hàng đợi để trống vẫn chạy đủ");
});

describe("syncUser: key hết hạn", () => {
  it.todo("kết nối needs_reauth thì dừng ngay, không gọi nguồn, sync_runs failed với lời nhập lại key");
  it.todo("nguồn trả KEY_EXPIRED thì chuyển kết nối sang needs_reauth đúng một lần và không thử lại");
});

