import { describe, it } from "vitest";

describe("MetricsScreenFrame", () => {
  it.todo("là section có aria-labelledby trỏ vào h1; đúng một h1 trên màn, là tên màn");
  it.todo("liên kết 'Chỉ số' trỏ /chi-so và giữ ?ngay= cùng ?khoang= đang xem; cao tối thiểu 44");
  it.todo("h1 và bộ chọn ngày cùng một hàng cao 44 ở 402×874 và 430×932, kể cả nhãn dài nhất 'Chủ Nhật, 31/12/2025', không cuộn ngang");
  it.todo("khối sau hàng tiêu đề cách nhau 12 (gap-3); khối 3 bắt đầu ở 234 (402) và 231 (430)");
  it.todo("khối đầu hiện ở mọi trạng thái: đang tải, lỗi, hết phiên, dữ liệu");
});

describe("MetricsDateStepper", () => {
  it.todo("tiêu đề dài (Stress và năng lượng, Sinh hoạt và cơ thể): nhãn gọn 'T3, 01/12', 'CN, 06/12', 'Hôm nay', 'Hôm qua' trên một dòng ở 402; câu đọc vẫn là nhãn đầy đủ");
  it.todo("liên kết 'Chỉ số' có vòng focus như hai nút ‹ ›");
  it.todo("nhãn không phải h1: 'Hôm nay, 12/12', 'Hôm qua, 11/12', 'Thứ Ba, 01/12', năm khác 'Thứ Tư, 31/12/2025'");
  it.todo("hôm nay: '›' tắt, không nằm trong thứ tự Tab, vẫn chiếm 44×44, aria-label 'Không có ngày sau hôm nay'");
  it.todo("‹ và › là liên kết điều hướng thật (push), đổi ngày mang theo ?khoang=");
  it.todo("hôm qua: '›' trỏ về route không có ?ngay=");
  it.todo("aria-label của hai nút nêu ngày kề, ví dụ 'Xem ngày trước, Thứ Sáu 11/12'");
});

describe("ScrollToHash", () => {
  it.todo("mở thẳng /chi-so/stress#nang-luong: sau khi nội dung Suspense hiện, trang cuộn tới mục Năng lượng, tiêu đề không nằm dưới đầu trang");
  it.todo("prefers-reduced-motion: reduce cuộn ngay, không chuyển động mượt");
  it.todo("không có neo hoặc neo không khớp mục nào: không cuộn, không lỗi");
});

describe("MetricsTrendsSection", () => {
  it.todo("section aria-labelledby 'xu-huong' có h2 'Xu hướng'");
  it.todo("đúng một RangeSwitch cho cả mục, nằm trong khối dính cao 60, đổi khoảng bằng router.replace");
  it.todo("đổi khoảng: mọi thẻ trong mục cùng aria-busy tới khi có dữ liệu mới");
});

describe("MetricsDetailsSection", () => {
  it.todo("section aria-labelledby trỏ vào h2 tên nhóm; mỗi nhóm có id riêng");
});

describe("MetricsScreenLoading", () => {
  it.todo("role status, aria-busy, chữ ẩn 'Đang tải Giấc ngủ…' cho trình đọc màn hình");
  it.todo("khung xương không có chữ hiện ra và cao đúng khối thật để màn không nhảy");
});

describe("MetricsScreenError", () => {
  it.todo("hiện 'Không tải được dữ liệu' cùng thông điệp, role alert; 'Thử lại' gọi router.refresh()");
});

describe("MetricsScreenSessionExpired", () => {
  it.todo("kiểm lại phiên đăng nhập và hiện 'Đang kiểm tra phiên đăng nhập…'");
});
