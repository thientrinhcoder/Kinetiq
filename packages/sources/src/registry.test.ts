import { describe, it } from "vitest";

describe("HealthSourceRegistry", () => {
  it.todo("get trả đúng adapter đã đăng ký theo mã nguồn");
  it.todo("đăng ký nguồn thứ hai không làm thay đổi adapter của nguồn garmin");
  it.todo("code gọi chỉ dùng get(source) chạy được với nguồn mới đăng ký mà không sửa code");
  it.todo("register trùng nguồn mà không có replace thì ném lỗi tiếng Việt");
  it.todo("register với replace: true thay adapter dự phòng cho cùng nguồn, get trả adapter mới");
  it.todo("get nguồn chưa đăng ký ném UnknownSourceError có lời tiếng Việt và mã nguồn");
  it.todo("has và list phản ánh đúng các nguồn đã đăng ký theo thứ tự đăng ký");
  it.todo("createDefaultRegistry đăng ký sẵn garmin với base URL đọc từ env truyền vào");
  it.todo("createDefaultRegistry không đọc process.env khi đã truyền env");
});
