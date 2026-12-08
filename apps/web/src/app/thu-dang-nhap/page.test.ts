import { describe, it } from "vitest";

describe("/thu-dang-nhap", () => {
  it.todo("trả 200, có đúng một h1 'Màn đăng nhập và tài khoản' và robots noindex");
  it.todo("không nằm trong thanh điều hướng đáy");
  it.todo("mục Đăng nhập hiện đủ: mặc định, đang gửi, sai thông tin, còn 1 lần thử, bị khoá, chờ passkey, huỷ passkey, không hỗ trợ passkey, mất mạng, phiên hết");
  it.todo("mục Buộc đổi mật khẩu hiện: trống, đạt 2/3, đang lưu, yếu, không khớp, mất mạng");
  it.todo("mục Đổi mật khẩu hiện: mặc định, đang đổi, sai mật khẩu hiện tại, yếu, không khớp, thành công, mất mạng");
  it.todo("mục Passkey hiện banner và thẻ: có danh sách, trống, xác nhận xoá, đang xoá, đang thêm, huỷ, thất bại, không hỗ trợ, mất mạng");
  it.todo("mục Admin đặt lại hiện: mặc định, đang đặt, yếu, không tìm thấy, không đủ quyền, thành công, mất mạng");
  it.todo("mở trang không giành focus vào ô nào dù nhiều mẫu ở sẵn trạng thái lỗi");
  it.todo("bản thật: sai lần 4 hiện cảnh báo còn 1 lần thử, lần 5 khoá 15 phút");
  it.todo("không cuộn ngang ở 402×874 và 430×932 (scrollWidth === clientWidth)");
  it.todo("mọi vùng chạm bấm được ≥ 44×44");
});
