import { describe, it } from "vitest";

describe("MemberList", () => {
  describe("ca thường", () => {
    it.todo("ready 3 tài khoản: tiêu đề h2 'Thành viên (3)', danh sách aria-label 'Tài khoản trong gia đình'");
    it.todo("giữ đúng thứ tự máy chủ trả: Nguyễn Văn Thiện (Admin) trước, rồi Trần Thị Lan, Nguyễn Minh Khôi");
    it.todo("mỗi dòng có họ tên, email, huy hiệu vai trò và 'Tạo ngày 07/12/2026' trong thẻ time dateTime ISO");
    it.todo("Admin có huy hiệu 'Admin' với biểu tượng khiên; thành viên có 'Thành viên' với biểu tượng người");
    it.todo("thành viên có hasPasskey=true hiện huy hiệu 'Có passkey'; hasPasskey=false hiện 'Chưa có passkey'; dòng Admin không có huy hiệu passkey");
    it.todo("inviteExpiresAt còn hạn hiện huy hiệu 'Link chờ dùng' và dòng 'Link mời hết hạn lúc 22:45 ngày 12/12/2026'");
    it.todo("inviteExpiresAt đã quá hạn so với now hiện huy hiệu 'Link hết hạn' và 'Link mời đã hết hạn lúc …'");
    it.todo("inviteExpiresAt null thì không có huy hiệu link và không có dòng hạn link");
    it.todo("mustChangePassword=true (tài khoản cũ còn mật khẩu tạm) vẫn hiện huy hiệu 'Chờ đổi mật khẩu' có biểu tượng chìa khoá");
    it.todo("highlightId trùng dòng: nền nổi, vạch trái xanh và huy hiệu 'Vừa thêm'");
    it.todo("ô tròn hiện chữ cái đầu của tên gọi: 'Trần Thị Lan' → 'L', 'Nguyễn Minh Khôi' → 'K'");
  });
  describe("ca biên", () => {
    it.todo("ngày tạo theo giờ Việt Nam: '2026-12-06T18:30:00.000Z' hiện 'Tạo ngày 07/12/2026'");
    it.todo("createdAt sai dạng hiện 'Tạo ngày —', không vỡ dòng");
    it.todo("email dài 'nguyen.minh.khoi.gia.dinh.ha.noi@kinetiq.local' xuống dòng, không cuộn ngang ở 402×874");
    it.todo("họ tên một từ 'Bông' → chữ cái 'B'; họ tên có khoảng trắng thừa vẫn đúng");
    it.todo("highlightId không trùng ai thì không dòng nào nổi");
  });
  describe("trạng thái", () => {
    it.todo("loading: tiêu đề 'Thành viên' không số, khung xương ba dòng, role='status' aria-busy, chữ ẩn 'Đang tải danh sách thành viên…'");
    it.todo("rỗng (chỉ có Admin): 'Thành viên (1)', dòng Admin, rồi 'Chưa có thành viên nào' kèm gợi ý thêm người thân");
    it.todo("error: 'Không tải được danh sách thành viên' role='alert' kèm nút 'Thử lại' gọi onRetry");
    it.todo("error retrying: nút 'Đang thử lại…' aria-busy, chặn bấm lặp");
    it.todo("error không có onRetry thì không hiện nút");
  });
  describe("Tạo link mới", () => {
    it.todo("dòng thành viên có nút 'Tạo link mới'; dòng Admin không có");
    it.todo("không truyền onReissue (trang thử) thì không dòng nào có nút");
    it.todo("bấm 'Tạo link mới' mở nhóm xác nhận 'Tạo link mời mới cho Trần Thị Lan?' kèm cảnh báo người này bị đăng xuất khỏi mọi thiết bị, passkey giữ nguyên; chưa gọi onReissue");
    it.todo("mở xác nhận: con trỏ tới nút 'Để sau'; bấm 'Để sau' đóng nhóm và trả con trỏ về nút 'Tạo link mới'");
    it.todo("bấm 'Tạo link và đăng xuất' đóng nhóm và gọi onReissue(id) đúng một lần");
    it.todo("reissue submitting: nút 'Đang tạo link…' aria-busy, chặn bấm lặp");
    it.todo("reissue issued: khối xanh 'Đã tạo link mới cho Trần Thị Lan. Gửi link này cho họ.' kèm link mời, nút 'Sao chép link' và giờ hết hạn");
    it.todo("reissue member-not-found: 'Không tìm thấy thành viên này trong gia đình.'");
    it.todo("reissue cannot-invite-admin: 'Tài khoản Admin đăng nhập bằng mật khẩu hoặc passkey, không dùng link mời.'");
    it.todo("reissue forbidden, offline, unavailable hiện cùng khối lỗi như biểu mẫu thêm thành viên");
    it.todo("trạng thái reissue chỉ hiện ở dòng có memberId trùng, các dòng khác không đổi");
  });
  describe("trợ năng", () => {
    it.todo("màu không là tín hiệu duy nhất: vai trò, passkey và link mời luôn có chữ");
    it.todo("ô chữ cái đầu aria-hidden; trình đọc màn hình đọc họ tên, email, vai trò theo thứ tự");
    it.todo("dòng không bấm được: không có role button, không nhận focus");
    it.todo("giảm chuyển động: dòng vừa thêm và khung xương đứng yên");
  });
});
