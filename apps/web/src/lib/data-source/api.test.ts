import { describe, it } from "vitest";

describe("createApiDataSource", () => {
  it.todo("getHealth gọi endpoint health qua client");
  it.todo("getToday gọi endpoint today, truyền date vào query khi có");
  it.todo("requestSync mặc định gửi { source: 'garmin' }");
  it.todo("lỗi ApiClientError từ client được ném nguyên trạng cho màn hình");
});

describe("getDataSource", () => {
  it.todo("chế độ mock trả nguồn mẫu theo kịch bản truyền vào");
  it.todo("chế độ api trả nguồn gọi API, bỏ qua kịch bản");
});
