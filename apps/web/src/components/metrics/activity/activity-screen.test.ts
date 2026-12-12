import { describe, it } from "vitest";

describe("ActivityScreen", () => {
  it.todo("tiêu đề là tên buổi tập nguyên văn, kể cả tên có địa danh hoặc ký tự đặc biệt; không có tên thì tên loại");
  it.todo("buổi có isPr hiện Kỷ lục cá nhân");
  it.todo("ô Chưa hỗ trợ bản đồ luôn có, kể cả tập sức mạnh; không ảnh bản đồ, không request nào chứa lat hoặc lon");
  it.todo("vùng công suất chỉ dựng cho loại có quãng đường; không có số thì Không có dữ liệu vùng công suất");
  it.todo("liên kết Strain trỏ /chi-so/strain?ngay=<ngày sinh lý của buổi>");
  it.todo("404 hiện Không tìm thấy buổi tập và nút Về Strain; lỗi mạng hiện Không tải được buổi tập kèm Thử lại");
  it.todo("401 trả MetricsScreenSessionExpired");
  it.todo("không cuộn ngang ở 402×874 và 430×932; tên buổi dài xuống dòng");
});

describe("ActivitySplits", () => {
  it.todo("mỗi splitType một dòng: Chạy · 8 đoạn / 7,1 km · 5:22/km · 155 nhịp/phút / 38p");
  it.todo("vế null bị bỏ, không thay bằng 0");
  it.todo("danh sách rỗng là một dòng Các đoạn · Không có dữ liệu");
});

describe("ActivityBestSplits", () => {
  it.todo("1 km 5:12, 5 km 28:08 sắp theo cự ly");
  it.todo("buổi có quãng đường mà rỗng hiện Chưa có cự ly nào đủ dài; buổi không có quãng đường thì không dựng");
});

describe("ActivityStrength", () => {
  it.todo("Squat / 4 hiệp · 32 lần · tối đa 60 kg / 1.680 kg; maxWeightKg và volumeKg null thì bỏ vế đó");
  it.todo("không có bài thì không dựng");
});

describe("ActivityPlan", () => {
  it.todo("hiện Mức tuân thủ giáo án 92% và từng bước; không có cả hai thì không dựng");
});
