import { describe, it } from "vitest";

describe("/ (Hôm nay) với nút đồng bộ", () => {
  it.todo("hàng nút đồng bộ nằm ngay dưới bộ chọn ngày (h1), trên ba vòng điểm; chỉ có một dòng 'Cập nhật lúc …' trên màn");
  it.todo("dòng 'Cập nhật lúc' lấy từ GET /api/sync/status, không còn chữ cạnh h1");
  it.todo("getToday lỗi (API chưa có /api/today): vẫn hiện nút đồng bộ dưới h1, mốc 'Chưa đồng bộ lần nào' tới khi trạng thái về");
  it.todo("đồng bộ xong thì router.refresh() dựng lại màn với dữ liệu getToday mới, nút giữ trạng thái 'Cập nhật lúc HH:MM'");
  it.todo("chế độ mock nhận ?kich-ban=sync-running | sync-cooldown | sync-failed | sync-stuck cho nút đồng bộ");
  it.todo("không cuộn ngang ở 402×874 và 430×932 ở mọi trạng thái nút; nút cao ≥ 44 và rộng ≥ 176");
  it.todo("?ngay= tương lai hoặc sai dạng chuyển hướng về / trước khi gọi dữ liệu");
  it.todo("?ngay=2026-12-09 hiện h1 'Thứ Tư, 09/12' và ba vòng của ngày đó");
  it.todo("thứ tự khối: bộ chọn ngày, hàng đồng bộ, ba vòng, rồi các vùng khuyến nghị, chỉ số, hoạt động, nhật ký");
  it.todo("getToday lỗi: bộ chọn ngày và nút đồng bộ vẫn hiện");
});
