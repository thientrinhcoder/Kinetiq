import { describe, it } from "vitest";

describe("createDatabase", () => {
  it.todo("trả db Drizzle và pool pg khi có chuỗi kết nối kinetiq_app hợp lệ");
  it.todo("lỗi: ném \"Thiếu chuỗi kết nối cơ sở dữ liệu\" khi chuỗi rỗng hoặc chỉ có khoảng trắng");
  it.todo("lỗi: truy vấn đầu tiên báo lỗi xác thực khi sai mật khẩu, không làm sập tiến trình lúc khởi tạo");
  it.todo("db có đủ năm bảng auth trong schema để adapter Better Auth tra cứu");
});
