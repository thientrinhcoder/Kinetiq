# Manual test: trang mục lục `/chi-so`

Mã ca `MT-IDX-NN`. Chuẩn bị như [MT-97](97-recovery-screen.md#chuẩn-bị).

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-IDX-01 | Sáu màn, không còn `Sắp có` | `/chi-so` | Sáu liên kết theo thứ tự: Giấc ngủ `/chi-so/giac-ngu`, Strain `/chi-so/strain`, Hồi phục `/chi-so/hoi-phuc`, Căng thẳng `/chi-so/stress`, Thể lực `/chi-so/the-luc`, Sinh hoạt và cơ thể `/chi-so/sinh-hoat`; không chữ `Sắp có` |
| MT-IDX-02 | Giữ tham số | `/chi-so?ngay=2026-12-01&khoang=7` | Mọi liên kết có `?ngay=2026-12-01&khoang=7`; từ màn chi tiết bấm `‹ Chỉ số` quay về đúng URL này |
| MT-IDX-03 | Tham số xấu | `?ngay=2099-01-01`, `?ngay=abc&khoang=7` | Về `/chi-so` (giữ `?khoang=7` hợp lệ) |
| MT-IDX-05 | Vòng buổi tập | `/chi-so/hoat-dong/act-20261201-0612` | Vòng cạnh số đọc `Strain buổi tập 8,9 trên 21, mức Nhẹ.`, chữ cạnh vòng `Strain buổi tập`, vòng nằm phẳng trong thẻ tóm tắt |
| MT-IDX-04 | Hai cỡ | 402×874, 430×932 | Không cuộn ngang, mỗi dòng cao ≥ 44, không lỗi console |

## Kết quả lượt chạy của luồng (12/12/2026)

MT-IDX-01, 02, 04 đạt. Prefetch tới `/chi-so/strain`, `/chi-so/stress` trả 404 trên nhánh này vì hai màn thuộc luồng khác
chưa merge; hết khi merge.
