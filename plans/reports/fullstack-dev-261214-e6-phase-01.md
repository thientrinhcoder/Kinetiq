# Báo cáo: hợp đồng và database của Nhật ký hằng ngày

Ngày 14/12/2026, nhánh `feat/e6-daily-journal`. Trạng thái: xong.

## Đã làm

- Hợp đồng Zod `packages/contracts/src/journal.ts` (export qua `index.ts`), mỗi schema có `.meta({ id })`.
- Ba bảng `journal_items`, `journal_days`, `journal_entries` và hai cột `notification_prefs.journal_reminder_time`
  (mặc định `22:00`), `journal_auto_prompt` (mặc định `true`) trong `packages/db/src/schema/health.ts`; `healthSchema`
  nay có 23 bảng.
- Migration `packages/db/drizzle/0022_journal.sql` (sinh bằng `drizzle-kit generate --name journal`, thêm header tiếng
  Việt có dòng "Lùi lại:" và khối RLS ENABLE + FORCE, bốn policy như 0014) cùng `meta/0022_snapshot.json`, `_journal.json`.
- Hàm `packages/db/src/journal.ts` (export qua `index.ts`).
- `docs/database-schema.md`: số bảng 23, ba dòng bảng mới, chi tiết cột, `notification_prefs`, đoạn RLS, dòng migration 0022.

## Tên export (các phase khác dựa vào)

`@kinetiq/contracts`:
- Hằng: `JOURNAL_LIMITS` (`nameMax` 40, `noteMax` 500, `itemsMax` 60, `amountMax` 100000, `scaleMin` 1, `scaleMax` 5,
  `backfillDaysMax` 60), `JOURNAL_UNIT_LABELS`, `JOURNAL_AMOUNT_KINDS` (`dose`, `quantity`), `DEFAULT_JOURNAL_SETTINGS`
  (`{ reminderTime: "22:00", autoPrompt: true }`); hàm `isJournalAmountKind(kind)`.
- Schema (kèm type cùng tên bỏ hậu tố `Schema`): `JournalCategorySchema`, `JournalItemKindSchema`, `JournalUnitSchema`,
  `JournalItemSchema`, `JournalItemListResponseSchema` (`{ items }`), `CreateJournalItemRequestSchema`,
  `UpdateJournalItemRequestSchema`, `ReorderJournalItemsRequestSchema` (`{ ids }`), `JournalEntrySchema` (entry đã lưu,
  đủ bốn trường nullable), `JournalEntryInputSchema` (entry gửi lên, bốn trường tuỳ chọn), `JournalDayStatusSchema`,
  `JournalDaySchema`, `JournalDayListResponseSchema` (`{ days }`), `PutJournalDayRequestSchema` (`{ entries }`),
  `JournalTimeOfDaySchema` (`HH:MM`), `JournalSettingsSchema`, `PutJournalSettingsRequestSchema`, `JournalPromptSchema`
  (`{ kind: "evening" | "backfill", date } | null`).

`@kinetiq/db`:
- Bảng: `journalItems`, `journalDays`, `journalEntries`; cột mới `notificationPrefs.journalReminderTime`,
  `notificationPrefs.journalAutoPrompt`.
- Hằng lược đồ: `journalCategories`, `journalItemKinds`, `journalUnits`, `journalDayStatuses` (`filled`, `skipped`),
  `journalLimits`; type `JournalCategoryValue`, `JournalItemKindValue`, `JournalUnitValue`, `JournalDayStatusValue`.
- `JOURNAL_PRESETS` (21 mục, type `JournalPreset`), `JOURNAL_SICK_KEY` (`"sick"`).
- `ensureJournalPresets(tx: UserTransaction, userId: string): Promise<number>` (trả số mục vừa chèn).
- `readSickDates(tx: UserTransaction, userId: string, from: string, to: string): Promise<Set<string>>`.
- `default_amount`, `amount` là `numeric(10,2)` đọc ra kiểu `number` (Drizzle `mode: "number"`).

## Quyết định khi hiện thực

- `UpdateJournalItemRequestSchema` là partial strict của nhóm, kiểu, tên, liều, đơn vị, bật, riêng tư (theo route PATCH
  của phase 2); không có `archived` hay `sortOrder`. Ràng buộc kiểu với liều chỉ kiểm được ở create; ở PATCH, API kiểm trên
  mục sau khi gộp (CHECK `journal_items_kind_amount_check` chặn ở DB).
- `CreateJournalItemRequestSchema`: `dose`, `quantity` bắt buộc `unit`; kiểu khác cấm liều và đơn vị.
- Ràng buộc DB thêm ngoài phase file: khoá ngoại ghép `(user_id, item_id)` → `journal_items (user_id, id)` để entry chỉ
  trỏ mục của chính người đó; CHECK mục có sẵn không lưu trữ được (`journal_items_preset_archive_check`, phủ luật `sick`);
  CHECK tên 1–40 ký tự; chỉ mục `(user_id, item_id, date)` cho truy vấn theo mục (§10.7, `readSickDates`).

## DB thử và lệnh đã chạy

- Sao lưu DB thật: `data/db-backups/kinetiq-261214-pre-journal.dump` ở checkout chính, 654.231 byte. DB `kinetiq` không
  migrate (vẫn 22 migration).
- DB thử `kinetiq_e6_journal` trên Postgres 127.0.0.1:5433. Biến: `KINETIQ_DATABASE_OWNER_URL` (cho `db:setup`, `migrate`)
  và `KINETIQ_DATABASE_URL` (role `kinetiq_app`, cho `rls:check`), lấy từ `.env` và `apps/api/.env` của checkout chính rồi đổi
  tên database; kèm `KINETIQ_DATABASE_ADMIN_URL` và mật khẩu role từ `.env`.

| Lệnh | Kết quả |
|---|---|
| `pnpm --filter @kinetiq/db db:setup` (DB thử) | đạt |
| `pnpm --filter @kinetiq/db migrate` (DB thử, 0000–0022) | đạt |
| `pnpm --filter @kinetiq/db rls:check` (DB thử) | đạt, 23 bảng |
| Smoke tạm bằng role `kinetiq_app` (đã xoá file): chèn 21 mục, gọi lại chèn 0, giữ liều đã sửa, `readSickDates`, `numeric` đọc 25.5, người khác đọc 0 dòng, lưu trữ `sick` bị CHECK chặn, xoá ngày cascade entry | đạt |
| `pnpm --filter @kinetiq/contracts test` | đạt (82 qua, 284 todo) |
| `pnpm --filter @kinetiq/contracts typecheck`, `lint` | đạt |
| `pnpm --filter @kinetiq/db test` | đạt (17 qua, 345 todo) |
| `pnpm --filter @kinetiq/db typecheck`, `lint` | đạt |
| `pnpm -r typecheck` | đạt sau khi build `dist` của contracts, scoring, db, sources trong worktree (worktree mới chưa có `dist`; `scoring` và `web` đọc type từ `dist`) |

## Câu hỏi còn mở

- Plan mục 9 nói "RLS đã chỉ cho chủ đọc", nhưng mẫu 0014 được chỉ định cho Admin (chủ gia đình) đọc mọi dòng. Đã làm
  đúng mẫu 0014 (`rls:check` cũng đòi đủ bốn policy chung). Nếu nhật ký riêng tư phải ẩn cả với Admin thì cần policy
  SELECT riêng cho ba bảng này, đó là quyết định của PO.
