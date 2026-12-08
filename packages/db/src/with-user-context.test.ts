import { describe, it } from "vitest";

describe("withUserContext", () => {
  describe("đọc", () => {
    it.todo("A (member) đọc sleeps chỉ nhận dòng của A, 0 dòng của B");
    it.todo("truy vấn bằng db gốc, không qua withUserContext, nhận 0 dòng ở cả chín bảng cá nhân");
    it.todo("admin C đọc được dòng sleeps của cả A và B");
    it.todo("trả đúng giá trị callback trả về, ví dụ mảng dòng sleeps của A");
  });

  describe("ghi", () => {
    it.todo("A insert sleeps của chính mình kèm raw_payload_id của bản thô của A thành công dưới FORCE RLS");
    it.todo("lỗi: A insert sleeps mang user_id của B bị chặn với mã 42501");
    it.todo("A update hoặc delete dòng sleeps của B ảnh hưởng 0 dòng, dữ liệu của B giữ nguyên");
    it.todo("lỗi: A update dòng của chính mình sang user_id của B bị chặn với mã 42501");
    it.todo("lỗi: admin C insert dòng mang user_id của B bị chặn với mã 42501");
    it.todo("admin C update hoặc delete dòng của B ảnh hưởng 0 dòng");
    it.todo("A upsert sleeps cùng ngày (on conflict do update) ghi đè dòng của A, không tạo bản trùng");
  });

  describe("ngữ cảnh và transaction", () => {
    it.todo("hai GUC app.user_id và app.role đặt bằng một câu set_config(…, true) có tham số bind");
    it.todo("sau khi transaction commit, kết nối trả về pool không còn app.user_id và app.role");
    it.todo("lỗi trong callback: ném lại đúng lỗi đó, huỷ transaction, không lưu dòng đã ghi");
    it.todo("lỗi trong callback: kết nối kế tiếp trên cùng pid đọc 0 dòng, không rò ngữ cảnh");
    it.todo("hai lời gọi song song của A và B trên pool max 2 không thấy dòng của nhau");
    it.todo("userId có dấu nháy đơn, ví dụ \"u-lan'--\", đi qua tham số bind, không gây lỗi cú pháp SQL");
  });

  describe("kiểm tham số", () => {
    it.todo("lỗi: userId rỗng hoặc chỉ có khoảng trắng thì ném lỗi trước khi mở transaction");
    it.todo("lỗi: role ngoài admin, member, ví dụ \"system\", thì ném lỗi trước khi mở transaction");
    it.todo("lỗi: userId không phải chuỗi (giá trị từ JSON sai kiểu) thì ném lỗi");
  });
});
