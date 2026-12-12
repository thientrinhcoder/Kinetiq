# Báo cáo be-fix-w3

Nhánh `feat/e5-be-fix-w3`, database `kinetiq_e5_befix`. Hai việc review đợt 3 giao đã xong; không đổi contracts, không migration, không dependency mới, không sửa `apps/web`.

## Đã làm

1. **Ngủ trưa trên API.**
   - `buildSleepScreen` dựng `naps` từ `day_series` `kind = 'nap'` của ngày: mỗi cặp `[phút đầu, phút cuối]` thành `{ startAt, endAt, durationMin, source: null }` (mốc 00:00 giờ VN, cùng `instantAt` với các chuỗi khác), sắp theo giờ bắt đầu, cặp hỏng bị bỏ. Chú thích sai đã sửa.
   - `nap.total` lấy `sleeps.nap_seconds ?? daily_metrics.nap_seconds` (`napTotalMinutes` trong `metric-columns.ts`). `nap.total` thêm vào `SLEEP_COLUMNS` để luật `unsupported`/"chưa từng có" đọc cả hai bảng.
   - Xu hướng `nap.total` (`build-trend.ts`): nguồn mới `nap` dùng `coalesce(s.nap_seconds, d.nap_seconds)`; `unsupported` chỉ khi chưa từng có giá trị ở cả `sleeps` lẫn `daily_metrics`.
   - Kết luận `nap.sessions`: là mã `list`, giá trị ở trường `naps`, không ở `metrics`. Nay suy được từ `day_series` nên trả đúng, kể cả ngày chỉ ngủ trưa. `NapSession.source` luôn `null` (đã chốt).
2. **Ngưỡng lỗi chi tiết buổi tập** (`personal-api-adapter.ts`, `per-activity`).
   - 3 lỗi nguồn liên tiếp (5xx, mạng, hết giờ): ngừng kéo chi tiết các buổi còn lại, mỗi buổi (kể cả buổi lỗi) gọi `onActivityDetailSkipped` nên vào `activityDetailsSkipped`, một `console.warn` chỉ có số buổi, trả mọi payload đã kéo, không ném.
   - 4xx của buổi (trừ 401, 429; 404 vẫn là rỗng) và JSON hỏng: `getJson(..., { itemScoped: true })` trả `ITEM_UNUSABLE`, chỉ bỏ buổi đó. Quyết định nhỏ: loại lỗi này đặt bộ đếm về 0, vì Garmin vẫn trả lời (nguồn không sập).
   - 401 lặp lại (lỗi key) và 429 vẫn ném như cũ.
3. Tài liệu và test: `docs/garmin-connect-data-catalog.md` (mục 3 ngủ trưa, mục 7 quy tắc lỗi chi tiết), manual test 81 (MT-81-22, MT-81-23 và khối script `$MT/detail-threshold.mjs`), manual test 83 (MT-83-22 … MT-83-25 và kết quả chạy), các `it.todo` tiếng Việt ở `build-sleep-recovery.test.ts`, `build-trend.test.ts`, `personal-api-adapter.test.ts`.

## Bằng chứng

Probe cũ (`review3/probe-detail-threshold.mjs`, 403 cho 1003, 1002, 1001): trước `THROWN UPSTREAM_UNAVAILABLE`, sau `OK payloads 9`. Probe 500 cho 1004, 1003, 1002: `OK payloads 7`, 3 lời gọi chi tiết, 5 buổi đếm bỏ qua, một dòng cảnh báo. Các ca xen kẽ và 400 trong MT-81-23.

Chạy thật trên `kinetiq_e5_befix` (sync 16/10–14/11 từ garmin-fake, 153 bản thô, `succeeded`):

| Ngày | nap.total | naps |
|---|---|---|
| 17/10 (có giấc ngủ chính) | ok 64 | 1 giấc 15:24–16:28, `source null` |
| 18/10 (chỉ ngủ trưa) | ok 93 | 1 giấc 13:51–15:24 |
| 25/10 | ok 114 | 2 giấc (36p, 78p) |
| 27/10 (không ngủ trưa) | no_data | rỗng |
| 20/10 (Garmin báo 0 giây) | ok 0 | rỗng |

Xu hướng 30 ngày khớp SQL (06/11 chỉ ngủ trưa: 49).

## Kiểm tra

- `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint` (0 lỗi; 1 cảnh báo sẵn có ở `apps/web/.../garmin-key-form.tsx`), `pnpm typecheck`, `pnpm test`: xanh.
- `rls:check`: đạt, phủ 18 bảng. `contracts:probe`: TẤT CẢ ĐẠT (65 ca). `isolation:check` (cổng 4956): 76 route, 180 lượt, 0 trượt.
- Sao lưu `pg_dump` trước sync nằm ở thư mục tạm của luồng.

## Tiến trình nền (đã dừng)

API PID 39995 cổng 4953 và garmin-fake PID 39761 cổng 4954 (lệnh `pnpm start` có tiến trình con); đã kiểm `lsof` cả hai cổng và 4956 trống. `.env` gồm `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4954` nên không gọi Garmin thật.

## Lệch và câu hỏi mở

- Ngày Garmin trả `napTimeSeconds 0` cho `nap.total` là `ok 0`, đây là số đo của nguồn. Màn Giấc ngủ (luồng FE) nên hiện `0p` kèm câu "không có giấc ngủ trưa", không phải `—`; phần FE thuộc luồng khác (phát hiện 1, bước 3).
- Mỗi buổi còn lại khi chạm ngưỡng gọi `onActivityDetailSkipped`, nên log worker có một dòng cảnh báo mỗi buổi (tối đa vài chục trong cửa sổ 30 ngày). Gộp thành một dòng là việc nhỏ nếu muốn.
