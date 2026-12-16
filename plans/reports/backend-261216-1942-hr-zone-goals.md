# Backend: mục tiêu vùng tim và hướng dẫn tập theo vùng

Ngày 16/12/2026 · Nhánh `claude/brave-hamilton-5e1677` · Trạng thái: xong, chưa push.

## Commit

| Commit | Nội dung |
|---|---|
| `2c2f764` | feat(contracts,db): hồ sơ thêm mục tiêu phút, mục tiêu thể lực, giờ buổi sáng; migration 0025 |
| `9bbc48a` | feat(scoring): `sumHrZones`, `zoneGuidance`, kê bài theo vùng trọng tâm |
| `8f164a3` | feat(agent): tổng kết tuần có phút theo vùng và câu khuyên vùng cho tuần sau |
| `0427b1c` | feat(worker): tuần cường độ từ giây vùng của buổi tập, lịch sáng 06:25 không lùi |
| `f603edd` | feat(api): `GET/PUT /api/me/profile` đọc/ghi ba trường mới, `openapi.json` sinh lại |
| `5696ce5` | test(web): thêm ba trường vào fixture `Profile` của hai test (sửa typecheck tối thiểu) |
| `4faf331` | docs: `database-schema.md`, `health-metrics-formula-spec.md` §10.2, §10.5, §10.5a (mới), §10.10, mục 13, changelog |

## Tệp đã đổi

- contracts: `src/advice.ts`, `src/today.ts`, `src/weekly-summary.ts`, `src/scores.ts`, fixtures `scores.ts`, `today.ts`,
  test `advice`, `scores`, `weekly-summary`, `body-measurements`.
- db: `src/schema/health.ts`, `src/system-context.ts`, `drizzle/0025_profiles_training_goal.sql`,
  `drizzle/meta/0025_snapshot.json`, `drizzle/meta/_journal.json`, hai test.
- scoring: mới `recommend/hr-zone-minutes.ts`, `recommend/zone-guidance.ts`, `recommend/zone-guidance.test.ts`; sửa
  `recommend.ts`, `prescription.ts`, `params.ts`, `copy.ts`, `safety-copy.ts`, `types.ts`, `advice.ts`, `index.ts`,
  test `advice`, `prescription`, `intensity-goal`, script `recommend-demo.ts`.
- agent: `weekly/build-weekly-summary.ts`, `messages/weekly-message.ts`, `daily/advice.fixtures.ts`, hai test.
- worker: `advice/{day-advice,day-facts,day-reads,intensity-week,morning-advice,recommend-input}.ts`,
  `handlers/generate-advice.ts` (+test), `schedule/{slots,fan-out}.ts`, `schedule/slots.test.ts`, `queues.ts`,
  `weekly/weekly-summary-store.ts`, `scripts/schedule-{preview,simulate,test-users}.ts` (+test).
- api: `me/profile.service.ts`, `me/profile-body.pipe.ts` (+test), `me/profile.controller.ts` (chú thích),
  `today/{intensity-week,recommend-input,metric-tiles}.test.ts`, `openapi.json`.
- web (chỉ test): `app/toi/health-profile-copy.test.ts`, `app/toi/health-profile-form.test.ts`.

## Hợp đồng cho frontend

Từ `@kinetiq/contracts`:

```ts
// Hồ sơ: GET /api/me/profile trả Profile; PUT nhận UpdateProfileRequest (mọi trường tuỳ chọn, ít nhất một) và trả Profile
Profile = {
  birthYear, sex, sleepNeedBaseMin, heightCm, smokingStatus, smokingQuitYear,   // như cũ
  weeklyIntensityGoalMin: number | null,          // số nguyên 30–1500; null = dùng 150
  trainingGoal: "maintain" | "improve" | "biohack",   // mặc định "maintain"
  morningTime: string,                            // "HH:MM" 00:00–23:59, mặc định "06:25" (lưu ở notification_prefs)
}
// Hằng: WEEKLY_INTENSITY_GOAL_RANGE {min:30,max:1500}, DEFAULT_WEEKLY_INTENSITY_GOAL_MIN 150,
// TRAINING_GOALS, DEFAULT_TRAINING_GOAL, DEFAULT_MORNING_TIME "06:25", MorningTimeSchema, TrainingGoalSchema.
// Nhãn tiếng Việt: TRAINING_GOAL_LABELS từ @kinetiq/scoring (Duy trì / Tăng cường / Biohacking).

HrZoneMinutes = { z1, z2, z3, z4, z5 }            // phút, số nguyên ≥ 0
IntensityWeek = { weekStart, goalMin, doneMin, remainingMin, zones?: HrZoneMinutes }
ZoneGuidance = {
  goal: TrainingGoal,
  targetPct: { easy, tempo, hard },               // 0–100
  actualPct: { easy, tempo, hard } | null,        // null khi tuần chưa có phút
  focusZone: 1 | 2 | 3 | 4 | 5,
  reason: "recovery" | "load_high" | "yellow" | "base_deficit" | "tempo_deficit" | "hard_deficit" | "balanced",
}
RecommendationFacts.intensityWeek (có zones), RecommendationFacts.zoneGuidance?: ZoneGuidance | null
EveningSummary.hrZones?: HrZoneMinutes | null; EveningSummary.activities[].hrZones?: HrZoneMinutes | null
WeeklySummary.intensityWeek (có zones), WeeklySummary.zoneGuidance?: ZoneGuidance | null
```

Lỗi 400 `VALIDATION_FAILED` của PUT, `details[].path` theo trường:
- `weeklyIntensityGoalMin`: "Mục tiêu phút cường độ phải là số nguyên từ 30 đến 1.500 phút mỗi tuần."
- `trainingGoal`: "Hãy chọn Duy trì, Tăng cường hoặc Biohacking."
- `morningTime`: "Giờ buổi sáng phải có dạng HH:MM, ví dụ 06:25."

Dòng cũ thiếu `zones`, `hrZones`, `zoneGuidance` vẫn parse; web ẩn phần đó khi thiếu.

## Kiểm thử

- `pnpm -r typecheck`: sạch. `pnpm -r lint`: 0 lỗi, 1 cảnh báo có sẵn ở `apps/web/src/components/garmin/garmin-key-form.tsx`
  (tệp không đụng tới).
- `pnpm -r test`: contracts 109, db 21, scoring 274, agent 33, worker 97, api 297, web 611, sources 40 đều qua.
- Test mới: `zone-guidance.test.ts` (20, phủ mọi `reason`, hoà, biohack vùng 5, lỗi đầu vào, câu sáng/tuần), kê bài theo
  vùng trọng tâm, `buildIntensityWeek` theo giây vùng thật, `slots.test.ts` (giờ 06:25 không lùi, bắt kịp 15 phút,
  qua nửa đêm), pipe hồ sơ (biên 30/1.500, số lẻ, chuỗi, giờ sai dạng, nhiều lỗi cùng lúc).
- `recommend:demo`: 89 ca, 0 FAIL.

## Dữ liệu thật

Sao lưu trước migration: `/private/tmp/claude-501/s/994028678954/scratchpad/kinetiq-before-0025.dump` (880.748 byte).
Migration 0025 đã chạy trên DB local; `list_sync_targets()` trả `06:25:00` cho người dùng thật.

`weekly:run --week 2026-12-07`:

```
Phút cường độ 122/150 (còn 28)
Theo vùng tim: Z1 80 · Z2 54 · Z3 36 · Z4 25 · Z5 7 phút
Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%
```

Khuyến nghị sáng (đọc, không ghi) 12/12, dải xanh:

```
Đi bộ 60–75 phút vùng 2 (119–138 nhịp/phút) để xây nền hiếu khí
Còn thiếu 48 phút cường độ để đạt 150 phút tuần này: thêm 1 buổi vùng 2 × 50 phút
Mục tiêu Duy trì: vùng 1–2 tuần này 67%, cần 75%; hôm nay ưu tiên vùng 2
```

Tổng kết tối 07/12: `hrZones {z1 8, z2 21, z3 17, z4 14, z5 7}`, buổi Boxing 18:24 cùng số. `advice:run --date
2026-12-16` chạy thành công (chưa có giấc ngủ đêm qua nên bản tập vừa sức). PUT/GET hồ sơ kiểm trên DB thật trong
transaction đã huỷ: ghi `180 / biohack / 06:40`, đọc lại đúng, không xếp job tính lại, DB không còn dòng nào sau đó.

## Lệch so với plan

- Không tăng `ALGO_VERSION` (1.8.0): khuyến nghị tính khi đọc, không lưu trong `scores`; ghi ở changelog đặc tả.
- Phút cường độ = phút vùng 2–5, không nhân đôi phút mạnh như Garmin; mục tiêu mặc định 150 thay 300 của Garmin.
- Buổi có một phần vùng null/âm tính phần đó 0 (cùng quy ước Strain); buổi thiếu hết vùng bị bỏ.
- Hướng dẫn vùng của tổng kết tuần chỉ theo phân bố (không xét dải, ACWR, driver).
- Câu tuần dùng nhãn `Z1–Z2`, `Z3`, `Z5` (không phải "vùng 1–2") để mọi số trong tin đều nằm trong summary.
- Nhóm đã đủ tỷ lệ nhưng thiếu phút (đầu tuần, ví dụ 100% nhẹ) nói "chưa đủ 75% số phút mục tiêu tuần" thay cho
  "100%, cần 75%" vốn khó hiểu.
- `write-advice.ts` (LLM) không đổi: dòng vùng là dòng luật nên bộ kiểm số cho qua số của nó.
- Lịch sáng: lượt đồng bộ chạy đúng `morning_time`, job khuyến nghị xếp ngay sau; mốc bắt kịp 15 phút.
- Mã người dùng thử của `schedule-test-users` đổi theo giờ mới (0625/0700/0600).
- `daily_metrics.intensity_minutes_*` vẫn được đồng bộ và lưu (Tuổi Kinetiq dùng), chỉ khuyến nghị thôi đọc.

## Câu hỏi còn mở

- Không có.
