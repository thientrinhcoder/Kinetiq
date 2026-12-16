# Phase backend (phases 1–4 của plan)

Trạng thái: xong 16/12/2026 (commit `2c2f764`…`4faf331`), báo cáo ở
`plans/reports/backend-261216-1942-hr-zone-goals.md`.

Sở hữu: `packages/db`, `packages/contracts`, `packages/scoring`, `packages/agent`, `apps/worker`, `apps/api`,
`docs/`. Không sửa `apps/web` (trừ khi đổi tên export làm vỡ typecheck của web: khi đó chỉ sửa import tối thiểu).

## 1. Hợp đồng và DB

- `packages/contracts`:
  - `HrZoneMinutesSchema` (`advice.ts`): `{ z1, z2, z3, z4, z5 }` số nguyên ≥ 0 (phút, làm tròn), id `HrZoneMinutes`.
  - `IntensityWeekSchema` thêm `zones: HrZoneMinutesSchema.optional()`.
  - `TrainingGoalSchema` = `["maintain", "improve", "biohack"]`, id `TrainingGoal`.
  - `ZoneGuidanceSchema`: `{ goal, targetPct: { easy, tempo, hard }, actualPct: {...} | null, focusZone: 1–5,
    reason: "recovery" | "load_high" | "yellow" | "base_deficit" | "tempo_deficit" | "hard_deficit" | "balanced" }`.
    `easy` = Z1–2, `tempo` = Z3, `hard` = Z4–5; phần trăm nguyên. `actualPct` null khi tuần chưa có phút nào.
  - `RecommendationFactsSchema` thêm `zoneGuidance: ZoneGuidanceSchema.nullable().optional()`.
  - `EveningSummarySchema` thêm `hrZones: HrZoneMinutesSchema.nullable().optional()` và mỗi activity thêm
    `hrZones: HrZoneMinutesSchema.nullable().optional()` (schema đang `.strict()` nên phải khai báo).
  - `WeeklySummarySchema` thêm `zoneGuidance: ZoneGuidanceSchema.nullable().optional()` (khuyến nghị cho tuần sau).
  - Hồ sơ (`GET/PUT /api/me/profile`, tìm schema hiện có): thêm `weeklyIntensityGoalMin: int 30–1500 | null`,
    `trainingGoal: TrainingGoal` (mặc định `maintain`), `morningTime: "HH:MM"` (mặc định `06:25`).
    Hằng `DEFAULT_WEEKLY_INTENSITY_GOAL_MIN = 150`, `DEFAULT_MORNING_TIME = "06:25"`.
  - Cập nhật fixtures (`fixtures/today.ts`…) và test liên quan.
- `packages/db`: cột `profiles.weekly_intensity_goal_min integer null` (CHECK 30–1500),
  `profiles.training_goal text not null default 'maintain'` (CHECK enum), `notification_prefs.morning_time`
  default `06:25`. Migration mới `0025_...sql` theo quy ước drizzle của repo; trong đó
  `update notification_prefs set morning_time = '06:25' where morning_time = '06:30'`.
  Cập nhật `docs/database-schema.md`. **Sao lưu DB `kinetiq` (pg_dump trong container `kinetiq-postgres`) trước
  khi chạy migration local**; ghi đường dẫn bản sao lưu vào báo cáo.

## 2. Tính toán (`packages/scoring`, `apps/worker/src/advice`)

- `buildIntensityWeek`: nhận buổi tập trong tuần (đọc `activities.hr_zone_*_seconds`), mục tiêu từ hồ sơ
  (null → 150). `doneMin` = round(Σ z2..z5 giây / 60); `zones` từ tổng giây từng zone / 60 làm tròn. Buổi thiếu
  số zone bỏ qua. Không còn đọc `intensityMinutesGoal`/moderate/vigorous cho mục đích này.
- `zoneGuidance()` thuần trong `packages/scoring/src/recommend/` theo bảng ở `plan.md`, có test đủ nhánh.
- `prescription.ts`: driver `recovery_green` dùng `zoneGuidance.focusZone` để chọn buổi (Z2 dài, Z3 tempo,
  Z4 chất lượng, Z5 4×4 cho biohack). Các driver khác giữ nguyên. Copy tiếng Việt trong `safety-copy.ts`/`copy.ts`.
- Bump algo version của khuyến nghị nếu repo có quy ước (xem `params.ts`).

## 3. Worker và agent

- `schedule/slots.ts`: `MORNING_LEAD_MINUTES = 0`; cập nhật chú thích, `generate-advice.ts` (mặc định đọc
  `06:25`), test lịch và script `schedule-*`.
- `recommend-input.ts`/`day-reads.ts`: đọc mục tiêu và `trainingGoal` từ `profiles`, buổi tập trong tuần.
- Tổng kết tối (`day-advice.ts`/`day-activities.ts`): `hrZones` cả ngày và từng buổi.
- Tổng kết tuần (`weekly/weekly-summary-store.ts`, `packages/agent/src/weekly`, `messages/weekly-message.ts`):
  `intensityWeek.zones` cả tuần, `zoneGuidance` cho tuần sau, tin nhắn có dòng
  `Theo vùng tim: Z1 42 · Z2 118 · Z3 35 · Z4 12 · Z5 4 phút` và một câu khuyên zone.
- Tin sáng (`messages/morning-message.ts`) và `daily/write-advice.ts`: đưa `zoneGuidance` vào facts; bộ kiểm số
  chấp nhận số mới.
- Thay mọi `goalMin: 300` trong fixtures/demo bằng số theo hồ sơ mới khi cần.

## 4. API

- `apps/api/src/me/profile.*`: đọc/ghi ba trường (morningTime ghi vào `notification_prefs` bằng upsert như
  `journal-days.service.ts`). Pipe kiểm khoảng, lỗi tiếng Việt. Đổi mục tiêu → không cần tính lại lịch sử.
- `apps/api/src/today/build-today-summary.ts` và chỗ dựng lại tổng kết tối khi đọc: thêm `hrZones`.
- Cập nhật OpenAPI/contract test nếu repo sinh tự động.

## Kiểm tra

`pnpm -r typecheck`, `pnpm -r lint`, `pnpm -r test` xanh. Chạy migration trên DB local sau khi sao lưu. Chạy
`apps/worker/src/scripts/advice-run.ts` và `weekly-run.ts` cho người dùng thật để xem tổng kết có zone.
