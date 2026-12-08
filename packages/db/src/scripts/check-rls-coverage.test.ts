import { describe, it } from "vitest";

describe("rls:check: kiểm RLS phủ mọi bảng có user_id", () => {
  describe("findRlsGaps", () => {
    it.todo("không báo gì khi bảng có relrowsecurity, relforcerowsecurity và đủ policy SELECT, INSERT, UPDATE, DELETE");
    it.todo("policy FOR ALL được tính là phủ cả bốn lệnh");
    it.todo("báo thiếu ENABLE ROW LEVEL SECURITY khi relrowsecurity = false");
    it.todo("báo thiếu FORCE ROW LEVEL SECURITY khi relforcerowsecurity = false");
    it.todo("báo đúng tên lệnh còn thiếu policy, ví dụ sleeps thiếu DELETE");
    it.todo("chấp nhận policy SELECT bổ sung chỉ dành cho kinetiq_scheduler bên cạnh bốn policy chung");
    it.todo("lỗi: thiếu policy SELECT chung thì vẫn báo thiếu SELECT dù có policy SELECT riêng cho kinetiq_scheduler");
    it.todo("lỗi: policy chỉ áp cho role khác ngoài PUBLIC và kinetiq_scheduler (ví dụ kinetiq_app) thì báo không hợp lệ");
    it.todo("lỗi: policy dành cho kinetiq_scheduler mà không phải SELECT (ví dụ DELETE) thì báo không hợp lệ");
    it.todo("bỏ qua bảng auth có user_id (session, account, passkey) theo danh sách loại trừ");
    it.todo("báo lỗi khi không thấy bảng cá nhân nào (nối nhầm database hoặc chưa migrate)");
  });

  describe("runRlsCheck", () => {
    it.todo("database đã migrate đủ: in chín bảng đạt và thoát mã 0");
    it.todo("lỗi: sau ALTER TABLE sleeps DISABLE ROW LEVEL SECURITY thì in tên bảng, lý do và thoát mã khác 0");
    it.todo("lỗi: bảng mới có user_id nhưng chưa có policy thì thoát mã khác 0");
    it.todo("lỗi: thiếu KINETIQ_DATABASE_URL thì dừng và chỉ tới .env.example");
  });
});
