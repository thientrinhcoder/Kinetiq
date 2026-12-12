# Kịch bản kiểm thử tay: thẻ khuyến nghị, ô chỉ số, hoạt động, nút Ghi nhật ký

Đặc tả: [`docs/design/today-screen.md`](../../../docs/design/today-screen.md) (mục `§n` là mục của tệp đó).
Ca MT-78-01 đến MT-78-10 chạy trên trang mẫu `/thu-hom-nay` (`?mau=`, mở được khi chưa đăng nhập như mọi
trang `/thu-*`), ca MT-78-11 đến MT-78-14 chạy trên màn thật `/` (API thật, xem "Đường API thật" trong
[77-date-and-rings.md](77-date-and-rings.md)).

## Chuẩn bị

1. `pnpm install`, rồi `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p 4833`.
2. `/thu-hom-nay` không cần đăng nhập. Để xem màn thật ở chế độ mock, mở `/dang-nhap` và đăng nhập bằng tài
   khoản Admin mock (xem `apps/web/src/lib/auth/mock.ts`).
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
| MT-78-11 | màn thật (API thật) | VoiceOver (iOS) quét qua thẻ | Thứ tự: khối cảnh báo, `Khuyến nghị hôm nay, tiêu đề cấp 2`, badge, headline, danh sách; dòng đọc `Tập luyện: …`, `Strain mục tiêu từ 11,1 đến 14,1.`; chuỗi cảnh báo đọc `58, rồi 52, rồi 49 mi-li-giây, dưới nền 61`; dòng hoạt động đọc `Chạy bộ buổi sáng, bắt đầu 06:12, 42 phút, Strain 8,9.` |
| MT-78-12 | màn thật (API thật), người A seed 90 ngày | LCP của `/` ở 402×874 theo "Đo LCP" bên dưới | Trung vị và lớn nhất của 5 lần đều < 2000 ms; ghi `evidence/78/lcp-<môi trường>.json` và `.txt` |
| MT-78-13 | màn thật, `?kich-ban=learning` (mock) hoặc ngày `2026-09-17` (API thật) | Đọc bốn ô chỉ số | Mỗi ô chỉ có thanh tiến độ 5/14 (không dòng so với nền), **không** chip `Đang học cơ thể bạn (5/14 ngày)` trên ô; chip đó chỉ nằm dưới vòng Hồi phục. `/thu-diem` và màn giải thích điểm vẫn như cũ |
| MT-78-14 | màn thật (API thật) | Ngày thiếu HRV (xoá HRV đêm của một ngày trong DB thử rồi `scores:recompute`) hoặc ngày có cờ chất lượng | Vòng Hồi phục `—` kèm chip `Thiếu HRV đêm qua`; cờ `low_wear_coverage` / `activities_only` thêm `Độ tin cậy thấp` và dòng lý do dưới vòng; lời chip khớp màn giải thích điểm (`UNSCORED_REASON_LABELS`, `LOW_CONFIDENCE_REASON_LABELS`) |

## Đo LCP (MT-78-12)

Chạy trên bản production (`next start`), không đo ở `next dev`. Phần cứng và mạng giả lập, cả hai cố định:
402×874 (`deviceScaleFactor` 3, mobile), Fast 4G (tải xuống 1,6 Mb/s, tải lên 750 kb/s, trễ 150 ms), CPU
throttling 4×, mỗi lần một ngữ cảnh trình duyệt mới và cache tắt (cold), 5 lần, `PerformanceObserver`
`largest-contentful-paint` (mốc cuối cùng sau khi trang ổn định 2,5 giây). Công cụ: `playwright-core` cài ở
thư mục tạm **ngoài repo** (`npm i playwright-core`), điều khiển Chromium headless shell trong cache Playwright
(`~/Library/Caches/ms-playwright/chromium_headless_shell-*/…/chrome-headless-shell`), áp mạng và CPU bằng CDP
(`Network.emulateNetworkConditions`, `Network.setCacheDisabled`, `Emulation.setCPUThrottlingRate`).

```sh
# 1. cookie phiên của người A vào tệp jar quyền 600 (không in): login "$MEMBER_A_EMAIL" "$MEMBER_A_PW" $MT/A.jar
# 2. đo (script: scratchpad của lượt đo, xem evidence/78/lcp-dev.txt cho từng bước)
node lcp-measure.mjs --base http://localhost:4834 --cookie-jar $MT/A.jar --runs 5 \
  --out plans/261211-2118-70-e4-today/evidence/78/lcp-<môi trường>.json
```

Mã nguồn script nằm ở [evidence/78/lcp-measure.mjs](../evidence/78/lcp-measure.mjs). Kết quả JSON có `runs[]`, `medianMs`,
`maxMs`, `pass`. Đạt khi cả trung vị và giá trị lớn nhất dưới 2000 ms; vượt thì tối ưu rồi đo lại và ghi số trước, sau.

## Đã chạy trên trang mẫu (dev, mock)

MT-78-10 đạt ở cả 9 mẫu, cả hai cỡ màn (`scrollWidth = clientWidth`, không `role="alert"`, mọi liên kết
ô chỉ số và nút Ghi nhật ký ≥ 44×44). Ảnh: `evidence/78/dev-*.png`. Các ca còn lại cần người đối chiếu ảnh.
