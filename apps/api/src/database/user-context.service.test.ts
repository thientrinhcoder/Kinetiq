import { describe, it } from "vitest";

describe("UserContextService.run", () => {
  it.todo("phiên của Trần Thị Lan (member) đọc sleeps nhận đúng các đêm của Lan, không có dòng nào của Nguyễn Minh Anh");
  it.todo("phiên admin Lê Văn Hoà đọc sleeps thấy dòng của mọi người (chính sách SELECT cho admin)");
  it.todo("callback nhận transaction đã đặt app.user_id = session.user.id và app.role = session.user.role");
  it.todo("giá trị callback trả về được trả nguyên cho nơi gọi");
  it.todo("biên: hai yêu cầu của Lan và Minh Anh chạy song song trên cùng pool không thấy dữ liệu của nhau");
  it.todo("biên: sau khi callback xong, kết nối trả về pool không còn app.user_id (truy vấn kế tiếp không ngữ cảnh nhận 0 dòng)");
  it.todo("lỗi: callback ném lỗi thì transaction rollback và lỗi được ném lại nguyên vẹn");
  it.todo("lỗi: phiên member ghi dòng sleeps có user_id của người khác thì bị chặn 42501");
  it.todo("lỗi: role trong phiên ngoài admin/member (null, \"admin,member\", \"owner\") thì ném lỗi, không chạy callback (500 INTERNAL)");
});

describe("DatabaseModule", () => {
  it.todo("module toàn cục: controller ở mọi module tiêm được UserContextService mà không cần import thêm");
});
