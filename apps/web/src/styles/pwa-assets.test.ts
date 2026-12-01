import { describe, it } from "vitest";

// Ca kiểm thử cho biểu tượng, màn chờ và hướng dẫn "Thêm vào MH chính".
// Thân test do luồng FE viết khi dựng manifest và thẻ <link>; ảnh PNG được sinh lại bằng
// `node docs/design/generate-pwa-assets.mjs` và kích thước đã ghi trong docs/design/pwa-assets.md.

describe("biểu tượng PWA", () => {
  describe("đủ kích thước", () => {
    it.todo("có apple-touch-icon 180×180, 167×167, 152×152 và 120×120 trong public/icons");
    it.todo("có icon-192.png 192×192 và icon-512.png 512×512 cho manifest");
    it.todo("có icon-maskable-192.png 192×192 và icon-maskable-512.png 512×512 cho manifest");
    it.todo("có favicon-16.png, favicon-32.png và favicon.ico chứa cả hai cỡ 16 và 32");
    it.todo("mỗi tệp PNG có kích thước điểm ảnh khớp đúng con số trong tên tệp");
  });

  describe("nền đặc", () => {
    it.todo("mọi PNG biểu tượng và màn chờ không có kênh alpha (iOS không hỗ trợ nền trong suốt)");
    it.todo("điểm ảnh ở bốn góc biểu tượng có màu nền #0a0c0f");
  });

  describe("vùng an toàn maskable", () => {
    it.todo("mọi nét vẽ của icon-maskable.svg nằm trong hình tròn bán kính 40% tính từ tâm");
    it.todo("cắt icon-maskable-512.png theo hình tròn 80% không làm mất phần nào của vòng điểm hay chữ K");
  });

  describe("manifest và thẻ link", () => {
    it.todo("manifest khai báo đủ bốn biểu tượng 192, 512, maskable 192, maskable 512 với purpose đúng");
    it.todo("manifest có theme_color và background_color là #0a0c0f, display là standalone");
    it.todo("layout có thẻ apple-touch-icon trỏ tới apple-touch-icon-180.png");
    it.todo("mọi đường dẫn biểu tượng trong manifest và thẻ link trỏ tới tệp có thật trong public");
  });
});

describe("màn chờ iOS", () => {
  it.todo("có splash-1206x2622.png đúng 1206×2622 cho iPhone 16 Pro chiều dọc");
  it.todo("có splash-1290x2796.png đúng 1290×2796 cho iPhone 15 Pro Max chiều dọc");
  it.todo("thẻ apple-touch-startup-image dùng media device-width 402px, device-height 874px, tỉ lệ 3, chiều dọc");
  it.todo("thẻ apple-touch-startup-image dùng media device-width 430px, device-height 932px, tỉ lệ 3, chiều dọc");
  it.todo("biểu tượng nằm chính giữa màn chờ trên nền #0a0c0f");
});

describe("hướng dẫn 'Thêm vào MH chính'", () => {
  describe("khi nào hiện", () => {
    it.todo("chỉ hiện trên Safari iOS khi chưa chạy ở chế độ standalone");
    it.todo("không hiện khi navigator.standalone là true hoặc display-mode là standalone");
    it.todo("không hiện trên Android, máy tính, hay trình duyệt khác Safari trên iPhone");
    it.todo("không hiện lại sau khi người dùng bấm 'Đã hiểu', nút đóng, chạm nền mờ hay vuốt xuống");
    it.todo("mục 'Tôi → Cài Kinetiq lên màn hình chính' mở lại hướng dẫn khi chưa chạy standalone");
  });

  describe("lời hướng dẫn", () => {
    it.todo("tiêu đề tấm trượt là 'Cài Kinetiq lên màn hình chính'");
    it.todo("bước 1 nhắc bấm nút Chia sẻ ở thanh công cụ Safari");
    it.todo("bước 2 nhắc chọn 'Thêm vào MH chính' trong bảng chia sẻ");
    it.todo("bước 3 nhắc bấm 'Thêm' ở góc trên bên phải");
  });

  describe("trợ năng", () => {
    it.todo("tấm trượt có role dialog, aria-modal và aria-labelledby trỏ tới tiêu đề");
    it.todo("nút đóng và nút hành động có vùng chạm tối thiểu 44×44 pt");
    it.todo("nút đóng biểu tượng có aria-label 'Đóng hướng dẫn cài đặt'");
    it.todo("biểu tượng minh hoạ trong các bước có aria-hidden, chữ bước tự đủ nghĩa");
    it.todo("khi bật giảm chuyển động, tấm trượt hiện bằng mờ dần thay vì trượt lên");
    it.todo("phím Esc và chạm nền mờ đều đóng tấm trượt và trả tiêu điểm về chỗ cũ");
  });
});
