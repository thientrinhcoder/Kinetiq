import { describe, it } from "vitest";

describe("loadEncryptionKey", () => {
  it.todo("đọc KINETIQ_ENCRYPTION_KEY base64 của đúng 32 byte, trả Buffer dài 32 byte");
  it.todo("biên: bỏ khoảng trắng và xuống dòng ở hai đầu giá trị (dán từ `openssl rand -base64 32`)");
  it.todo("lỗi: thiếu biến hoặc chuỗi rỗng báo \"Thiếu KINETIQ_ENCRYPTION_KEY\" kèm lệnh tạo khoá");
  it.todo("lỗi: chuỗi có ký tự ngoài bảng base64 (ví dụ `khoá-bí-mật!`) báo không phải base64, lời lỗi không chứa giá trị");
  it.todo("lỗi: base64 của 16 byte báo cần 32 byte, đang có 16 byte, lời lỗi không chứa giá trị");
  it.todo("lỗi: base64 của 48 byte báo cần 32 byte, đang có 48 byte");
  it.todo("lỗi: base64 thiếu dấu = đệm (độ dài không chia hết cho 4) bị từ chối");
});

describe("encryptSecret", () => {
  it.todo("trả ciphertext = bản mã ‖ tag 16 byte, dài đúng số byte UTF-8 của bản rõ cộng 16, và iv 12 byte");
  it.todo("hai lần mã hoá cùng bản rõ, cùng AAD cho iv và ciphertext khác nhau (iv ngẫu nhiên mỗi lần)");
  it.todo("ciphertext không chứa chuỗi bản rõ, dạng UTF-8 lẫn base64 và hex của bản rõ");
  it.todo("biên: bản rõ có dấu tiếng Việt và emoji mã hoá rồi giải mã ra đúng chuỗi ban đầu");
  it.todo("lỗi: bản rõ rỗng bị từ chối");
  it.todo("lỗi: AAD rỗng bị từ chối");
  it.todo("lỗi: khoá không đủ 32 byte bị từ chối, lời lỗi không chứa khoá");
});

describe("decryptSecret", () => {
  it.todo("giải mã đúng với cùng khoá, cùng AAD `user_id:source`");
  it.todo("lỗi: AAD của người khác (`u-binh:garmin` thay cho `u-lan:garmin`) làm giải mã hỏng");
  it.todo("lỗi: AAD đổi nguồn làm giải mã hỏng");
  it.todo("lỗi: khoá khác (cùng độ dài 32 byte) làm giải mã hỏng");
  it.todo("lỗi: sửa một byte bản mã hoặc một byte tag làm giải mã hỏng");
  it.todo("lỗi: iv không đủ 12 byte hoặc ciphertext ngắn hơn 17 byte bị từ chối trước khi giải mã");
  it.todo("lời lỗi giải mã hỏng bằng tiếng Việt, không chứa khoá, bản rõ hay bản mã");
});

describe("sourceKeyAad", () => {
  it.todo("ghép `user_id:source`, ví dụ `u-lan:garmin`");
  it.todo("lỗi: userId rỗng bị từ chối");
});
