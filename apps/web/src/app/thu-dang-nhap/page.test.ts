import { describe, it } from "vitest";

describe("/thu-dang-nhap", () => {
  it.todo("trả 200, có đúng một h1 'Màn đăng nhập và tài khoản' và robots noindex");
  it.todo("không nằm trong thanh điều hướng đáy");
  it.todo("mục Đăng nhập hiện nút chính 'Đăng nhập bằng passkey' trước, rồi email, mật khẩu và 'Đăng nhập bằng mật khẩu' cho Admin; hiện đủ: mặc định, đang gửi, sai thông tin, còn 1 lần thử, bị khoá, chờ passkey, huỷ passkey, không hỗ trợ passkey, mất mạng, phiên hết");
  it.todo("mục Buộc đổi mật khẩu hiện: trống, đạt 2/3, đang lưu, yếu, không khớp, mất mạng");
  it.todo("mục Đổi mật khẩu (chỉ Admin có mật khẩu) hiện: mặc định, đang đổi, sai mật khẩu hiện tại, yếu, không khớp, thành công, mất mạng");
  it.todo("mục Passkey hiện banner và thẻ: có danh sách, trống, xác nhận xoá, đang xoá, đang thêm, huỷ, thất bại, không hỗ trợ, xoá thất bại, mất mạng");
  it.todo("mục Passkey có mẫu thành viên (không có mật khẩu): xác nhận xoá nhắc còn passkey khác, và mẫu 'Thành viên xoá passkey cuối cùng' hiện 'Bạn cần giữ ít nhất một passkey để đăng nhập.' (last-passkey, 400 LAST_PASSKEY)");
  it.todo("mục Mở link mời hiện: vừa mở link, đang chờ Face ID, huỷ hộp thoại, trình duyệt không hỗ trợ, máy chủ không nhận passkey, mất mạng, link mới khi đã có passkey (canSkip), link không dùng được (INVITE_INVALID), chưa gửi được mã vì mất mạng");
  it.todo("không còn mục Admin đặt lại mật khẩu cho thành viên");
  it.todo("mở trang không giành focus vào ô nào dù nhiều mẫu ở sẵn trạng thái lỗi");
  it.todo("bản thật: sai lần 4 hiện cảnh báo còn 1 lần thử, lần 5 khoá 15 phút");
  it.todo("không cuộn ngang ở 402×874 và 430×932 (scrollWidth === clientWidth)");
  it.todo("mọi vùng chạm bấm được ≥ 44×44");
});
