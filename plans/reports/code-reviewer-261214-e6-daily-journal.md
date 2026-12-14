# Rà soát mã: E6 Nhật ký hằng ngày (`feat/e6-daily-journal`)

## Kết luận

**Chưa nên gộp ngay.** Có 1 lỗi High: lưu lại một ngày cũ làm mất âm thầm entry của mục riêng đã lưu trữ, trái quyết
định PO số 4 ("lịch sử giữ nguyên"). Ngoài ra có 5 lỗi Medium: giờ nhắc không được kiểm ở API, liều rất nhỏ làm API
trả 500, tấm nhắc giữ dữ liệu của phiên trước khi đổi người dùng, nền nhịp nghỉ của Căng thẳng chưa bỏ ngày ốm, và RLS
vẫn cho admin đọc nhật ký của người khác. Phần cách ly người dùng ở API đã chặt: mọi truy vấn đều lọc theo
`session.user.id`, khoá ngoại ghép theo `user_id`, thân strict chặn `userId`. Giao dịch kèm rollback khi xếp job tính
lại điểm lỗi là đúng. Phần ốm vào điểm nhất quán giữa `score-day`, `full-baseline`, `recovery-baselines` và
`recommend-input`; không có nhật ký thì kết quả không đổi.

Phạm vi: `git diff origin/main...feat/e6-daily-journal`, 106 tệp. `main` ở máy đang cũ hơn `origin/main` (thiếu PR #276),
nên diff theo `main` lẫn cả phần số đo cơ thể đã gộp; phần đó không nằm trong lần rà này.

Đã chạy: `typecheck` của contracts, db, scoring, api, worker, web đều đạt. Test đều đạt: contracts 83, scoring 195,
api (`src/me`, `src/today`, `src/metrics`) 241, web `components/journal` 45. `lint` không có lỗi (1 cảnh báo có từ
trước ở `garmin-key-form.tsx`). Không gọi API hay DB đang chạy.

## High

### H1. Lưu lại một ngày cũ xoá entry của mục riêng đã lưu trữ, và không ghi lại được

- `apps/api/src/me/journal-days.service.ts:174`: khi PUT, chỉ nhận mục có `isNull(archivedAt)`.
- `apps/api/src/me/journal-days.service.ts:193`: xoá **mọi** entry của ngày rồi ghi lại.
- `apps/api/src/me/journal-items.service.ts:197`: `GET /items` không trả mục đã lưu trữ.
- `apps/web/src/components/journal/journal-logic.ts:153`: `visibleFormItems` bỏ mục `archived`.

**Kịch bản:** người dùng tạo mục riêng "Collagen", ghi ngày 10/12, rồi "xoá" (lưu trữ) mục này ngày 13/12. Sau đó họ mở
10/12 từ lịch sử, sửa liều Magie và bấm **Lưu thay đổi**. Form không có Collagen nên request không gửi mục đó. API xoá
mọi entry của 10/12, nên entry Collagen mất vĩnh viễn. Gửi lại cũng không được vì mục đã lưu trữ thì trả 400
`JOURNAL_ENTRY_ITEM_MESSAGE`. Như vậy trái quyết định PO số 4 và chú thích của chính `archive()` ("entry cũ giữ nguyên").
Dữ liệu này cũng là đầu vào §10.7 của E8.

**Cách sửa (phía server, không đổi hợp đồng):** chỉ thay entry của mục chưa lưu trữ.
```ts
await tx.delete(journalEntries).where(and(
  eq(journalEntries.userId, userId), eq(journalEntries.date, date),
  notInArray(journalEntries.itemId,
    tx.select({ id: journalItems.id }).from(journalItems)
      .where(and(eq(journalItems.userId, userId), isNotNull(journalItems.archivedAt)))),
));
```
Ghi rõ quy tắc này vào docstring của `PutJournalDayRequestSchema`. Thêm test service: ngày có entry của mục đã lưu trữ,
PUT không có mục đó thì entry vẫn còn.

## Medium

### M1. API nhận giờ nhắc ngoài 18:00–23:30 và không theo bước 15 phút

`packages/contracts/src/journal.ts:218-229`: `JournalTimeOfDaySchema` nhận mọi giờ từ 00:00 tới 23:59, còn
`PutJournalSettingsRequestSchema` không có ràng buộc nào thêm. Chỉ web giới hạn
(`apps/web/src/components/journal/journal-catalog-logic.ts:190-207`). Quyết định PO số 11 chốt khoảng 18:00–23:30,
bước 15 phút.

**Kịch bản:** một client khác (E7 Telegram, script) gửi `"05:00"`. Từ 05:00, `journalPrompt`
(`apps/api/src/me/journal-prompt.ts:60`) tự hiện form tối cho hôm nay, và thẻ điền bù chỉ còn khung 04:00–05:00. Gửi
`"01:00"` thì cả ngày thành khung điền bù.

**Cách sửa:** thêm `.refine` vào `PutJournalSettingsRequestSchema`: phút trong ngày nằm trong [1080, 1410] và chia hết
cho 15. Để schema đọc (`JournalSettingsSchema`) lỏng hơn, để dòng cũ không gây 500. Có thể thêm CHECK ở DB.

### M2. Liều hoặc số lượng nhỏ hơn 0,005 qua được Zod nhưng DB từ chối, API trả 500 `INTERNAL`

`packages/contracts/src/journal.ts:65` có `z.number().positive()`. Cột là `numeric(10,2)` (`health.ts`
`journalAmount`). Postgres làm tròn 0,004 thành 0,00 trước khi kiểm, nên CHECK `amount > 0`
(`0022_journal.sql:30,57`) báo lỗi 23514. `api-exception.filter.ts` đổi lỗi lạ thành 500. Lỗi này xảy ra ở
`PUT /days/:date` (`entries[].amount`), `POST /items` và `PATCH /items/:id` (`defaultAmount`). Web không bị vì đã làm
tròn trước (`journal-logic.ts:224-233`). Lỗi chỉ lộ ở ranh giới API.

**Cách sửa:** `AmountSchema = z.number().min(0.01).max(JOURNAL_LIMITS.amountMax)`. Cách khác là refine
`Math.round(v * 100) / 100 > 0`. Câu lỗi tiếng Việt đã có sẵn trong `JOURNAL_FIELD_MESSAGES.amount`.

### M3. Tấm nhắc giữ dữ liệu của phiên cũ khi đổi người dùng mà không tải lại trang

`apps/web/src/components/journal/journal-prompt-host.tsx:69,78,88-91,171`: state `open` (danh mục, ngày) không bị xoá
khi phiên đổi. Khi phiên hết hạn, host `return null` nhưng vẫn giữ `open`. Người dùng mới đăng nhập thì `check()` thoát
sớm vì `current && !readStorage(...)`. Sau đó tấm được dựng lại với `open` cũ.

**Kịch bản:** đây là app gia đình dùng chung máy. 22:10 tấm của chồng tự mở, rồi PWA nằm ở nền qua đêm. Sáng ra phiên hết
hạn (`refresh` khi quay lại app trả `anonymous`) và vợ đăng nhập trên cùng máy. Tấm hiện danh mục của chồng, gồm tên
mục riêng và liều mặc định. Lưu thì nhận 400 với từng mục.

**Cách sửa:** khoá state theo `session.user.id`: thêm `useEffect` reset `open`, `notice`, `problem` khi id đổi hoặc phiên
không còn `authenticated`. Đặt `dataSource` useMemo theo id người dùng.

### M4. Nền nhịp nghỉ của Căng thẳng và Năng lượng tự tính chưa bỏ ngày ốm

`apps/worker/src/derived/derived-store.ts:196` và `apps/worker/src/derived/derived-compute.ts:216` dựng `μ_rhr` từ mọi
ngày có `resting_hr_bpm`, không đọc `readSickDates`. Spec §16 (`docs/health-metrics-formula-spec.md`, mục 16, công thức
`x(t)`) ghi `μ_rhr: nền nhịp nghỉ 28 ngày (2.2)`, và 2.2 từ 1.8.0 bỏ ngày ốm. Bốn chỗ khác đã bỏ ngày ốm: `score-day`,
`full-baseline`, `recovery-baselines`, `recommend-input`. Đổi mục ốm cũng không xếp tính lại `derived_days`.

**Hậu quả:** sau một đợt ốm (nhịp nghỉ cao), nền nhịp nghỉ của Căng thẳng bị kéo lên. Căng thẳng 28 ngày sau đó lệch
khỏi Spec. Sẵn sàng tập đọc Căng thẳng hôm qua nên cũng lệch theo.

**Cách sửa:** `derived-store` gọi `readSickDates(tx, userId, from, to)` rồi lọc `restingRows`. Nếu PO muốn giữ ngoại lệ
thì ghi rõ ở §16 và trong changelog 1.8.0. Xem câu hỏi Q3.

### M5. RLS cho admin đọc nhật ký của mọi người, kể cả mục riêng tư

`packages/db/drizzle/0022_journal.sql:80-82` có policy SELECT `user_id = app_user_id() OR app_role() = 'admin'`.
Session của admin chạy với `app.role = 'admin'` (`apps/api/src/database/user-context.service.ts:28`). Quyết định PO số
9 trong `plan.md` lại ghi "RLS đã chỉ cho chủ đọc".

Hiện chưa có đường lộ: mọi truy vấn đều lọc `userId` (đã kiểm `journal-days.service.ts`, `journal-items.service.ts`,
`readSickDates`). Nhưng DB không còn là lớp chặn cuối cho `is_private` (Rượu bia, Quan hệ tình dục, Ghi chú). Code
E7/E8/E9 chỉ cần quên một điều kiện `where` là lộ.

**Cách sửa:** chỉ cho chủ đọc ba bảng nhật ký, vì không có đường admin nào cần đọc. Nếu 0022 chưa chạy trên DB thật thì
sửa ngay trong 0022. Nếu đã chạy thì thêm 0023 (`DROP POLICY … ; CREATE POLICY … USING (user_id = app_user_id())`),
cập nhật `docs/database-schema.md` và thêm một ca vào `isolation:check` với tài khoản admin.

## Low

- **L1. `skip` chạy song song với `put` trả trạng thái sai.** `journal-days.service.ts:206-219`: khi ngày chưa có dòng,
  `select … for update` không khoá được gì. Nếu PUT chèn `filled` cùng lúc thì `insert … onConflictDoNothing()` không
  làm gì, nhưng API vẫn trả `skipped`. Sửa: dùng `returning()`. Không có dòng trả về thì đọc lại bằng `readDay` và trả
  409 nếu ngày là `filled`.
- **L2. PATCH đổi kiểu mục chạy song song với PUT có thể lưu entry sai kiểu.** `journal-items.service.ts:119-128`
  khoá mục bằng `FOR UPDATE`. `journal-days.service.ts:165-175` đọc mục mà không khoá, kiểm theo kiểu cũ, rồi bị khoá
  ngoại chặn tới khi PATCH commit, sau đó chèn entry `check` cho một mục đã thành `note`. Sửa: thêm `.for("share")` vào
  truy vấn mục trong `put`.
- **L3. Ghi ốm cho ngày cũ hơn 28 ngày không tính lại nền của các ngày gần đây.** `journal-days.service.ts:322`: cửa sổ
  ghi là 60 ngày, nhưng chỉ xếp tính lại khi D nằm trong 28 ngày gần nhất. Nếu D cách 40 ngày thì nền của D+1…D+28
  (12 ngày cuối của khoảng này nằm trong 28 ngày gần nhất) lệch tới lần tính lại kế tiếp. Vẫn đúng câu chữ của quyết
  định 10. Nếu muốn hết lệch thì đặt ngưỡng `date >= today − 55`.
- **L4. Khoá `localStorage` không gắn với người dùng và không được dọn.** `journal-logic.ts:332`
  (`kinetiq:journal-prompt:<kind>:<date>`): trên máy dùng chung, A đóng lời nhắc thì B cũng không được nhắc. Mỗi ngày
  thêm khoá mới mà không xoá khoá cũ. Sửa: thêm tiền tố là id người dùng, và khi mount thì xoá khoá cũ hơn 3 ngày.
- **L5. Trường thang 1–5 không có `aria-invalid`.** `journal-scale-input.tsx:57-63`, nên `journal-form.tsx:99` không
  focus được tới ô lỗi khi API trả lỗi cho `entries.N` kiểu `scale`. Sửa: đặt `aria-invalid` trên radio đầu tiên khi
  có lỗi.
- **L6. OpenAPI chưa có 13 route `/api/me/journal/*`.** `apps/api/src/openapi/openapi-document.ts` chưa khai báo các
  route này. `apps/api/openapi.json` đang sửa dở (thêm `CONFLICT`) mà chưa commit. Route body-measurements cũng chưa có
  trong tài liệu, nên đây là món nợ chung. Ít nhất cần commit bản `openapi.json` sinh lại.
- **L7. Bảng phase trong `plan.md` chưa cập nhật.** Bảng vẫn ghi phase 2, 3, 5 là `Pending`, trong khi frontmatter của
  từng phase file đã là `completed`.

## Đối chiếu theo trọng tâm được giao

- **Cách ly người dùng:** route không nhận id người dùng từ request. Mọi truy vấn lọc theo `session.user.id`. Khoá ngoại
  ghép `(user_id, date)` và `(user_id, item_id)` có trong SQL. `:id` không phải UUID thì trả 404.
  `isolation-rules.ts` đã phủ cả 13 route. Chỉ còn tồn tại M5.
- **Giao dịch:** PUT upsert dòng ngày trước (khoá dòng), đọc `sickBefore` sau khi khoá, rồi xếp job bằng
  `transactionExecutor(tx)`. Lỗi thì ném 503 và rollback. Đã đúng.
- **Ngày và múi giờ:** quy tắc 04:00 khớp ở API (`journal-prompt.ts:19-22`) và web (`journal-logic.ts:66-70`). Cửa sổ
  ghi 60 ngày khớp hai phía (`writableJournalRange`, `resolveJournalDate`). Khung nhắc đúng quyết định 6–7. Chỉ còn M1.
- **Thay cả ngày:** mục đã tắt nhưng có ghi vẫn hiện và vẫn gửi lên (`visibleFormItems`), nên không mất. Mục đã lưu trữ
  thì mất (H1).
- **Kiểm tra dữ liệu so với DB:** tên (trim, tối đa 40), ghi chú (tối đa 500), thang (1–5) khớp nhau. Liều thì lệch ở
  mức làm tròn (M2).
- **Điểm số:** `sickDates` là trường tuỳ chọn; vắng thì `validateDay`, `computeRecovery`, `targetStrain` cho kết quả như
  1.7.0. Khoảng đọc `readSickDates` ở worker khớp `baselineFrom..to`. Tiêu đề `lowEnergy` chỉ áp cho `recovery_green`
  nên không đè tiêu đề ốm. Chỉ còn M4.
- **Web:** host chỉ gọi khi mount và khi app quay lại (`visibilitychange`), có cờ `checkingRef` nên không bắn request
  dồn dập theo điều hướng. Đường dẫn trong data-source khớp route của controller. Service worker không cache `/api/*`.
  Còn M3 và L4.
- **Migration 0022:** thứ tự `DROP` trong ghi chú lùi lại đúng (entries, days, items). Quyền DML có từ default
  privileges trong `setup-database`.

## Gợi ý thứ tự sửa

1. Sửa H1 và thêm test service.
2. M2, rồi M1 (contracts kèm test pipe).
3. M3: reset state của host theo id người dùng.
4. M5: policy chỉ cho chủ đọc (0022 hoặc 0023, tuỳ Q4).
5. M4: chờ PO trả lời Q3.
6. L1, L2 (sửa một dòng mỗi lỗi), rồi các mục Low còn lại.

## Phase và việc tiếp theo

Phase 1–5 đúng như mô tả, trừ các lỗi trên. Phase 6 (evidence, manual test, QA) còn `pending`; thư mục `evidence/` chưa
được commit.

## Câu hỏi chưa giải quyết

1. **Quyết định 10 và 13 có vẻ ngược nhau.** Mã làm theo quyết định 10: ghi ốm cho ngày D thì đặt trần cho Hồi phục **của
   D**, tức điểm buổi sáng D đã có trước khi người dùng ghi nhật ký tối D. Quyết định 13 lại nói nhật ký D gắn với Hồi
   phục sáng D+1. PO xác nhận cách hiện tại là đúng ý?
2. **`ALGO_VERSION` 1.8.0 cần tính lại toàn bộ lịch sử** (theo changelog). Việc này nằm trong phase 6 hay có kế hoạch
   chạy `scores:recompute` riêng trên DB thật `kinetiq`?
3. **M4:** Căng thẳng và Năng lượng (§16, §17) có phải bỏ ngày ốm khỏi nền nhịp nghỉ không, hay đây là ngoại lệ có chủ
   ý?
4. **Migration 0022 đã chạy trên DB thật `kinetiq` chưa?** Câu trả lời quyết định cách sửa M5: sửa thẳng 0022 hay thêm
   0023.

Status: DONE_WITH_CONCERNS
Summary: Cách ly người dùng, giao dịch và ốm vào điểm cơ bản đúng; typecheck, test, lint đều đạt. Còn 1 High (PUT xoá entry của mục đã lưu trữ) và 5 Medium cần sửa trước khi gộp.
Concerns/Blockers: H1 làm mất dữ liệu lịch sử. M5 trái quyết định PO số 9. Q1 và Q3 cần PO trả lời.
