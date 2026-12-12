import { describe, it } from "vitest";

describe("bộ chọn ngày", () => {
  it.todo("h1 là nhãn ngày đang xem; đúng một h1 trên màn");
  it.todo("hôm nay: nút '›' tắt, không nằm trong thứ tự Tab, vẫn chiếm 44×44, aria-label 'Không có ngày sau hôm nay'");
  it.todo("hôm nay: '‹' trỏ tới /?ngay=2026-12-10, aria-label 'Xem ngày trước, Thứ Năm 10/12'");
  it.todo("ngày 10/12: '›' trỏ tới / và aria-label 'Xem ngày sau, Thứ Sáu 11/12'");
  it.todo("ngày 09/12: '›' trỏ tới /?ngay=2026-12-10");
  it.todo("giữ tham số kich-ban khi đổi ngày ở chế độ dữ liệu mẫu");
  it.todo("hai nút và nhãn không làm cuộn ngang ở 402×874 và 430×932 (nhãn dài nhất 'Chủ Nhật, 28/12/2025')");
});
