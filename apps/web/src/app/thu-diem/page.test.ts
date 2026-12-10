import { describe, it } from "vitest";

describe("/thu-diem", () => {
  it.todo("trả 200, có đúng một h1 'Trạng thái điểm' và robots noindex");
  it.todo("mở được khi chưa đăng nhập (đường /thu-*) và không nằm trong thanh điều hướng đáy");
  it.todo("mục Vòng điểm hiện đủ: đủ tin cậy, đang học 5/14, biên 0/14 và 13/14, tạm tính 9/14, không tính được vì thiếu HRV, độ tin cậy thấp vì thiếu dữ liệu đeo, tạm tính kèm độ tin cậy thấp, chưa có điểm");
  it.todo("mục Hàng ba vòng dựng từ scoreDayLearningFixture và scoreDayLowConfidenceFixture, ba vòng lệch nhịp 120ms");
  it.todo("mục Ô chỉ số hiện mọi trạng thái, có một ô là liên kết để thử nhấn và focus");
  it.todo("mục Dải điểm lấy từ bands-section.tsx; bản giữ chỗ trả null thì trang vẫn dựng được");
  it.todo("không cuộn ngang ở 402×874 và 430×932; mọi vùng chạm ≥ 44×44");
  it.todo("mỗi vòng điểm có role='img' và aria-label tiếng Việt; không còn chữ tiếng Anh trong giao diện");
  it.todo("không gọi fetch hay API nào");
});
