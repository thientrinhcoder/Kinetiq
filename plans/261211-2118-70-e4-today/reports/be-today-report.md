# Báo cáo luồng `be-today` (#72)

Nhánh `feat/e4-be-today` (đã merge `feat/e4-today` trước khi làm). Trạng thái: **DONE_WITH_CONCERNS** (chưa chạy
`pnpm build`, `pnpm test` toàn repo, lint toàn repo do hook; xem cuối báo cáo).

## Đã làm

- `apps/api/src/today/`: `TodayModule`, `TodayController` (`GET /api/today?date=`), `TodayService`,
  `buildTodaySummary(tx, userId, date, now?)` dùng chung (Telegram E7 gọi lại được), `TodayDatePipe` (bỏ trống là
  hôm nay giờ Việt Nam, sai dạng dùng lại `ScoreDatePipe`, ngày tương lai 400 `Không xem được ngày trong tương lai.`).
  Phần thuần tách riêng để test: `metric-tiles.ts`, `today-activities.ts`, `recommend-input.ts`, `today-date.ts`;
  truy vấn ở `today-reads.ts`. Một transaction `withUserContext` (qua `UserContextService.run`), 9 truy vấn.
- Dùng chung với E3, không chép: `apps/api/src/scores/score-day.ts` thêm `scoreDayFromStoredRows`, `toScoreRow`,
  `DATA_WINDOW_DAYS` (chuyển từ `scores.service.ts`, nay `ScoresService` gọi hàm này). Hành vi `GET /api/scores/:date` không đổi.
- Kết quả luôn qua `TodayResponseSchema.parse` trong `buildTodaySummary`; lệch hợp đồng là 500.
- Hợp đồng (được điều phối cho phép): `scores.recovery|sleep|strain` thêm `flags: ScoreFlag[]` từ `scores.components.flags` của phiên
  bản đã chọn (`[]` khi chưa có dòng). Sửa `packages/contracts/src/today.ts`, bốn fixture, `today.test.ts` (todo) và
  `apps/web/src/app/mau/hom-nay/page.tsx` (một chỗ `flags: []`). Ghi chú không-fixture: fixture `learning` có recovery `flags: []`
  (API thật sẽ trả `missing_hrv` khi thiếu HRV). Đã merge `feat/e4-today` như yêu cầu.
- `KINETIQ_RATE_LIMIT_PER_MIN` (mặc định 60, số nguyên ≥ 1, sai thì dừng khởi động): `readRateLimitPerMin` trong `config.ts`,
  `RATE_LIMIT` trong `app.module.ts`, ghi vào `apps/api/.env.example`.
- OpenAPI: thêm `/api/today` vào `openapi-document.ts` (ngoài danh sách sở hữu, một khối cộng thêm cạnh `/api/scores/{date}`). `openapi.json`
  **chưa sinh lại** (cần `pnpm build` của api); xem lệnh bên dưới.
- Seed `packages/db/src/scripts/seed-days.ts` và script `seed:days` (chạy bằng `node` thẳng, dùng `pg`, transaction đặt `app.user_id`
  và `app.role = member`; upsert theo khoá tự nhiên; chạy `scores:recompute` của worker cho cả khoảng ngày; `--end`, `--no-recompute` là
  thêm). Từ chối khi `NODE_ENV=production` hoặc database không bắt đầu bằng `kinetiq_` (đã thử cả hai và email không tồn tại).
- `tools/perf/today-p95.mjs` (`--url --cookie-file --requests --concurrency --warmup`), cookie chỉ đọc từ tệp, không in.
- Test case `it.todo` tiếng Việt: `today-date.pipe.test.ts`, `metric-tiles.test.ts`, `today-activities.test.ts`, `recommend-input.test.ts`,
  `build-today-summary.test.ts`, `today.controller.test.ts`, bổ sung `config.test.ts`, `app.module.test.ts`, `scores/score-day.test.ts`,
  `seed-days.test.ts`, `tools/perf/today-p95.test.mjs` (tools/perf chưa là gói pnpm nên tệp này chỉ là đặc tả, không có bộ chạy).
- `manual-tests/72-today-api.md`: MT-72-01..16.

## Quyết định thực thi (ngoài bảng plan)

- Hoạt động lấy thẳng từ `scores.components.activities` của Strain (đã có tên, loại, giờ bắt đầu, thời lượng, Strain), **không nối bảng `activities`**: dữ liệu
  đã nằm ở đó nên một nguồn duy nhất và bớt một truy vấn. `activityId` là mã phía nguồn. Ngày chưa có dòng Strain thì đọc `activities` theo ngày giờ Việt Nam.
- Làm tròn ô chỉ số: HRV và chênh HRV/nhịp nghỉ một chữ số thập phân; phút ngủ và số bước (và chênh của chúng) là số nguyên. Thời lượng hoạt động làm tròn phút.
- Nền của khuyến nghị tính lại từ `daily_metrics` và `sleeps` bằng `validateDay` + `computeBaseline` của `@kinetiq/scoring` (cùng hàm với lúc tính điểm); `hrvZ`, nhu cầu ngủ, nợ ngủ,
  độ đều, giờ đi ngủ, `load`, `target` lấy từ `scores.components`. Ngày có Hồi phục mà chưa có dòng Strain thì `target` tính lại bằng `targetStrain()`.
- `updatedAt`: `max(sync_runs.finished_at)` với `status = succeeded`; chưa có thì `max(created_at)` của `daily_metrics`/`sleeps`; chưa có gì thì thời điểm gọi.
- `sleepNeedMin` lấy từ nhu cầu ngủ đã lưu của đêm vừa qua (phép tính nhu cầu đêm nay cần hồ sơ và 3 đêm trước, không lưu). Chỉ dùng để viết "để đủ 8g30p".
- Cờ (`flags`) lấy nguyên từ phiên bản công thức đã chọn, cùng quy tắc `pickAlgoVersion` với `GET /api/scores/:date`.

## Đo (dev, kinetiq_e4_today, API 4822, tính ngày 11/12/2026)

- 90 ngày cho người A (`--seed 7`, 64.741 mẫu nhịp tim, 55 buổi tập, 263 dòng điểm), 30 ngày cho người B (`--seed 11`).
- p95 (500 request, 10 luồng song song, 50 khởi động, giới hạn tần suất nới 100000): `?date=2026-12-11` p50 13,0 ms, p95 15–17 ms, p99 17,6–21,1 ms, 0 non-2xx; không có `date` p95 13,9 ms;
  một luồng p95 6,0 ms. Ngưỡng 300 ms còn dư hơn 15 lần. [evidence/72/dev-p95.txt](../evidence/72/dev-p95.txt).
- EXPLAIN ANALYZE tám truy vấn dưới role `kinetiq_app` với `app.user_id`: mỗi truy vấn dưới 0,1 ms thực thi. Các truy vấn `scores` dùng `scores_natural_key`; `daily_metrics`, `sleeps`, `activities` là
  Seq Scan vì bảng chỉ vài chục trang (120 dòng), không gây vấn đề; p95 đạt ngân sách nên **không thêm migration 0013**.
  `evidence/72/dev-explain-*.txt` và `dev-explain-queries.sql`. QA đo lại chính thức.
- Đã chạy tay (khớp số kỳ vọng ở manual test): ngày thường, đang học 4/14, tạm tính 8/14, cảnh báo HRV (series 38, 36, 34), không hoạt động, hoạt động khi chưa có Strain, 400 tương lai, 400 sai dạng và rỗng, 401, cách ly A/B/Admin, `userId` trong
  query bị bỏ qua, phản hồi `PARSE OK` với `TodayResponseSchema`, hai lần gọi cho khuyến nghị giống hệt, cân nặng 68 kg ra `waterMl`.
  **Chưa chạy**: MT-72-14 phần mặc định 60 yêu cầu (chỉ chạy với 100000), và không tải seed trong ca lỗi giữa chừng.

## Kiểm tra

- `pnpm --filter @kinetiq/api typecheck`, `lint`, `test` (2 passed, 617 todo); `@kinetiq/db typecheck`, `lint`; `@kinetiq/contracts test` (18 passed, 113 todo): xanh.
- API chạy được thật: `pnpm --filter @kinetiq/api dev` (script này tự dựng các gói phụ thuộc) rồi `start` đã chạy không bị hook chặn.
- Tiến trình: đã dừng API cổng 4822 (và tsc-watch); không còn tiến trình của luồng này. Database `kinetiq_e4_today` mới tạo (không cần dump), còn dữ liệu thử.

## Lệnh điều phối cần chạy

```sh
pnpm build          # sinh lại apps/api/openapi.json (có /api/today và flags); sau đó git diff apps/api/openapi.json và commit
pnpm lint && pnpm typecheck && pnpm test
```

## Lưu ý cho điều phối

1. `recommend()` vẫn ghép "· Strain 9,4–12,4" vào dòng `training` (ví dụ `Vùng 2, 30–45 phút, hoặc sức mạnh nhẹ · Strain 9,4–12,4`). Lượt sửa fixture bỏ cụm này nhưng luật thật thì còn; cần thống nhất với `today-screen.md` (luồng `be-recommend`, tôi không sửa `packages/scoring`).
2. `RATE_LIMIT` đọc biến môi trường lúc import `app.module.ts`: chạy bằng `node --env-file…` (như `start`, `dev`) thì có hiệu lực; chạy bằng cách khác phải đặt biến trước khi nạp.
3. Ngày xem là `--end` của seed: mẫu nhịp tim sau thời điểm hiện tại bị bỏ, nên số của chính ngày cuối phụ thuộc giờ chạy seed; manual test dùng ngày trước `--end` để số kỳ vọng ổn định.
4. `tools/perf/today-p95.test.mjs` chưa có bộ chạy vì `tools/perf` không phải gói; nếu muốn chạy test cho script cần biến nó thành gói (ngoài phạm vi, chưa làm).
5. Hook `.ckignore` cũng chặn lệnh có chữ `dist`; tôi không né.

Status: DONE_WITH_CONCERNS
