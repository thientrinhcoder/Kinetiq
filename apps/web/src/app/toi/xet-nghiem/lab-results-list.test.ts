import { describe, it } from "vitest";

describe("LabResultsList", () => {
  describe("ca thường", () => {
    it.todo("mỗi lần khám là một section có h2 là ngày 05/12/2026, mô tả 'Medlatec · 4 chỉ số'");
    it.todo("mỗi dòng là liên kết tới /toi/xet-nghiem/<id>: tên, 'Tham chiếu 3,9–6,4 mmol/L', giá trị '5,8 mmol/L'");
    it.todo("dòng ngoài khoảng có huy hiệu attention 'Ngoài khoảng tham chiếu' có biểu tượng Flag và chữ");
    it.todo("tên truy cập của dòng đọc 'nhỏ hơn hoặc bằng', 'từ 3,9 đến 6,4' thay cho ký hiệu");
    it.todo("thẻ 'Nên liên hệ cơ sở y tế' là section h2, không role=alert, nêu số kết quả mới nhất ngoài khoảng");
    it.todo("đọc phiếu bật (status enabled true): hàng hai nút 'Chụp phiếu khám' (primary, tới /toi/xet-nghiem/them?cach=chup) và 'Nhập tay' (secondary)");
    it.todo("đọc phiếu tắt (status enabled false): chỉ còn 'Nhập tay' primary rộng cả hàng, không có nút chụp");
    it.todo("đang hỏi status: hàng hành động là hai khối xương cao 48");
    it.todo("?da-luu=them&so=4&ngay=2026-12-05 hiện dải role=status 'Đã lưu 4 kết quả của lần khám 05/12/2026.', gỡ tham số bằng router.replace");
  });
  describe("ca biên", () => {
    it.todo("LDL-C 3,6 ngày 18/06/2026 rồi 3,1 ngày 05/12/2026: không có thẻ liên hệ, dòng 18/06 vẫn có cờ");
    it.todo("kết quả mới nhất không có khoảng tham chiếu (outOfRange null) không làm hiện thẻ");
    it.todo("dòng other có tên người dùng, không có đơn vị thì chỉ hiện số; không có khoảng thì 'Phiếu không ghi khoảng tham chiếu'");
    it.todo("hai nơi khám cùng ngày là hai section riêng, cùng id tiêu đề không trùng nhau");
    it.todo("tải lại trang sau khi gỡ tham số thì không hiện lại dải; nút × đóng dải");
  });
  describe("ca lỗi", () => {
    it.todo("chưa có kết quả: EmptyState 'Chưa có kết quả xét nghiệm nào', nút Nhập tay vẫn có, không có thẻ liên hệ");
    it.todo("chưa có kết quả và đọc phiếu bật: mô tả 'Chụp phiếu khám để Kinetiq đọc số giúp bạn, hoặc nhập tay từng chỉ số…'; tắt: 'Nhập tay từng chỉ số trên phiếu khám của bạn.'");
    it.todo("GET status lỗi (mạng, 500): ẩn nút chụp, Nhập tay vẫn dùng được");
    it.todo("đang tải: LoadingState có chữ ẩn 'Đang tải kết quả xét nghiệm…', aria-busy");
    it.todo("GET lỗi: ErrorState 'Không tải được kết quả xét nghiệm', ẩn nút Nhập tay, nút Thử lại tải lại và hiện dữ liệu");
    it.todo("401 gọi refresh phiên của app");
  });
});
