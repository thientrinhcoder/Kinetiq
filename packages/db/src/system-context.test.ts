import { describe, it } from "vitest";

describe("listSyncTargets: ngữ cảnh hệ thống cho scheduler", () => {
  describe("kết quả", () => {
    it.todo("trả đủ người có kết nối status = 'active', mỗi phần tử gồm userId, source, morningTime");
    it.todo("morningTime lấy từ notification_prefs, ví dụ Trần Thị Lan đặt 05:45 thì trả \"05:45:00\"");
    it.todo("người chưa có dòng notification_prefs nhận morningTime mặc định \"06:30:00\"");
    it.todo("bỏ người bị khoá vĩnh viễn (banned = true, ban_expires null) dù kết nối vẫn active");
    it.todo("bỏ người đang bị khoá có hạn (banned = true, ban_expires sau now()) dù kết nối vẫn active");
    it.todo("giữ người đã hết hạn khoá (banned = true, ban_expires trước now()) dù Better Auth chưa gỡ cờ banned");
    it.todo("biên: ban_expires đúng bằng now() coi như đã hết hạn, người đó có trong danh sách");
    it.todo("giữ người có banned = false dù ban_expires còn giá trị cũ");
    it.todo("bỏ kết nối status = 'unverified' hoặc 'invalid'");
    it.todo("bỏ người có kết nối status = 'needs_reauth' (key hết hạn), có lại sau khi dán key mới và kiểm tra đạt");
    it.todo("thứ tự ổn định theo userId rồi source");
    it.todo("database chưa có người dùng nào thì trả mảng rỗng");
  });

  describe("ngữ cảnh và quyền", () => {
    it.todo("gọi bằng db gốc của kinetiq_app, không có app.user_id, vẫn thấy đủ người dùng");
    it.todo("gọi bên trong withUserContext của A vẫn thấy cả người dùng B, không bị RLS lọc");
    it.todo("kết quả không mang encrypted_key, key_iv hay cột dữ liệu cá nhân nào khác");
    it.todo("lỗi: kinetiq_app chạy set role kinetiq_scheduler bị từ chối (42501)");
    it.todo("lỗi: kinetiq_scheduler đọc sleeps bị từ chối quyền (42501)");
    it.todo("lỗi: kinetiq_scheduler đọc cột encrypted_key hoặc key_iv của source_connections bị từ chối quyền (42501)");
    it.todo("lỗi: role không có EXECUTE (ví dụ PUBLIC) gọi list_sync_targets() bị từ chối");
    it.todo("hàm tạo bảng giả public trong pg_temp không đổi được kết quả nhờ search_path = public, pg_temp");
  });

  describe("lỗi kết nối", () => {
    it.todo("lỗi: database chưa chạy migration 0004 thì ném lỗi gốc của Postgres (42883), không nuốt lỗi");
  });
});
