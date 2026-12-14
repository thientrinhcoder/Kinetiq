---
phase: 1
title: "Hợp đồng và database"
status: completed
priority: P1
effort: "1 ngày"
dependencies: []
---

# Phase 1: Hợp đồng và database

## Goal
Có hợp đồng Zod, bảng, RLS, bộ mục có sẵn và hàm đọc ngày ốm để các phase 2–5 chạy song song mà không đụng file của nhau.

## Files (chỉ phase này được sửa)
- Create: `packages/contracts/src/journal.ts`; Modify: `packages/contracts/src/index.ts` (export).
- Modify: `packages/db/src/schema/health.ts` (ba bảng mới, hai cột mới trong `notification_prefs`, thêm vào `healthSchema`).
- Create: `packages/db/drizzle/0022_journal.sql` cùng `meta/0022_snapshot.json`, `meta/_journal.json` (sinh bằng `db:generate`, rồi thêm phần RLS và header tiếng Việt có dòng "Lùi lại:").
- Create: `packages/db/src/journal.ts` (+ `journal.test.ts`); Modify: `packages/db/src/index.ts`.
- Modify: `docs/database-schema.md` (bảng cá nhân, số bảng, chi tiết ba bảng, RLS, dòng migration 0022).

## Hợp đồng (`journal.ts`)
- Enum `JournalCategorySchema` (`supplement | activity | tracking`), `JournalItemKindSchema` (`check | dose | quantity | scale | note`),
  `JournalUnitSchema` (`mg g mcg IU ml vien goi tach kcal`), `JOURNAL_UNIT_LABELS` (`vien` → "viên", `goi` → "gói", `tach` → "tách").
- `JournalItemSchema`: `id` (uuid), `key` (string | null), `name`, `category`, `kind`, `defaultAmount` (number | null), `unit` (| null),
  `enabled`, `isPrivate`, `sortOrder`, `archived` (boolean).
- `CreateJournalItemRequestSchema` (strict), `UpdateJournalItemRequestSchema` (strict, partial), `ReorderJournalItemsRequestSchema` (`ids: uuid[]`).
- `JournalEntrySchema`: `itemId`, `amount` (| null), `unit` (| null), `value` (1–5 | null), `text` (≤ 500 | null).
- `JournalDayStatusSchema` (`empty | filled | skipped`), `JournalDaySchema`: `date`, `status`, `entries`.
- `PutJournalDayRequestSchema` (strict): `entries` (mỗi `itemId` một lần, refine theo kiểu mục làm ở API).
- `JournalSettingsSchema`: `reminderTime` (`HH:MM`), `autoPrompt`.
- `JournalPromptSchema`: `{ kind: "evening" | "backfill", date } | null`; `JournalDayListResponseSchema` cho lịch sử.
- `JOURNAL_LIMITS` (tên 40, ghi chú 500, 60 mục, liều tối đa 100000, lùi tối đa 60 ngày).
- Mỗi schema có `.meta({ id })` như `body-measurements.ts`.

## Database
- `journal_items(id uuid pk, user_id fk cascade, key text null, name, category, kind, default_amount numeric(10,2) null, unit null,
  enabled bool, is_private bool, sort_order int, archived_at timestamptz null, timestamps)`; unique `(user_id, key)`; check nhóm, kiểu, đơn vị,
  `default_amount > 0`; kiểu `check`/`scale`/`note` thì `default_amount` và `unit` null.
- `journal_days(user_id, date, status 'filled'|'skipped', timestamps)` khoá chính `(user_id, date)`.
- `journal_entries(user_id, date, item_id fk journal_items, amount numeric(10,2) null, unit null, value smallint null check 1–5, text null check ≤ 500, timestamps)`
  khoá chính `(user_id, date, item_id)`; fk `(user_id, date)` → `journal_days` on delete cascade. Có dòng nghĩa là "có".
- `notification_prefs`: thêm `journal_reminder_time time default '22:00'`, `journal_auto_prompt boolean default true`.
- RLS: `ENABLE` + `FORCE`, bốn policy như `0014_metric_detail_tables.sql` cho cả ba bảng.

## `packages/db/src/journal.ts`
- `JOURNAL_PRESETS`: đúng bảng trong plan.md mục 3.
- `ensureJournalPresets(tx, userId)`: chèn mục có sẵn còn thiếu (`on conflict (user_id, key) do nothing`), giữ nguyên mục người dùng đã sửa.
- `readSickDates(tx, userId, from, to): Promise<Set<string>>`: các ngày có dòng entry của mục `key = 'sick'`.

## Steps
- [x] 1. Sao lưu DB local: `docker exec kinetiq-postgres pg_dump -U postgres -Fc kinetiq > data/db-backups/kinetiq-261214-pre-journal.dump` (ở checkout chính).
- [x] 2. Viết test case (`it.todo`) cho contracts, schema (`health.test.ts`), `journal.ts`.
- [x] 3. Hiện thực, `pnpm --filter @kinetiq/db db:generate`, thêm RLS vào SQL, `migrate` trên DB thử của worktree, `rls:check`.
- [x] 4. Cập nhật `docs/database-schema.md`.

## Trạng thái
Xong 14/12/2026. DB thử `kinetiq_e6_journal` (migrate 0000–0022, `rls:check` đạt 23 bảng); DB thật `kinetiq` chưa migrate.
Tên export và lệnh đã chạy: [báo cáo](../reports/fullstack-dev-261214-e6-phase-01.md).

## Verification
- `pnpm --filter @kinetiq/contracts test typecheck`, `pnpm --filter @kinetiq/db test typecheck rls:check`.
