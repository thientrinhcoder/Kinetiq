# Kết quả kiểm thử thủ công E3 Điểm số cốt lõi

Ngày chạy: 11/12/2026, giờ Asia/Saigon. Nhánh tích hợp `feat/e3-core-scores`. Chi tiết từng ca ở
[results-api.md](results-api.md) và [results-ui.md](results-ui.md); bằng chứng theo story ở các thư mục cùng cấp.

## Tổng kết

| Lượt | Đạt | Không đạt | Một phần | Chưa chạy |
|---|---|---|---|---|
| API, worker, công thức (`qa-api`) | 131 | 2 | 0 | 1 |
| Giao diện (`qa-ui`, 402×874 và 430×932) | 30 | 4 | 5 | 1 |

Sau lượt kiểm thử, phiên điều phối đã sửa ba lỗi sản phẩm. Bốn ca Không đạt của UI thuộc hai lỗi đầu, hai ca
Không đạt của API do dữ liệu thử chép tay, không phải lỗi code.

| Lỗi | Ca | Sửa |
|---|---|---|
| Chuỗi "vào null" trên mẫu thẻ "Chưa có điểm" | MT-56-12, MT-59-07 | `2e915e4`: hiện "vào chưa có số" |
| Trang 404 tiếng Anh của Next.js cho đường dẫn `/diem` sai | MT-69-09 | `2e915e4`: trang "Không tìm thấy trang" tiếng Việt, nút về Hôm nay; mã HTTP vẫn 200 do Next.js stream |
| Job tính lại của người đã bị xoá thử lại mãi vì khoá ngoại `scores_user_id_user_id_fk` | ngoài ca | `a946313`: kết thúc job, chuỗi lô lịch sử dừng; chưa chạy lại trên DB |
| Khoá thành phần `restingHr` lệch hợp đồng `resting_hr` (phát hiện khi gộp) | MT-70 | `d144e3e`: đổi khoá, thêm nhãn mọi thành phần |

## Ca Không đạt còn lại và lý do

- **MT-70-05, MT-70-08:** dòng `scores` được chép tay từ người thử khác, gồm một dòng Hồi phục `value` null không
  cờ mà code không bao giờ sinh (code chỉ ghi null kèm `missing_hrv`, `main_sleep_too_short` hoặc
  `no_main_sleep`). Các bước ổn định sau lần tính lại đầu đều đạt.
- **MT-69API-09 bước 5:** khi API tắt, lớp kiểm phiên "Máy chủ Kinetiq chưa phản hồi… Thử lại" che khung "Chưa tải
  được điểm". Hành vi này giống màn Hôm nay; giữ nguyên, sửa kịch bản nếu chủ dự án đồng ý.

## Dữ liệu thật (`kinetiq_e3_real`)

Đã sao lưu (`pg_dump`, ngoài repo), chạy migration 0011, tính lại 84 ngày với code mới nhất rồi chạy lại báo
cáo. Hồi phục nay lưu 8 ngày "không tính được" (thiếu HRV) thay vì không có dòng; mọi chỉ tiêu tổng hợp không
đổi so với [báo cáo spike](../../../docs/spikes/score-calibration-30d.md). Chạy hai lần ra kết quả giống hệt
(`68-spike/MT-68-04-recompute-qa.txt`, `MT-68-05-report-qa.txt`).

## Đối chiếu 13 story

| Story | Kết luận |
|---|---|
| #53, #54 Đặc tả | Đạt; chờ chủ dự án ký `reports/po-spec-signoff.md` (Q1–Q31) |
| #55 Nền cá nhân | Đạt |
| #56 Trạng thái hiệu chuẩn | Đạt sau sửa "vào null"; VoiceOver chưa chạy |
| #58 Hồi phục | Đạt |
| #59 Dải màu | Đạt sau sửa; VoiceOver chưa chạy |
| #61 Giấc ngủ | Đạt |
| #63 Strain | Đạt |
| #64 Tải, mục tiêu, vùng tim | Đạt |
| #66 Lưu và tính lại điểm | Đạt |
| #67 Tính lại lịch sử | Đạt |
| #68 Spike 30 ngày | Đạt về quy trình (69 ngày đủ điểm); 3 chỉ tiêu lệch mục tiêu, đề xuất chờ 90 ngày |
| #69 API và màn giải thích | Đạt sau sửa 404 |

## Chưa làm

- MT-68-07 (quét rò rỉ bằng giá trị key thật): không đọc key thật vào phiên. Đã quét bằng chứng theo mẫu
  key, token, cookie, mật khẩu: không có giá trị nào.
- VoiceOver (MT-59-13, một phần MT-69-11), đo viền focus MT-69-13, bước bản 1.0.2 của MT-69API-09.
- Tệp bằng chứng cũ không hậu tố `-qa` ở `66-recompute`, `67-history`, `hr-zones` là của lượt cài đặt, giữ lại.
