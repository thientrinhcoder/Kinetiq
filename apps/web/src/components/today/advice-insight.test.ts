import { describe, it } from "vitest";

describe("Nhận định AI trong thẻ khuyến nghị", () => {
  it.todo("aiStatus available ở khung hiện tại của hôm nay: chừa khối và gọi POST đúng một lần");
  it.todo("Khung cũ, ngày đã qua, chưa đồng ý, không khoá, khoá invalid, cài đặt null: không khối, không gọi");
  it.todo("Có insight sẵn: hiện ngay, không gọi");
  it.todo("Tự gọi hỏng: hiện lỗi, không đọc gì; mở lại trong phiên không tự gọi; Thử lại gọi một lần");
  it.todo("Tải lại trang khi đang viết: không ghi dấu hỏng, lần mở sau tự xin lại");
  it.todo("Phản hồi khác ngày hoặc khác khung: bị bỏ");
  it.todo("Quá 60 giây: coi như lỗi và huỷ lời gọi");
  it.todo("Có nhận định: headline đổi thành câu API trả, chỗ hai dòng giữ nguyên chiều cao");
  it.todo("Viết lại hỏng: giữ chữ cũ và nói lý do; hết lượt: Đã hết lượt nhận định hôm nay.");
  it.todo("Khoá riêng hỏng: hiện Mở cài đặt thay cho Thử lại");
  it.todo("Esc trong khối đang mở: thu gọn, tiêu điểm về nút");
  it.todo("Chưa từng đồng ý, không cảnh báo: có lời mời; bấm ẩn rồi tải lại: không hiện nữa");
  it.todo("Từng bật rồi tắt: không có lời mời");
  it.todo("Người A hết lượt, đăng xuất, người B đăng nhập cùng tab: B không thấy câu hết lượt và tự xin nhận định của mình");
  it.todo("Phiên đổi sang người khác khi màn đang mở: bỏ lời gọi đang chạy, không hiện kết quả của người trước, tải lại màn");
  it.todo("Cùng người tải lại trang sau khi tự gọi hỏng: vẫn không tự gọi lại");
  it.todo("Lưu khoá hoặc đổi đồng ý rồi bấm Quay lại: không hiện lý do cũ, màn tải bản mới từ máy chủ");
  it.todo("Tab nằm nền qua nửa đêm khi đang báo hết lượt: mở lại thì tải bản của ngày mới");
});
