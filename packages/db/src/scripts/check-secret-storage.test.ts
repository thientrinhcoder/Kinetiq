import { describe, it } from "vitest";

describe("secrets:check", () => {
  it.todo("tạo hai người dùng tạm, lưu key giả cho người A, in ĐẠT cho mọi bước và thoát mã 0");
  it.todo("đếm 0 lần xuất hiện bản rõ (UTF-8, base64, hex) trong encrypted_key của dòng vừa lưu");
  it.todo("đếm 0 dòng chứa bản rõ ở mọi cột text, varchar, json, jsonb của schema public");
  it.todo("đọc lại qua readSourceKey ra đúng key giả");
  it.todo("giải mã với AAD đổi nguồn hoặc AAD của người B đều hỏng");
  it.todo("bản mã của A chép sang dòng của B thì readSourceKey của B hỏng");
  it.todo("lưu lại cùng nguồn giữ một dòng, iv đổi");
  it.todo("dọn: xoá hai người dùng tạm, không còn dòng source_connections nào của họ");
  it.todo("đối chứng độ nhạy: cùng phép tìm thấy 16 byte lấy từ bản mã và thấy user_id của A ở cột text");
  it.todo("không in khoá ứng dụng, không in bản rõ của key giả");
  it.todo("biên: --keep bỏ bước dọn, giữ hai người dùng tạm và in lệnh SQL xoá họ");
  it.todo("biên: KINETIQ_SECRETS_CHECK_FAKE_KEY đặt key giả để SQL của người kiểm tìm lại được, vẫn không in ra");
  it.todo("lỗi: thiếu KINETIQ_DATABASE_URL hoặc khoá sai độ dài thì in lời lỗi tiếng Việt và thoát mã 1");
  it.todo("lỗi: một bước TRƯỢT thì vẫn dọn dữ liệu tạm và thoát mã 1");
  it.todo("khoá AI: ai_keys của A không chứa bản rõ, chỉ hiện bốn ký tự cuối, AAD của hãng khác hoặc người khác giải mã hỏng");
  it.todo("khoá AI: vai trò admin thấy 0 dòng ai_keys của A; bản mã chép sang dòng của B thì B không đọc được");
});
