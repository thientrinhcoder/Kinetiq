import { describe, it } from "vitest";

describe("loadEncryptionKeyForApi", () => {
  it.todo("KINETIQ_ENCRYPTION_KEY là base64 của 32 byte thì trả Buffer 32 byte");
  it.todo("lỗi: thiếu biến thì ném \"API không khởi động được: Thiếu KINETIQ_ENCRYPTION_KEY …\"");
  it.todo("lỗi: base64 của 16 byte thì lời lỗi nêu số byte, không nêu giá trị khoá");
  it.todo("lỗi: chuỗi không phải base64 thì lời lỗi tiếng Việt, không lặp lại chuỗi");
});

describe("SourcesModule khi dựng app", () => {
  it.todo("thiếu KINETIQ_ENCRYPTION_KEY thì createApiApp ném lỗi và `pnpm start` thoát mã khác 0 trước khi nghe cổng");
  it.todo("registry được tạo một lần cho cả tiến trình API, base URL theo GARMIN_PERSONAL_API_BASE_URL");
  it.todo("không có GARMIN_PERSONAL_API_BASE_URL thì adapter trỏ Garmin thật");
});
