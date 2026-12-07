import { describe, it } from "vitest";

describe("MemberList", () => {
  describe("ca thường", () => {
    it.todo("ready 3 tài khoản: tiêu đề h2 'Thành viên (3)', danh sách aria-label 'Tài khoản trong gia đình'");
    it.todo("giữ đúng thứ tự máy chủ trả: Nguyễn Văn Thiện (Admin) trước, rồi Trần Thị Lan, Nguyễn Minh Khôi");
    it.todo("mỗi dòng có họ tên, email, huy hiệu vai trò và 'Tạo ngày 07/12/2026' trong thẻ time dateTime ISO");
    it.todo("Admin có huy hiệu 'Admin' với biểu tượng khiên; thành viên có 'Thành viên' với biểu tượng người");
    it.todo("mustChangePassword=true thêm huy hiệu 'Chờ đổi mật khẩu' có biểu tượng chìa khoá");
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
  describe("trợ năng", () => {
    it.todo("màu không là tín hiệu duy nhất: vai trò và chờ đổi mật khẩu luôn có chữ");
    it.todo("ô chữ cái đầu aria-hidden; trình đọc màn hình đọc họ tên, email, vai trò theo thứ tự");
    it.todo("dòng không bấm được: không có role button, không nhận focus");
    it.todo("giảm chuyển động: dòng vừa thêm và khung xương đứng yên");
  });
});
