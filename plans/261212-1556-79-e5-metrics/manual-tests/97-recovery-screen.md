# Manual test #97: màn Hồi phục

Đặc tả: [`metrics-recovery.md`](../../../docs/design/metrics-recovery.md). AC: ngày thiếu để trống không nối liền,
dải nền cá nhân, thẻ cảnh báo lệch nền, lịch sử cảnh báo 90 ngày. Mã ca `MT-97-NN`.

## Chuẩn bị

- Mock: `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p 4936`; đăng nhập tài khoản mock
  của `lib/auth/mock.ts`. Ngày dữ liệu mẫu là `2026-12-01`, nên mọi URL mock có `?ngay=2026-12-01`.
- Api: database `kinetiq_e5_ferb` (`pnpm --filter @kinetiq/db db:setup`, `migrate`, `pnpm --filter @kinetiq/api seed:admin`,
  `pnpm --filter @kinetiq/db seed:days -- --email <admin> --days 90 --seed 7 --end 2026-12-12`), API cổng 4925
  (`pnpm --filter @kinetiq/api start`), web `next start -p 4936` sau `pnpm build` với `.env.local` trỏ `KINETIQ_API_URL`.
- Mật khẩu lấy từ `apps/api/.env`, không ghi vào tệp này. Ảnh ở thư mục tạm, không commit.
- Cỡ: 402×874 và 430×932 (DPR 3), Chromium headless.

## Các ca

| Mã | Mục đích | Chuẩn bị, bước | Kết quả mong đợi |
|---|---|---|---|
| MT-97-01 | Đủ khối, mock đầy đủ | `/chi-so/hoi-phuc?ngay=2026-12-01` | `data-slot`: `back, title, summary, trends, night, abnormal-hr, details, related` (và `alert-history` nếu phản hồi có); vòng `72` `Hồi phục tốt`; `HRV đêm qua 58 ms +4 ms so với nền`; `Nhịp tim nghỉ 54 nhịp/phút −2 nhịp/phút so với nền`; không cuộn ngang |
| MT-97-02 | Thẻ cảnh báo (mock) | `?ngay=2026-12-01&kich-ban=alert` | Thẻ trên thẻ tóm tắt: `HRV thấp hơn mức nền`, `HRV của bạn thấp hơn mức nền 3 ngày liên tiếp (29/11–01/12).`, `53 → 51 → 49 ms · nền 58 ms`, câu chung `Đây là so sánh với mức nền của bạn, không phải chẩn đoán.`; vòng `49` `Hồi phục vừa`; `−9 ms so với nền`; không `role="alert"` |
| MT-97-03 | Lời văn không chẩn đoán | `innerText` của `main` ở MT-97-02 | Không có `khám`, `bác sĩ`, `bệnh`, `ốm`, `sốt`; `chẩn đoán` chỉ trong câu chung |
| MT-97-04 | Cảnh báo `illness` theo ngày | Api, ngày có `illness` (xem MT-96-06 chuẩn bị SQL); xem hôm nay và ngày khác | Hôm nay: `Hôm nay có {n} chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.`; ngày khác: `Ngày 09/12 có {n} chỉ số cùng lệch khỏi mức nền.`; tiêu đề `Nhiều chỉ số cùng lệch nền`, chữ ẩn `Cảnh báo:` |
| MT-97-05 | Dải nền cá nhân | Api, ngày 12/12, `khoang=30` | Ba thẻ HRV, Nhịp tim nghỉ, Nhịp thở khi ngủ có dải nền và chú giải `Nền của bạn 50–63 ms`, `53–56 nhịp/phút`, `14,0–14,6 nhịp thở/phút`; dòng đọc số `… so với nền` |
| MT-97-06 | Ngày thiếu để trống | Mock `trendHrv30Fixture`: `?ngay=2026-12-01`; chạm ngày 05/11 | Đường đứt tại ba ngày thiếu; đọc `—` và `Thứ Năm, 05/11 · Không có dữ liệu`; không điểm 0 |
| MT-97-07 | Lịch sử cảnh báo 90 ngày | Api, ngày 12/12 | Mục `Lịch sử cảnh báo 90 ngày` `14/09–12/12`, mỗi sự kiện tiêu đề + câu + ngày `dd/mm`, mới trước, câu chung của API; không sự kiện: `Không có cảnh báo lệch nền nào trong 90 ngày qua.` |
| MT-97-08 | Đang học | Mock `kich-ban=learning` | Vòng `5/14`, chip `Đang học cơ thể bạn (5/14 ngày)`; `41 ms`, `63 nhịp/phút` không dòng so với nền; không thẻ cảnh báo |
| MT-97-09 | Không có dữ liệu | Mock `kich-ban=no-data` | Vòng `—`, hai ô `—` kèm `không có dữ liệu` (chữ ẩn); `Chưa đặt ngưỡng nhịp tim cao trên Garmin.`; ba dòng `Thiết bị không hỗ trợ` vẫn hiện; không số `0` thay cho thiếu |
| MT-97-10 | Chi tiết, không hỗ trợ | Mock đầy đủ | Năm nhóm đúng thứ tự; `HRV Status (Garmin) Cân bằng`; `Khoảng nền HRV (Garmin) 48–63 ms` + `Để đối chiếu với nền của Kinetiq`; `Nhiệt độ da khi ngủ`, `Training Readiness`, `Thời gian hồi phục (Garmin)` `Thiết bị không hỗ trợ`; `Liên quan` mở `/chi-so/stress?ngay=2026-12-01` |
| MT-97-11 | Lỗi, hết phiên, URL | Dừng API; `?ngay=2026-12-20`; `?khoang=14` | `Không tải được dữ liệu` + `Thử lại`, khung đầu vẫn có; ngày tương lai về `/chi-so/hoi-phuc`; `khoang=14` hiện `30 ngày` |
| MT-97-12 | Không cuộn ngang, vùng chạm, console | Mọi ca, cả hai cỡ | `scrollWidth = clientWidth`; không phần tử bấm được dưới 44×44; không lỗi console; không request ra ngoài `localhost` |

## Kết quả lượt chạy của luồng (12/12/2026)

Mock và api, hai cỡ: MT-97-01, 02, 03, 05, 07, 08, 09, 10, 12 đạt. MT-97-04, 06, 11 chưa chạy lượt này (cần SQL
đặt cảnh báo `illness`, chạm biểu đồ, dừng API). Lỗi biết trước: thẻ xu hướng chỉ số không có nền (Hồi phục, SpO2,
Body Battery) hiện chip `Đang học cơ thể bạn (14/14 ngày)`; việc của luồng biểu đồ, xem báo cáo.
