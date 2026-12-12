import { describe, it } from "vitest";

describe("/ (Hôm nay) với nút đồng bộ", () => {
  it.todo("hàng nút đồng bộ nằm ngay dưới bộ chọn ngày (h1), trên bốn vòng; chỉ có một dòng 'Cập nhật lúc …' trên màn");
  it.todo("dòng 'Cập nhật lúc' lấy từ GET /api/sync/status, không còn chữ cạnh h1");
  it.todo("đồng bộ xong thì router.refresh() dựng lại màn với dữ liệu getToday mới, nút giữ trạng thái 'Cập nhật lúc HH:MM'");
  it.todo("chế độ mock nhận ?kich-ban=sync-running | sync-cooldown | sync-failed | sync-stuck cho nút đồng bộ");
  it.todo("không cuộn ngang ở 402×874 và 430×932 ở mọi trạng thái nút; nút cao ≥ 44 và rộng ≥ 176");
  it.todo("?ngay= tương lai hoặc sai dạng chuyển hướng về / trước khi gọi dữ liệu");
  it.todo("?ngay=2026-12-09 hiện h1 'Thứ Tư, 09/12' và bốn vòng của ngày đó");
  it.todo("thứ tự khối: bộ chọn ngày, hàng đồng bộ, bốn vòng, rồi các vùng khuyến nghị, chỉ số, hoạt động, nhật ký");
  it.todo("getToday lỗi: bộ chọn ngày và nút đồng bộ vẫn hiện");
  it.todo("trạng thái dữ liệu đầy đủ: thẻ khuyến nghị, bốn ô chỉ số, danh sách hoạt động, nút Ghi nhật ký theo đúng thứ tự");
  it.todo("trạng thái đang học (5/14): vòng Hồi phục có chip, bốn ô chỉ số chỉ có thanh tiến độ, không có chip");
  it.todo("trạng thái tạm tính (9/14): chip 'Tạm tính' chỉ ở vòng Hồi phục, ô chỉ số như đầy đủ");
  it.todo("trạng thái cảnh báo: khối 'Lưu ý' nằm đầu thẻ khuyến nghị");
  it.todo("insufficient_data ngoài giai đoạn học: vòng Hồi phục '—' kèm chip 'Thiếu HRV đêm qua', badge 'Chưa có Hồi phục'");
  it.todo("ngày cũ: h2 thẻ là 'Khuyến nghị hôm qua' hoặc 'Khuyến nghị ngày 09/12', hoạt động của ngày đó");
  it.todo("getToday trả 5xx hoặc mất mạng: bộ chọn ngày và nút đồng bộ vẫn hiện, các khối 3–7 thay bằng ErrorState 'Không tải được dữ liệu' có nút 'Thử lại'");
  it.todo("getToday trả 401: chuyển về /dang-nhap?ly-do=het-phien kèm đường quay lại đúng ngày đang xem, không hiện trạng thái lỗi");
  it.todo("chế độ api: server chuyển tiếp cookie phiên của yêu cầu tới GET /api/today");
  it.todo("chế độ mock vẫn chạy với fixture và ?kich-ban=");
  it.todo("tổng chiều cao tới đáy dòng đầu của khuyến nghị nằm trên thanh đáy: Đủ 556 (đã đo) ở 402×874, Tạm tính và Đang học chưa đo");
});
