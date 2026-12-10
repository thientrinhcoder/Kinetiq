import { describe, it } from "vitest";

describe("saveSourceKey", () => {
  it.todo("lưu key lần đầu: tạo một dòng source_connections status 'unverified', last_checked_at null");
  it.todo("encrypted_key và mọi cột text của dòng không chứa bản rõ của key");
  it.todo("lưu lại cùng (user_id, source): ghi đè dòng cũ, iv mới, status về 'unverified', last_checked_at về null");
  it.todo("lưu key mới cho kết nối needs_reauth: status về 'unverified', last_error_code KEY_EXPIRED về null");
  it.todo("biên: key có khoảng trắng hai đầu được cắt trước khi mã hoá");
  it.todo("lỗi: key rỗng hoặc chỉ có khoảng trắng bị từ chối, không ghi dòng nào");
  it.todo("lỗi: ghi key cho người khác (userId khác ngữ cảnh withUserContext) bị RLS chặn với mã 42501");
});

describe("readSourceKey", () => {
  it.todo("đọc lại đúng key đã lưu kèm status hiện tại");
  it.todo("biên: chưa lưu key cho nguồn thì trả null");
  it.todo("biên: trong ngữ cảnh người B không thấy dòng của A, trả null");
  it.todo("lỗi: dòng của B mang bản mã chép từ dòng của A thì giải mã hỏng (AAD gắn user_id)");
  it.todo("lỗi: khoá ứng dụng khác khoá đã dùng khi lưu thì giải mã hỏng, lời lỗi không chứa key");
});
