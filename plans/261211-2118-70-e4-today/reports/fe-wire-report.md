# Báo cáo fe-wire

Nhánh `feat/e4-fe-wire`. Trạng thái: hoàn thành. Sau khi điều phối cấp `.env`, đã chạy với API thật: LCP trung vị 1876 ms, lớn nhất 1892 ms (< 2000), không cuộn ngang, màn đầu đạt (xem "Kết quả API thật").

## Đã làm

- `app/page.tsx`: ghép `RecommendationCard` (nhãn `h2` theo ngày), `MetricGrid`, `ActivityList` (`isToday`),
  `JournalButton` ngay sau `ScoreRow`; bỏ các vùng `hidden`. Thứ tự và khoảng cách giữ đúng phép tính màn đầu.
- `lib/today/load-today.ts` (mới): chế độ mock trả fixture; chế độ api gọi `GET /api/today?date=` từ server và
  chuyển cookie của yêu cầu như `load-score-day.ts`. `lib/api/endpoints.ts` bỏ ghi chú "API chưa có endpoint này".
- 401: `redirect(signInHref(<đường hiện tại>, "expired"))`, quay lại đúng ngày sau đăng nhập. Lỗi khác: bộ chọn
  ngày, hàng đồng bộ, banner vẫn hiện; khối 3–7 thay bằng `TodayError` (client, `ErrorState layout="section"`,
  `Thử lại` = `router.refresh()` trong transition).
- Chip lý do: `todayScoreStates` đọc `scores.*.flags`: điểm `null` thành `unscored` với lý do từ `UNSCORED_REASONS`,
  điểm có cờ chất lượng thành `lowConfidence`. Lời nằm sẵn ở `score-state.ts` (E3), không chép lại
  (`missing_hrv` → "Thiếu HRV đêm qua"). Đang học thì Hồi phục luôn `learning`.
- `MetricTile`: prop `calibrationNote` (mặc định `true`). Chỉ `MetricGrid` truyền `false`. Đã kiểm mọi nơi gọi:
  `thu-diem` và `score-explain/sleep-details` giữ nguyên hành vi (mặc định hiện chip).
- `TodaySync`: đã sẵn `fallbackLastSucceededAt = data.updatedAt` và `router.refresh()` khi lần chạy `succeeded`
  (cả khi POST trả xong ngay); không cần sửa mã.
- `/mau/hom-nay` → `/thu-hom-nay` (`git mv`). **Quyết định giữ**: QA cần các trạng thái khó dựng bằng dữ liệu
  thật (nhiều cảnh báo, không có baseline, không hoạt động, `insufficient_data`). Đặt dưới `/thu-*` nên
  `isPublicPath` đã mở không cần đăng nhập; không sửa route guard.
- `recommendationHeading(date, today)` trong `lib/today/today-date.ts`.
- Test case `it.todo` (tiếng Việt, không thân test): `app/page.test.ts` (dữ liệu, đang học, tạm tính, cảnh báo,
  insufficient, ngày cũ, lỗi API, 401, cookie, mock, màn đầu), `lib/today/load-today.test.ts`,
  `components/today/today-error.test.ts`, `today-score-states.test.ts` (chip cờ), `metric-tile.test.ts`
  (`calibrationNote`), `metric-grid.test.ts`, `today-date.test.ts`.
- Manual test: `77` thêm mục "Đường API thật" và MT-77-16..20; `78` thêm MT-78-13, MT-78-14, MT-78-12 cụ thể và
  mục "Đo LCP". Script đo: `evidence/78/lcp-measure.mjs` (đã thử chạy ở mock dev, chạy được; số `next dev` 7,9 s
  không có giá trị đo).

## Kiểm tra

- `pnpm --filter @kinetiq/web typecheck`, `lint` (0 lỗi, 1 cảnh báo cũ ở `garmin-key-form.tsx`), `test`
  (38 đạt, 1998 todo): xanh. Chưa chạy `pnpm build`.
- Mock dev cổng 4834 (đã dừng): 5 trang × 2 cỡ chụp xem bằng mắt (`ready`, `learning`, `provisional`, `alert`,
  hôm qua). Ô chỉ số khi đang học chỉ còn thanh 5/14; khối cảnh báo ở đầu thẻ. Ảnh ở thư mục tạm, không thuộc evidence
  vì không phải dữ liệu thật.

## Kết quả API thật (kinetiq_e4_wire, 90 ngày, API 4823, web `next start` 4834)

- LCP 402×874, Fast 4G, CPU 4×, cache lạnh, 5 lần: 1868, 1892, 1884, 1876, 1860 ms; trung vị 1876, lớn nhất 1892.
  Không tối ưu thêm. Phần tử LCP là headline thẻ khuyến nghị. `evidence/78/lcp-dev.json`, `lcp-dev.txt`.
- Màn đầu (safe-area mô phỏng): 402×874 ba vòng kết thúc 388, đáy dòng đầu khuyến nghị 556, đỉnh thanh đáy 775;
  430×932: 529 so với 833. Không cuộn ngang (402/402, 430/430), cả ngày cũ. Dòng đầu "Vùng 2, 30–45 phút, hoặc sức
  mạnh nhẹ" xuống 2 dòng, đúng phép tính (556); cụm "· Strain" đã bỏ khỏi `recommend()`. Ảnh `dev-wired-*.png`.
- Chip lý do, 401 và lỗi API trên API thật chưa chạy tay (MT-77-18, -19, MT-78-14 còn cho QA).
- Tiến trình API, web, Chromium đã dừng. Tài khoản thử và dữ liệu nằm trong `kinetiq_e4_wire`.

## Lưu ý

- Không có `loading.tsx` cho `/` (đặc tả §4.1 có khung xương); ngoài danh sách sở hữu của lượt này.
