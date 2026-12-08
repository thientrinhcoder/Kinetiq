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
