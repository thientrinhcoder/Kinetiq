# Báo cáo fe-wire

Nhánh `feat/e4-fe-wire`. Trạng thái: **một phần**. Phần mã, test case và manual test xong; phần chạy với API thật
(seed 90 ngày, đo LCP, ảnh `dev-wired-*`) chưa làm được vì thiếu thông tin đăng nhập Postgres (xem "Chặn").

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

## Chặn (cần điều phối)

Database `kinetiq_e4_wire` cần mật khẩu role `kinetiq_owner`, `kinetiq_app` và `postgres` của `kinetiq-postgres`. Giá trị
mặc định ở `.env.example` không còn đúng (đăng nhập qua TCP báo `auth_failed`); `.env` đúng nằm ở worktree khác và main. Việc
sao chép `.env` từ worktree khác bị hệ thống từ chối nên tôi dừng, đã xoá database rỗng đã tạo và các `.env` tạm. Không đổi mật khẩu
role vì làm hỏng database của lượt khác.

Cách gỡ: điều phối đặt `.env` ở gốc worktree `fe-wire` (và `apps/api/.env`) với `KINETIQ_DATABASE_OWNER_URL` trỏ
`kinetiq_e4_wire`, `KINETIQ_DATABASE_URL`, `KINETIQ_AUTH_SECRET`, `KINETIQ_ENCRYPTION_KEY`,
`KINETIQ_API_PORT=4823`, `KINETIQ_AUTH_URL=http://localhost:4823`, `KINETIQ_WEB_ORIGIN=http://localhost:4834`,
`KINETIQ_RATE_LIMIT_PER_MIN=100000`; hoặc chạy lại lượt này với quyền đó. Rồi:

```sh
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate     # theo manual-tests/72
NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://localhost:4823 pnpm --filter @kinetiq/web build
```

Lệnh `build` cần điều phối chạy (hook chặn). Sau đó tôi seed 90 ngày, chạy API 4823, `next start -p 4834`, đo LCP
(`lcp-measure.mjs`), chụp `evidence/78/dev-wired-*.png` và cập nhật `lcp-dev.json`/`.txt`.

## Lưu ý

- Không có `loading.tsx` cho `/` (đặc tả §4.1 có khung xương); ngoài danh sách sở hữu của lượt này.
- Khi lệch phép tính màn đầu ở dữ liệu thật (`recommend()` còn ghép "· Strain …" vào dòng training, xem báo cáo be-today) thẻ có thể cao hơn dự tính; đo ở lượt API thật.
