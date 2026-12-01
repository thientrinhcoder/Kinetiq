import { describe, it } from "vitest";

describe("EmptyState", () => {
  it.todo("mặc định tiêu đề 'Chưa có dữ liệu đêm qua' và mô tả hướng dẫn đồng bộ Garmin");
  it.todo("role='status', không phải alert");
  it.todo("action tuỳ chọn hiện dưới mô tả, không có thì không render khung hành động");
  it.todo("title, description, icon ghi đè được");
});

describe("LoadingState", () => {
  it.todo("role='status' và aria-busy='true'");
  it.todo("mặc định hiện 'Đang tải dữ liệu hôm nay…' kèm vòng ba cung xoay");
  it.todo("có children thì chỉ hiện khung xương, title chuyển thành chữ sr-only");
  it.todo("prefers-reduced-motion: vòng và khung xương đứng yên, chữ vẫn hiện");
});

describe("ErrorState", () => {
  it.todo("role='alert' để được đọc ngay");
  it.todo("mặc định tiêu đề 'Không tải được dữ liệu' và mô tả nói dữ liệu vẫn an toàn");
  it.todo("có onRetry thì hiện nút 'Thử lại' với biểu tượng RefreshCw");
  it.todo("không có onRetry và không có action thì không có nút");
  it.todo("retrying=true: nút hiện 'Đang thử lại…', aria-busy và bấm lại không gọi onRetry");
  it.todo("retryLabel ghi đè chữ nút");
});

describe("OfflineState", () => {
  it.todo("savedAt 2026-11-14T15:45:00Z cho mô tả 'Đang xem dữ liệu đã lưu lúc 22:45, 14/11/2026…'");
  it.todo("savedAt null hoặc thiếu cho mô tả 'Máy này chưa lưu dữ liệu nào…'");
  it.todo("savedAt không hợp lệ hiển thị '—' thay vì giờ sai");
  it.todo("giờ hiển thị theo Asia/Ho_Chi_Minh, không phụ thuộc múi giờ máy");
  it.todo("role='status'");
  it.todo("layout='banner' là dải ngang, tiêu đề là p chứ không mở mục h2 mới");
});

describe("StateView", () => {
  it.todo("layout 'page' căn giữa với đệm dọc lớn, 'section' nằm trong khối surface bo rounded-lg");
  it.todo("headingLevel=3 đổi tiêu đề sang h3");
  it.todo("vòng ba cung và biểu tượng luôn aria-hidden");
  it.todo("tone 'danger' tô biểu tượng và cung màu danger; 'muted' dùng border-strong");
});
