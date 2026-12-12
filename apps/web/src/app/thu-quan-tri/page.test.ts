import { describe, it } from "vitest";

describe("/thu-quan-tri", () => {
  it.todo("trả 200 khi chưa đăng nhập (công khai như /thu-*), có đúng một h1 'Màn quản trị gia đình' và robots noindex");
  it.todo("không nằm trong thanh điều hướng đáy");
  it.todo("mục Trang /quan-tri hiện tiêu đề 'Quản trị gia đình', khối Thêm thành viên rồi 'Thành viên (5)'");
  it.todo("bản thật: thêm 'Phạm Thu Hà' 'ha.pham@kinetiq.local' thì sau 1,2 giây báo thành công kèm link mời 'https://kinetiq.rikkaus.capital/moi#…', nút 'Sao chép link' và hạn 24 giờ; danh sách thành 'Thành viên (6)' và dòng mới có nhãn 'Vừa thêm', 'Chưa có passkey', 'Link chờ dùng'");
  it.todo("bản thật: nhập 'LAN.TRAN@kinetiq.local' báo 'Email này đã có tài khoản trong gia đình.'");
  it.todo("bản thật: 'Tạo link mới' ở một thành viên hỏi xác nhận rồi hiện 'Đã tạo link mới cho …' kèm link và hạn mới trên dòng đó");
  it.todo("mục Thêm thành viên hiện đủ: mặc định, đã điền, đang gửi, lỗi từng trường, email trùng, mất mạng, máy chủ lỗi, không đủ quyền, thành công kèm link mời; không có ô mật khẩu tạm");
  it.todo("mục Danh sách hiện đủ: có passkey, link chờ dùng, link hết hạn và mật khẩu tạm cũ; mục vừa thêm; xác nhận Tạo link mới; đang tạo link; đã tạo link; không tìm thấy thành viên; đang tải; rỗng chỉ có Admin; lỗi; đang thử lại");
  it.todo("mục Không có quyền hiện 'Bạn không có quyền xem trang này' và liên kết 'Về Hôm nay' tới '/'");
  it.todo("dữ liệu mẫu: Nguyễn Văn Thiện (Admin), Trần Thị Lan (Có passkey), Phạm Văn Bình (Chờ đổi mật khẩu, tài khoản cũ), Lê Thị Mai (Link hết hạn), Nguyễn Minh Khôi (Link chờ dùng); ngày dạng 07/12/2026");
  it.todo("không có liên kết hay nút 'Đăng ký' ở bất kỳ đâu trên trang");
  it.todo("mở trang không giành focus vào ô nào dù nhiều mẫu ở sẵn trạng thái lỗi");
  it.todo("không cuộn ngang ở 402×874 và 430×932 (scrollWidth === clientWidth)");
  it.todo("mọi vùng chạm bấm được ≥ 44×44");
});
