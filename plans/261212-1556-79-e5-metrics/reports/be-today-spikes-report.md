# Báo cáo `be-today-spikes` (#233, #226, #232)

Nhánh `feat/e5-be-today`, database `kinetiq_e5_today` (api 4927, garmin-fake 4947) và `kinetiq_e5_real`.
Ngày chạy 12/12/2026. Commit `befa22c`.

## Đã làm

- **#233.** `GET /api/today` trả `energy` và `stressYesterday` đọc từ `derived_days` (dùng lại
  `readDerivedDays` của `apps/api/src/metrics/derived-days.ts`). Hôm nay `energy.current` là số hiện tại; ngày cũ
  là số cuối ngày (`atBed`, thiếu thì mẫu cuối), nhãn `Số cuối ngày 09/12` do giao diện dựng. `recommend()` nhận
  `stressDays` (35 ngày trước ngày xem) và `energyToday`, nên luật thở chậm và Năng lượng 14:00 hiện trên Hôm nay
  (đã thấy `Thở chậm 5 phút … lúc 13:00` và `Năng lượng lúc 14:00 còn 17: nghỉ 10–20 phút`). Không có dòng thì
  `null`, không 0.
- **Công cụ đọc `getStressEnergy(date)`** (`apps/api/src/today/stress-energy-facts.ts`, cũng là
  `TodayService.getStressEnergy`): chỉ trả `StressEnergyFacts` (`date, stressYesterday, energy, breathing,
  energyAt1400`), dùng cùng `readStressEnergy` và luật §10.6 với tóm tắt ngày. Không thêm route HTTP.
- **Tin sáng:** repo chưa có chỗ dựng tin sáng (không có mã Telegram dùng `buildTodaySummary`), nên không nối;
  khi có, dùng `buildTodaySummary` hoặc `getStressEnergy` là đủ.
- **Hợp đồng thêm (append-only):** `StressEnergyFactsSchema` và kiểu `StressEnergyFacts` trong
  `packages/contracts/src/today.ts`. Không đổi schema sẵn có.
- **`isolation:check`:** dữ liệu của B có Căng thẳng ngày xem, Căng thẳng hôm trước và Năng lượng hợp lệ với số riêng
  mỗi lượt (4 số mới vào danh sách dấu rò); trước đó dòng `derived_days` mẫu không qua schema nên không phủ trường
  mới. Kết quả `76 route, 180 lượt kiểm: 180 đạt, 0 trượt, 0 chưa phân loại`.
- **OpenAPI:** `pnpm build` sinh lại, không đổi (`TodayResponse` đã có hai trường từ đợt 0, không thêm route).
- **Spike #226, #232:** `docs/spikes/stress-energy-calibration-30d.md`.
- **Manual test:** `manual-tests/233-today-stress-energy.md` (13 ca, đã chạy thật 13/13 đạt),
  `226-stress-spike.md`, `232-energy-spike.md`.
- Test case `it.todo` tiếng Việt: `today-derived.test.ts`, `stress-energy-facts.test.ts`, thêm vào
  `build-today-summary.test.ts`, `recommend-input.test.ts`.

## Kết quả spike (tóm tắt)

| Chỉ tiêu §12.3 | Mục tiêu | 84 ngày | 30 ngày |
|---|---|---|---|
| Spearman Căng thẳng ↔ `stress.avg` | ≥ 0,60 | 0,73 | 0,76 |
| Chênh dải Cao | ≤ 10 điểm % | +6,8 | +7,0 |
| Spearman Năng lượng lúc dậy ↔ Body Battery cao nhất | ≥ 0,60 | 0,68 | 0,71 |
| Spearman Năng lượng lúc đi ngủ ↔ Body Battery thấp nhất | ≥ 0,50 | 0,4999 | 0,37 |

Chỉ tiêu cuối sát ngưỡng ở 84 ngày và không đạt ở 30 ngày; đề xuất (chưa áp dụng, không đổi tham số) ở báo cáo
spike. `raw_payloads` của bản sao thiếu `daily-stress` và `body-battery`: dùng số ngày của `daily_metrics` (84/84),
không có chuỗi Body Battery theo giờ.

## Kết luận `vigorousDaysAvg`, `vigorousMinutesAvg`

`raw_payloads` của `kinetiq_e5_real` không có endpoint `fitness-age`. Kiểm trên payload thật
`data/spike/owner/fitness-age/2026-11-14.json` (cùng nguồn): cả hai là **trung bình theo tuần trên 6 tuần**
(`numOfWeeksForIm: 6`). `vigorousMinutesAvg` 42,3 khớp đúng tổng `intensity_minutes_vigorous` 04/10–14/11 chia 6.
`vigorousDaysAvg` 1,1 là số ngày vận động mạnh mỗi tuần theo ngưỡng của Garmin (13 ngày có phút mạnh chia 6 là
2,2, nên không phải "ngày có > 0 phút"). Mới một payload nên ngưỡng ngày chưa xác định được; giao diện nên ghi
`ngày/tuần` và `phút/tuần` (trung bình 6 tuần).

## Lệnh kiểm tra

`pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint` (0 lỗi, 1 cảnh báo có sẵn ở `garmin-key-form.tsx`),
`pnpm typecheck`, `pnpm test`, `pnpm --filter @kinetiq/db rls:check` (18 bảng), `recommend:demo` (78 ca),
`stress-energy:demo` (94/94), `contracts:probe` (65 ca), `isolation:check`: đều xanh.

## Lệch so với đề bài và sự cố

- **Gọi Garmin thật bằng key giả (một lần):** API khởi động ban đầu thiếu `GARMIN_PERSONAL_API_BASE_URL`, nên
  `PUT /api/sources/garmin` với key giả đã gửi một yêu cầu kiểm key tới Garmin thật (bị từ chối `INVALID_KEY`,
  không có dữ liệu sức khoẻ). Đã thêm biến vào `apps/api/.env` và khởi động lại API; manual test #233 ghi cảnh báo.
- **Thư mục tạm dùng chung:** luồng `fe-sleep-strain` ghi đè `secrets.env` trong thư mục `mt`; đã sinh lại vào
  `today-mt`, đặt lại mật khẩu Admin của DB thử và cấp link mời mới cho B. Không còn dùng `mt`.
- Migrate `kinetiq_e5_real` thất bại im lặng cho tới khi `ALTER DATABASE … OWNER TO kinetiq_owner` (bản sao do
  `postgres` sở hữu); đã ghi vào #226.
- Bản dump `kinetiq_e3_real` lưu ở `data/db-backups/` của worktree này (gitignore).
- Ngày hôm nay của B (12/12) không có `energy`/`stressYesterday` vì garmin-fake chỉ có 16/10–14/11; ca hôm nay
  chạy trên Admin có seed 90 ngày.

## Tiến trình

| Tiến trình | PID | Cổng | Trạng thái |
|---|---|---|---|
| garmin-fake | 16288 (listener), 20383 (pnpm) | 4947 | Đã dừng |
| API (lượt 1, thiếu biến Garmin) | 16748 | 4927 | Đã dừng |
| API (lượt 2) | 18481 | 4927 | Đã dừng |
| API (lượt 3, ca kiểm) | 25313 | 4927 | Đã dừng |

`lsof` cổng 4927 và 4947 trống. Còn hai tiến trình `garmin-fake` (PID 21168, 20845) của luồng khác, không động tới.

## Câu hỏi mở

- Chủ dự án: có cho một lần kéo `daily-stress` và `body-battery` thật để so E(t) với Body Battery tại giờ đi ngủ
  (đề xuất 3 của báo cáo spike)?
- Có cần route HTTP cho `getStressEnergy` hay E8 gọi thẳng `TodayService`?
- Chỗ dựng tin sáng chưa có; cần story riêng.
