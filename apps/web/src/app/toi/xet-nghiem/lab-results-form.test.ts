import { describe, it } from "vitest";

describe("LabResultsForm", () => {
  describe("ca thường", () => {
    it.todo("mở trang có một dòng trống, ngày đo trống, ô ngày có max là hôm nay giờ Việt Nam");
    it.todo("Thêm chỉ số thêm dòng cuối, cuộn tới và focus vào ô Chỉ số của dòng mới, vùng live đọc 'Đã thêm chỉ số 2.'");
    it.todo("nút bỏ dòng chỉ hiện khi có từ 2 dòng; bỏ xong focus sang tiêu đề dòng kế, đánh lại số thứ tự, vùng live đọc 'Đã bỏ chỉ số 2.'");
    it.todo("đổi chỉ số đặt đơn vị về đơn vị đầu của chỉ số mới, giữ giá trị và khoảng");
    it.todo("chỉ số một đơn vị (huyết áp, ALT, AST) không có ô Đơn vị, đơn vị là hậu tố của ô Giá trị");
    it.todo("Chỉ số khác hiện ô Tên chỉ số bắt buộc và ô Đơn vị tự do tối đa 20 ký tự");
    it.todo("lưu gọi POST /api/me/lab-results với source manual, rồi về /toi/xet-nghiem kèm dải 'Đã lưu 4 kết quả của lần khám 05/12/2026.'");
    it.todo("nút lưu ghi 'Lưu N kết quả' theo số dòng, 'Lưu 1 kết quả' khi một dòng");
    it.todo("có initialValues: điền sẵn ngày, nơi khám, các dòng; source photo đi vào thân POST");
  });
  describe("ca biên", () => {
    it.todo("dòng thứ 40: Thêm chỉ số vô hiệu, có câu 'Đã đủ 40 chỉ số…' nối aria-describedby");
    it.todo("ngày đo đúng hôm nay hợp lệ; ngày mai báo 'Ngày đo không được sau hôm nay (13/12/2026).'");
    it.todo("dấu phẩy và dấu chấm thập phân đều nhận; '5,8' gửi 5.8");
    it.todo("dòng confidence low hoặc giá trị null: tô vàng, huy hiệu 'Cần soát', legend đọc 'Chỉ số 3, cần soát', hiện 'Trên phiếu: …'");
    it.todo("measuredOn null từ ảnh: khối Lần khám tô vàng với gợi ý, hết vàng khi đã chọn ngày");
    it.todo("đã nhập dở mà bấm ‹ Kết quả xét nghiệm, Huỷ hoặc thanh đáy: mở ConfirmSheet 'Bỏ các kết quả chưa lưu?'; Bỏ kết quả rời trang, Tiếp tục nhập ở lại");
    it.todo("chưa nhập gì thì Huỷ về danh sách ngay, không hỏi; startDirty buộc hỏi");
    it.todo("đóng tab hoặc tải lại khi đã nhập dở: beforeunload của trình duyệt");
    it.todo("đang lưu: ô readOnly, nút thêm, bỏ dòng, Huỷ vô hiệu, không gửi lần hai");
  });
  describe("ca lỗi", () => {
    it.todo("lỗi ở client: khối role=alert nhận focus 'Có 2 ô cần sửa. Kinetiq chưa lưu kết quả nào.', liên kết nhảy tới ô, không gọi API");
    it.todo("400 với path items.2.unit gắn câu của API vào ô Đơn vị của dòng 3");
    it.todo("400 với lỗi không gắn được vào ô vẫn hiện trong khối tóm tắt");
    it.todo("mất mạng hoặc 5xx: dải 'Chưa lưu được kết quả', số đã nhập còn nguyên, bấm Lưu để thử lại");
    it.todo("401 gọi refresh phiên của app");
  });
});
