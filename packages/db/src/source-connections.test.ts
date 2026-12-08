import { describe, it } from "vitest";

describe("readSourceConnectionState", () => {
  it.todo("trả status, lastCheckedAt, lastErrorCode, keyIv của kết nối garmin của chính người gọi");
  it.todo("lastSyncedAt là finished_at lớn nhất của sync_runs succeeded cùng nguồn, bỏ qua lần failed");
  it.todo("biên: chưa có dòng source_connections thì trả null");
  it.todo("biên: có kết nối nhưng chưa đồng bộ thành công lần nào thì lastSyncedAt null");
  it.todo("biên: Admin gọi với userId của chính mình không nhận dòng của thành viên dù RLS cho Admin đọc mọi dòng");
  it.todo("biên: trong ngữ cảnh của A, ref.userId của B trả null (RLS)");
  it.todo("không trả encrypted_key và không giải mã key");
  it.todo("lỗi: dòng có status ngoài danh sách (ghi tay) thì ném lời tiếng Việt nêu giá trị status");
});

describe("recordSourceCheck", () => {
  it.todo("ghi status active, last_error_code null, last_checked_at đúng giờ kiểm khi kiểm tra đạt");
  it.todo("ghi status invalid và last_error_code INVALID_KEY khi Garmin từ chối key vừa dán");
  it.todo("ghi status needs_reauth và last_error_code KEY_EXPIRED khi key từng active bị từ chối lúc kiểm tra");
  it.todo("RATE_LIMITED hay UPSTREAM_UNAVAILABLE: giữ status truyền vào (không đổi), chỉ ghi mã lỗi và giờ kiểm");
  it.todo("biên: key đã được dán lại (key_iv khác) trong lúc kiểm thì không ghi gì, trả false");
  it.todo("biên: kết nối đã bị xoá trong lúc kiểm thì trả false, không tạo dòng mới");
  it.todo("lỗi: errorCode ngoài danh sách bị CHECK của Postgres từ chối");
  it.todo("lỗi: ghi cho người khác (userId khác ngữ cảnh) không đổi dòng nào nhờ RLS");
});

describe("markSourceNeedsReauth", () => {
  it.todo("kết nối active chuyển sang needs_reauth, last_error_code KEY_EXPIRED, last_checked_at là now(), trả true");
  it.todo("gọi lần hai trên cùng kết nối không đổi gì, trả false (đúng một lần chuyển trạng thái)");
  it.todo("biên: kết nối unverified hoặc invalid không bị đổi, trả false");
  it.todo("biên: chưa có kết nối thì trả false, không ném lỗi");
  it.todo("sau khi chuyển, list_sync_targets() không còn trả người đó");
  it.todo("dán key mới bằng saveSourceKey đưa kết nối về unverified, last_error_code null");
  it.todo("lỗi: gọi trong ngữ cảnh của A với userId của B không đổi dòng của B (RLS), trả false");
});

describe("deleteSourceConnection", () => {
  it.todo("xoá dòng kết nối garmin của chính người gọi kể cả encrypted_key, trả true");
  it.todo("biên: chưa có kết nối thì trả false");
  it.todo("biên: không xoá sync_runs, raw_payloads hay dữ liệu đã chuẩn hoá của người đó");
  it.todo("lỗi: trong ngữ cảnh của A với userId của B không xoá được dòng của B, trả false");
});
