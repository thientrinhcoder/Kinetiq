import { describe, it } from "vitest";

describe("parseCommonArgs", () => {
  it.todo("đọc --user, --from, --to; --source mặc định garmin; --compare mặc định false");
  it.todo("bỏ dấu -- đầu tiên mà pnpm chuyển vào argv");
  it.todo("thiếu --user, --from hoặc --to: lỗi kèm cách dùng");
  it.todo("--source chưa hỗ trợ: lỗi liệt kê nguồn hỗ trợ");
  it.todo("tham số lạ: lỗi (strict)");
});

describe("parseStrainInputArgs", () => {
  it.todo("đọc --user, --date; --source mặc định garmin");
  it.todo("bỏ dấu -- đầu tiên mà pnpm chuyển vào argv");
  it.todo("thiếu --user hoặc --date: lỗi kèm cách dùng");
  it.todo("--date sai dạng (12/11/2026) hoặc không có thật: lỗi tiếng Việt kèm cách dùng");
  it.todo("--from, --to hay tham số lạ: lỗi (strict)");
});

describe("parseBackfillArgs", () => {
  it.todo("đọc --user, --end-date; --source mặc định garmin; --end-date bỏ trống là undefined (hôm nay)");
  it.todo("lỗi: thiếu --user, --end-date sai hình thức hoặc tham số lạ thì lỗi kèm cách dùng");
});

describe("requireDatabaseUrl", () => {
  it.todo("thiếu hoặc rỗng KINETIQ_DATABASE_URL: lỗi tiếng Việt, không in chuỗi kết nối");
});

describe("lệnh sync:once và renormalize", () => {
  it.todo("sync:once in nguồn đang dùng, mã sync_runs, số dòng raw_payloads và bốn bảng; thất bại thì mã thoát 1");
  it.todo("renormalize --compare in băm trước và sau; khác nhau thì mã thoát 1, giống thì 0");
  it.todo("strain-input:show in khoảng ngày sinh lý, nguồn hr_samples hay activities, buổi chính/phụ, số buổi bị loại và tổng giây theo vùng; lỗi tham số thì mã thoát 1");
  it.todo("strain-input:show chỉ đọc, không ghi bảng nào");
  it.todo("không in key, token hay mật khẩu database");
});

describe("lệnh sync:verify-idempotent", () => {
  it.todo("chạy syncUser hai lần cùng cửa sổ, in bảng số dòng sáu bảng trước, sau lần 1, sau lần 2 và chênh lệch");
  it.todo("đạt: năm bảng dữ liệu không đổi giữa lần 1 và lần 2, sync_runs tăng đúng 1 mỗi lần, mã thoát 0");
  it.todo("raw_payloads trong cửa sổ: id và payload_hash không đổi, fetched_at mới hơn, updated_at giữ nguyên khi băm trùng");
  it.todo("lỗi: số dòng đổi hoặc raw_payloads bị thay id thì in KHÁC ở bảng đó, mã thoát 1");
  it.todo("lỗi: một trong hai lần đồng bộ failed thì in lời tiếng Việt, mã thoát 1");
});

describe("lệnh backfill:run", () => {
  it.todo("in nguồn, cửa sổ 28 ngày, từng khúc 'khúc 2026-10-18…2026-10-24: 7/28 ngày' và số dòng; xong mã thoát 0");
  it.todo("chạy lại khi đã done: in 'đã nạp đủ 28/28 ngày', không gọi nguồn");
  it.todo("bị ngắt (fail-after của máy chủ giả lập): in khúc lỗi, tiến độ đã lưu và lời tiếng Việt, mã thoát 1; chạy lại tiếp từ khúc đó");
  it.todo("không in key, token hay mật khẩu database");
});
