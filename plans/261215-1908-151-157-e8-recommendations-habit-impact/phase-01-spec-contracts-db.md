---
phase: 1
title: "Spec, hợp đồng, migration"
status: completed
priority: P1
effort: "1 ngày"
dependencies: []
---

# Phase 1: Spec, hợp đồng, migration (nền của #152–#162)

## Goal
Ghi quyết định PO (mục A–D của [plan](./plan.md)) vào Spec và tài liệu, rồi tạo hợp đồng Zod và bảng mới, để các phase sau làm
song song trên cùng một kiểu dữ liệu. Phase này không viết luật hay UI.

## Files (chỉ phase này được sửa)
- Modify: `docs/health-metrics-formula-spec.md`:
  - §9: thêm `rhr_very_high`, `spo2_low`.
  - §10.1 mục 3: trỏ tới bảng quy tắc an toàn.
  - §10.7: bổ sung mục B.
  - §10.8 mới: khung giờ, mục C.
  - §10.9 mới: hồ sơ an toàn, mục A, ghi "cần người chuyên môn y tế duyệt".
  - §10.10 mới: tổng kết tuần, mục D.
  - Changelog: PATCH tài liệu.
  - `ALGO_VERSION` không đổi vì điểm không đổi; lý do ghi theo §12.1.
- Modify: `docs/database-schema.md` (bốn bảng, một cột).
- Create: `packages/contracts/src/advice.ts` + `advice.test.ts`; Modify: `packages/contracts/src/index.ts`,
  `packages/contracts/src/today.ts` (thêm `advice: DayAdviceSchema.nullable().optional()` vào phản hồi Today, không đổi
  `recommendation`).
- Create: `packages/contracts/src/habit-impact.ts`, `weekly-summary.ts`, `agent-profile.ts` + test.
- Modify: `packages/db/src/schema/health.ts` (bảng `agentProfiles`, `recommendations`, `weeklySummaries`, `proactiveAlerts`;
  cột `notification_prefs.weekly_summary_time`; thêm vào `healthSchema`), `packages/db/src/schema/health.test.ts`.
- Create: `packages/db/drizzle/0023_e8_advice.sql` (sinh bằng `db:generate`, thêm khối RLS theo mẫu 0022, comment cách lùi).
- Create: khung gói `packages/agent/` (`package.json` tên `@kinetiq/agent`, `tsconfig*.json`, `src/index.ts`, `vitest.config.ts`,
  thư mục rỗng `src/daily/`, `src/weekly/`, `src/messages/`). Thêm `@anthropic-ai/sdk` vào dependency. Đăng ký trong workspace.
- Modify: `apps/api/src/scripts/isolation-rules.ts`, `isolation-fixtures.ts` (bốn bảng mới).
- Modify: `apps/api/.env.example` (`ADVICE_MODEL`, ghi rõ trống khoá thì dùng bản luật).

## Hợp đồng (`packages/contracts/src/advice.ts`)
```ts
AdviceWindow = "morning" | "training" | "evening"
AdviceSectionKind = "training" | "nutrition" | "sleep" | "recovery" | "stress" | "habits"
AdviceFigure = { label: string; value: number; unit: string | null; display: string }   // display theo định dạng VN: "58 ms", "7g12p"
AdviceSection = { kind; title: string; lines: string[] (1–4); reason: { text: string; figures: AdviceFigure[] (≥1) } }
TrainingPrescription = {
  sport: string | null; label: string;                         // "Đạp xe"
  durationMin: { min: number; max: number };
  intensity: { mode: "hr"; zone: 1..5; bpm: { min; max } } | { mode: "rpe"; zone: 1..5; rpe: { min; max }; talkTest: boolean };
  targetStrain: { min: number | null; max: number } | null;    // null khi under_18
  strainSoFar: number | null;                                  // chỉ khung training
}
SafetyApplied = { code: "hr_medication" | "condition_cardio" | "condition_diabetes" | "condition_asthma" | "pregnancy" | "under_18" | `injury_${area}`; note: string }
EveningSummary = { strain: { value; target } ; steps; intensityWeek; stressAvg; energyNow; activities: [{ label, durationMin, strain }]; journal: "filled" | "skipped" | "missing"; bedtime: string | null; figures: AdviceFigure[] }
DayAdvice = {
  date; window: AdviceWindow; availableWindows: AdviceWindow[]; source: "rules" | "llm"; generatedAt; algoVersion;
  headline: string; alerts: RecommendationAlert[] (+ mã mới); safety: SafetyApplied[];
  sections: AdviceSection[];                // morning: 6 phần theo thứ tự cố định; training: 1 phần; evening: []
  prescription: TrainingPrescription | null;
  summary: EveningSummary | null;           // chỉ evening
}
```
`refine`: morning thì đủ sáu `kind` đúng thứ tự Hoạt động, Dinh dưỡng, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen. Training thì
một phần `training`. Evening thì `summary` khác null.
Thêm `rhr_very_high`, `spo2_low` vào enum `RecommendationAlert.code` (thêm giá trị là tương thích ngược).

Các hợp đồng khác:
- `habit-impact.ts`: `HabitImpact = { itemId, name, category, withCount, withoutCount, metrics: { recovery | hrv | sleep: { status: "insufficient" | "unclear" | "clear"; delta?: number; ci95?: [number, number]; unit } }, sentence: string | null }`.
  Phản hồi `{ windowDays: 90, from, to, items: HabitImpact[] }`.
- `weekly-summary.ts`: `WeeklySummary = { weekStart, weekEnd, generatedAt, averages {recovery, sleep, hrv} × {thisWeek, lastWeek}, strainTotal, intensityWeek, journalDaysFilled, habits: HabitImpact[] (≤2, clear), alerts: [{ code, dates[] }], messageText }`.
- `agent-profile.ts`: các trường như mục A, cùng `updatedAt`. Body PUT có Zod: `note` ≤ 80 ký tự; `pregnant` bị từ chối khi giới tính là nam.

## Bảng (RLS ENABLE + FORCE, bốn policy như 0022)
- `agent_profiles(user_id pk fk, hr_medication text default 'none' check, conditions text[] default '{}' check ⊆ danh mục, injuries jsonb default '[]', pregnant boolean default false, timestamps)`.
- `recommendations(user_id, date, window text check = 'morning', source text check in ('rules','llm'), model text null, payload jsonb, facts jsonb, algo_version text, generated_at, pk (user_id, date, window))`.
- `weekly_summaries(user_id, week_start date, payload jsonb, message_text text, generated_at, pk (user_id, week_start))`.
- `proactive_alerts(user_id, date, code text, payload jsonb, message_text text, created_at, pk (user_id, date, code))`.
- `notification_prefs.weekly_summary_time time not null default '21:00'`.

## Steps
- [x] 1. Viết `it.todo` cho từng schema (ca thường, biên, lỗi), ví dụ:
   - `it.todo("morning thiếu phần stress thì schema từ chối")`
   - `it.todo("intensity rpe không có bpm")`
   - `it.todo("injuries note 81 ký tự bị từ chối")`
- [x] 2. Viết Spec và tài liệu. Viết hợp đồng, schema DB, sinh migration, thêm khối RLS.
- [x] 3. Sao lưu DB thật trước khi áp migration (chỉ áp trên DB thử ở phase này):
   `docker exec kinetiq-postgres pg_dump -U postgres -Fc kinetiq > data/db-backups/kinetiq-261215-pre-0023.dump`.
- [x] 4. Tạo DB thử `kinetiq_e8_base`, chạy `migrate`, `rls:check`, rồi `isolation:check` (fixture bốn bảng mới).
- [x] 5. Chạy `pnpm -r typecheck test lint build`, rồi commit.

## Kịch bản manual test
| Mã | Ca | Mong đợi |
|---|---|---|
| MT-E8-DB-01 | `rls:check` trên `kinetiq_e8_base` | 4 bảng mới có ENABLE + FORCE + 4 policy |
| MT-E8-DB-02 | Ghi `agent_profiles.conditions = '{flu}'` bằng psql | CHECK từ chối |
| MT-E8-DB-03 | Người A `select * from recommendations` khi chỉ người B có dòng | 0 dòng |

## Trạng thái
Xong 15/12/2026. DB thử `kinetiq_e8_base` (migrate 0000–0023, `rls:check` đạt 27 bảng, `isolation:check` 239/239);
DB thật `kinetiq` chưa migrate, đã sao lưu ở `data/db-backups/kinetiq-261215-pre-0023.dump` của checkout chính.
Tên export, lệnh đã chạy và quyết định nhỏ: [báo cáo](../reports/fullstack-dev-261215-e8-phase-01.md).

## Tiêu chí xong
- Hợp đồng export từ `@kinetiq/contracts`.
- Migration 0023 chạy sạch trên DB thử. `isolation:check` xanh với bốn bảng mới.
- Spec có §10.8–§10.10.
