import { describe, it } from "vitest";

describe("canonicalJson, canonicalHash", () => {
  it.todo("khoá object sắp theo thứ tự ở mọi tầng: {b:1,a:{d:2,c:3}} và {a:{c:3,d:2},b:1} cho cùng chuỗi");
  it.todo("thứ tự phần tử mảng được giữ nguyên");
  it.todo("Date ghi dạng ISO 8601 UTC");
  it.todo("khoá có giá trị undefined bị bỏ; phần tử undefined trong mảng thành null");
  it.todo("NaN, Infinity, bigint, hàm: ném TypeError");
  it.todo("canonicalHash trả SHA-256 hex 64 ký tự, cùng đầu vào cùng kết quả");
});
