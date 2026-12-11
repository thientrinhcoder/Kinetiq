import { describe, it } from "vitest";

describe("/diem/[ngay]/[loai]", () => {
  describe("ca thường", () => {
    it.todo("/diem/2026-12-01/hoi-phuc: một h1 'Hồi phục', dòng 'Thứ Ba, 01/12/2026', tiêu đề tab 'Hồi phục 01/12/2026 · Kinetiq'");
    it.todo("vòng điểm lg '76' kèm '%', nhãn dải 'Hồi phục tốt' có biểu tượng; màu cung từ scoreBand, không từ getRecoveryLevel");
    it.todo("mục 'Vì sao' liệt kê bốn thành phần: 'HRV đêm qua 61 ms, cao hơn nền 3 ms', nhịp tim nghỉ, giấc ngủ, nhịp thở; mỗi dòng có 'Kéo điểm lên' hoặc 'Kéo điểm xuống', 'Trọng số 50%' và 'đóng góp +0,25'");
    it.todo("/diem/2026-12-01/giac-ngu: '86', dải 'Tối ưu'; nhu cầu ngủ bốn phần 7g30p, +17p, +34p, 0p và dòng tổng 8g20p; chỉ số phụ 92%, 84, 41%, 34p; giờ nên đi ngủ '21:25'");
    it.todo("/diem/2026-12-01/strain: '11,1', mức 'Vừa'; buổi 'Chạy bộ buổi sáng' 06:30 · 45p · TRIMP 88, Strain 9,8; Strain mục tiêu '11,6–14,6'; tải 7/28 nhãn 'Tối ưu' và câu 'Tải 7 ngày thấp hơn 28 ngày 18%'");
    it.todo("cuối màn có dòng 'algo_version 1.1.0'");
    it.todo("nút 'Hôm nay' về '/', nhãn đọc 'Quay lại Hôm nay', cao ≥ 44px, có vòng focus; thanh đáy sáng mục Hôm nay");
  });

  describe("trạng thái hiệu chỉnh và mẫu", () => {
    it.todo("?mau=thap: Hồi phục '15', dải 'Cần nghỉ ngơi', HRV 'Kéo điểm xuống nhiều', đóng góp '−0,84' dấu trừ U+2212");
    it.todo("?mau=dang-hoc: vòng '5/14 ngày', chip 'Đang học cơ thể bạn (5/14 ngày)', 'Vì sao' giải thích còn đang học nền, không liệt kê thành phần");
    it.todo("?mau=dang-hoc trên Giấc ngủ và Strain: vẫn có điểm; Strain mục tiêu và tải 7/28 hiện lời 'chưa đủ dữ liệu'");
    it.todo("?mau=tin-cay-thap trên Strain: chip 'Tạm tính' và 'Độ tin cậy thấp', lý do 'Thiếu dữ liệu đeo · Chỉ tính buổi tập'; mục chất lượng nêu cả hai cờ bằng lời");
    it.todo("?mau=thieu-hrv: Hồi phục '—' không vẽ cung, chip 'Thiếu HRV đêm qua', không có chip 'Độ tin cậy thấp'; 'Vì sao' nói không tính điểm vì thiếu HRV đêm qua");
    it.todo("?mau=tran-an-toan: Hồi phục '40' dải 'Hồi phục vừa', mục chất lượng 'Trần an toàn: Đã giới hạn Hồi phục ở 40% vì có từ 2 dấu hiệu sắp ốm'; Strain mục tiêu 'Trần an toàn: Không quá 8,0 vì …'");
  });

  describe("ca lỗi", () => {
    it.todo("ngày sai dạng hoặc không có thật ('2026-13-01', '2026-02-30', '01-12-2026') hiện trang không tìm thấy");
    it.todo("loại lạ ('recovery', 'buoc-chan') hiện trang không tìm thấy");
    it.todo("?mau lạ dùng mẫu mặc định, không lỗi");
    it.todo("chưa đăng nhập thì chuyển về /dang-nhap?tiep=/diem/2026-12-01/hoi-phuc");
    it.todo("API trả 401 khi render: hiện h1 'Hồi phục' và khung role='alert' 'Chưa tải được điểm' kèm 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', không sập trang");
    it.todo("API tắt hoặc mất mạng: khung role='alert' 'Chưa tải được điểm' kèm 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'");
    it.todo("không có ?mau= ở chế độ api: dữ liệu lấy từ GET /api/scores/2026-12-01; ngày chưa có điểm hiện 'Đang học cơ thể bạn (3/14 ngày)'");
  });

  describe("bố cục và trợ năng", () => {
    it.todo("không cuộn ngang ở 402×874 và 430×932; h1 nằm dưới đầu trang dính, không dưới Dynamic Island");
    it.todo("mọi vùng chạm ≥ 44×44; mỗi mục là section có aria-labelledby trỏ tới h2");
    it.todo("vòng điểm role='img' với aria-label tiếng Việt đủ câu, ví dụ 'Giấc ngủ 86 trên 100, mức Tối ưu.'");
    it.todo("biểu tượng chiều tác động aria-hidden; chiều tác động đọc bằng chữ, không dựa vào màu");
    it.todo("prefers-reduced-motion: reduce: cung hiện ngay giá trị cuối (animation-name none)");
    it.todo("không còn chữ tiếng Anh trong giao diện ngoài 'Strain', 'TRIMP', 'HRV' và dòng algo_version");
  });
});
