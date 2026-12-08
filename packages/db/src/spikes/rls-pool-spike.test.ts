import { describe, it } from "vitest";

describe("spike RLS với pool pg (max 2) và Drizzle", () => {
  describe("bản nháp withUserContext dùng set_config(…, true)", () => {
    it.todo("210 tác vụ xen kẽ A, B và không ngữ cảnh chạy Promise.all: A chỉ thấy 3 dòng của A, B chỉ thấy 2 dòng của B, không ngữ cảnh thấy 0 dòng");
    it.todo("hai kết nối của pool phục vụ cả A lẫn B nối tiếp nhau (số lần đổi người dùng trên cùng kết nối > 0) mà vẫn 0 lần rò");
    it.todo("ca biên: thêm pg_sleep(0.01) trong transaction ép tác vụ sau chờ và dùng lại đúng kết nối vừa trả, vẫn 0 lần rò");
    it.todo("ca lỗi: transaction ném lỗi giữa chừng sau khi đặt ngữ cảnh A, kết nối kế tiếp (cùng pg_backend_pid) đọc app.user_id rỗng và 0 dòng");
    it.todo("ca thiếu ngữ cảnh: truy vấn ngoài transaction trên pool mới nhận 0 dòng, không ném lỗi");
    it.todo("ca lỗi: trong ngữ cảnh A, insert dòng có user_id của B bị chặn với mã 42501 (vi phạm chính sách RLS)");
  });

  describe("ca đối chứng dùng set_config(…, false)", () => {
    it.todo("cùng tải 210 tác vụ: tác vụ không ngữ cảnh nhận dòng của người dùng trước đó trên kết nối, số lần rò > 0");
    it.todo("transaction lỗi giữa chừng: rollback hoàn tác cả set_config cấp phiên, kết nối kế tiếp không còn ngữ cảnh");
  });

  describe("kết quả và dọn dẹp", () => {
    it.todo("in bảng kết quả từng ca: chế độ, số tác vụ, số kết nối, số lần đổi người dùng, số lần rò, mong đợi, đạt");
    it.todo("thoát mã 1 khi bản true rò bất kỳ dòng nào hoặc bản false không rò (spike mất độ nhạy)");
    it.todo("luôn xoá bảng spike_notes bằng kinetiq_owner khi xong, kể cả khi một ca ném lỗi");
    it.todo("lỗi: thiếu KINETIQ_DATABASE_OWNER_URL hoặc KINETIQ_DATABASE_URL thì dừng trước khi tạo bảng và chỉ tới .env.example");
  });
});
