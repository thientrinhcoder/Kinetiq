import { describe, it } from "vitest";

describe("lệnh scores:recompute-all", () => {
  it.todo("không tham số: xếp job cho mọi người có ngày dữ liệu mà chưa có điểm ở phiên bản hiện hành, in số lô mỗi người");
  it.todo("--user giới hạn một người; --force xếp cả người đã có điểm");
  it.todo("biên: chạy lần hai cùng ngày in 'đã được xếp trước đó' và không sinh job thứ hai");
  it.todo("lỗi: thiếu KINETIQ_DATABASE_URL hoặc --user rỗng thì thoát mã 1 với thông báo tiếng Việt");
  it.todo("lỗi: có người không xếp được thì thoát mã 1 sau khi đã xử lý người còn lại");
});
