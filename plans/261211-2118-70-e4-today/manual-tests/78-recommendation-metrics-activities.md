# Kịch bản kiểm thử tay: thẻ khuyến nghị, ô chỉ số, hoạt động, nút Ghi nhật ký

Đặc tả: [`docs/design/today-screen.md`](../../../docs/design/today-screen.md) (mục `§n` là mục của tệp đó).
Ca MT-78-01 đến MT-78-10 chạy trên trang mẫu `/mau/hom-nay` (`?mau=`), ca MT-78-11 và MT-78-12 chạy trên
màn thật sau khi `fe-wire` ghép.

## Chuẩn bị

1. `pnpm install`, rồi `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p 4833`.
2. Mở `/dang-nhap`, đăng nhập bằng tài khoản Admin của chế độ mock (xem `apps/web/src/lib/auth/mock.ts`);
   `/mau/*` cần phiên, khác với `/thu-*`.
3. Playwright Chromium 402×874 và 430×932, `deviceScaleFactor: 2`. Ảnh lưu ở
   `plans/261211-2118-70-e4-today/evidence/78/dev-<mẫu>-<rộng>x<cao>.png` (cả trang).
4. Mẫu: `ready`, `learning`, `provisional`, `alert`, `alert-baseline`, `alert-no-baseline`, `alert-multi`,
   `no-activities`, `insufficient`.

## Ca kiểm thử

| Mã | Mẫu | Thao tác | Kết quả mong đợi |
|---|---|---|---|
| MT-78-01 | `ready` | Mở, đọc thẻ khuyến nghị | `h2` "Khuyến nghị hôm nay", badge theo dải Hồi phục (`Hồi phục tốt` ở 72), headline, bốn dòng theo thứ tự API, biểu tượng Dumbbell, BedDouble, BatteryCharging, Utensils, dòng `Strain mục tiêu 11,1–14,1` dưới dòng tập luyện |
| MT-78-02 | `ready` | Đọc bốn ô chỉ số | `58 ms` · `+4 ms so với nền`; `54 bpm` · `−2 bpm so với nền` (U+2212); `7g12p` · `+18p so với nền`; `8.432 bước` không dòng so với nền; mỗi ô là liên kết tới `/chi-so` |
| MT-78-03 | `ready` | Đọc danh sách hoạt động | Buổi có tên: `Chạy bộ buổi sáng`, mô tả `Chạy bộ · 06:12 · 42p`, `8,9` màu Strain kèm chữ `Strain`; buổi không tên lấy nhãn loại (`Tập sức mạnh`) |
| MT-78-04 | `provisional` | Mở | Badge `Hồi phục vừa`; ô chỉ số như đầy đủ, không chip `Tạm tính` |
| MT-78-05 | `learning` | Mở | Badge `Đang học 5/14 ngày`, headline `Chưa đủ dữ liệu để gợi ý`, mô tả "còn 9 đêm nữa"; ô chỉ số có thanh tiến độ 5/14 thay dòng so với nền; hoạt động chưa có Strain hiện `—` |
| MT-78-06 | `insufficient` | Mở | Badge `Chưa có Hồi phục`, mô tả thiếu HRV; ô `HRV đêm` hiện `—`, trình đọc nghe `Chưa có dữ liệu` |
| MT-78-07 | `alert`, `alert-baseline`, `alert-no-baseline` | So sánh ba mẫu | Khối cảnh báo ở **trên** hàng đầu thẻ, chữ `Lưu ý: HRV thấp 3 ngày liền`, biểu tượng CircleAlert; có `baseline` thì thêm `, dưới nền 61 ms của bạn`, không có thì chỉ `58 → 52 → 49 ms.`; không có `role="alert"`; không có câu "nên đi khám" |
| MT-78-08 | `alert-multi` | Mở | **Một** khối, tiêu đề `Cảnh báo: có dấu hiệu sắp ốm` (TriangleAlert, viền `danger`), các dòng sau mở đầu bằng tên (`Nhịp tim nghỉ: 57 → 58 → 60 bpm.`, `Nhịp thở khi ngủ: 16,9 → 17,2 lần/phút.`) |
| MT-78-09 | `no-activities` | Mở | Một dòng tĩnh biểu tượng Watch: `Chưa có hoạt động`, mô tả `Buổi tập từ Garmin sẽ hiện ở đây sau lần đồng bộ tới.` |
| MT-78-10 | mọi mẫu | 402×874 và 430×932 | Không cuộn ngang (`scrollWidth = clientWidth`); nút `Ghi nhật ký` 370×48 trở lên, liên kết tới `/nhat-ky`; ô chỉ số và nút đều ≥ 44×44 |
| MT-78-11 | màn thật | VoiceOver (iOS) quét qua thẻ | Thứ tự: khối cảnh báo, `Khuyến nghị hôm nay, tiêu đề cấp 2`, badge, headline, danh sách; dòng đọc `Tập luyện: …`, `Strain mục tiêu từ 11,1 đến 14,1.`; chuỗi cảnh báo đọc `58, rồi 52, rồi 49 mi-li-giây, dưới nền 61`; dòng hoạt động đọc `Chạy bộ buổi sáng, bắt đầu 06:12, 42 phút, Strain 8,9.` |
| MT-78-12 | màn thật | LCP của `/` ở `ready` | **Giữ chỗ cho `fe-wire`/QA**: Fast 4G (1,6 Mb/s, 150 ms) + CPU 4×, thử ≥ 5 lần lấy trung vị; LCP < 2 s. Ghi vào `evidence/78/MT-78-12.json` |

## Đã chạy trên trang mẫu (dev, mock)

MT-78-10 đạt ở cả 9 mẫu, cả hai cỡ màn (`scrollWidth = clientWidth`, không `role="alert"`, mọi liên kết
ô chỉ số và nút Ghi nhật ký ≥ 44×44). Ảnh: `evidence/78/dev-*.png`. Các ca còn lại cần người đối chiếu ảnh.
