# Báo cáo luồng be-derived (E5)

Phạm vi: #224 lưu chuỗi Căng thẳng theo ngày và nền 28 ngày, #225 luật gợi ý thở (Spec §10.6), phần lưu và
tính tuần tự của #231 Năng lượng. Nhánh `feat/e5-be-derived`, database `kinetiq_e5_derived`, API 4923, giả
lập 4943. Ngày chạy: 12/12/2026.

## Kết quả

- Bảng `derived_days` (migration `0015_derived_days.sql`), có RLS ENABLE + FORCE và bốn policy theo mẫu 0003.
  `rls:check` báo đủ 18 bảng cá nhân. `isolation:check` đạt 162/162 lượt, có lượt `derived_days`.
- Job `recompute-derived` được xếp sau mỗi job `recompute-scores` xong, với cùng ngày đổi. Job chạy trong
  một transaction và giữ `pg_advisory_xact_lock` theo người dùng. Đầu ra được kiểm bằng `StressDaySchema`
  hoặc `EnergyDaySchema` trước khi ghi.
- Lệnh `derived:recompute -- --user <email|id> --from <ngày>` dùng cho dev và spike.
- Luật §10.6 nằm ở `packages/scoring/src/recommend/stress-energy.ts` và được nối vào `recommend()`. Luật thêm
  `facts.stress` và `facts.energy`, không đổi thứ tự §10.1. Câu chữ dùng mẫu cố định trong `copy.ts`.
  `recommend:demo` chạy 78 ca, 0 FAIL.
- Giấc ngủ trưa được đọc từ `day_series` loại `nap` theo yêu cầu của điều phối (xem mục Ngủ trưa).

## Chạy thật

1. Sao lưu `data/db-backups/kinetiq_e5_derived-before-0015-261212-1742.dump`, rồi migrate 0015. Kết quả:
   `relrowsecurity` và `relforcerowsecurity` là `t|t`, có bốn policy.
2. Đồng bộ 30 ngày spike (16/10–14/11). Kết quả: `recompute-scores` 59 ngày, sau đó `recompute-derived`
   tính từ 2026-10-16 tới 2026-12-12 và ghi 30 dòng `stress`, 30 dòng `energy`. Ngày sau 14/11 không có mẫu
   nên không có dòng.
3. Ba ngày Năng lượng đầu là `calibrating` 0/3, 1/3, 2/3 (hiển thị `Đang hiệu chỉnh`). Ngày 19/10 là
   `ready`. Ở Căng thẳng, các ngày đầu là `learning` (§2.2).
4. Dữ liệu về muộn: bật chế độ `late-hr=2026-11-05` của giả lập, rồi đồng bộ lại ngày 05/11. Worker chạy
   `recompute-derived` cho khoảng 2026-11-05…2026-12-12, ghi 1 dòng Căng thẳng và 10 dòng Năng lượng. So
   `computed_at` trước và sau:
   - Căng thẳng: chỉ ngày 05/11 đổi. Ngày 06/11 được tính lại nhưng nội dung không đổi nên không ghi.
   - Năng lượng: 05/11 tới 14/11 đổi.
   - Không dòng nào trước 05/11 đổi. Tổng vẫn 60 dòng.
5. `carry.level` bằng `atBed` ở cả 30 ngày. Chạy `derived:recompute --from 2026-11-10` thì chỉ ghi lại
   10/11–14/11, vì lượt chạy bắt đầu từ số dư của ngày 09/11.
6. RLS chạy bằng tay dưới `kinetiq_app`: người khác đọc 0 dòng và `UPDATE 0`; chính chủ đọc 60 dòng.

## Lệnh và cổng chất lượng

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | Đạt (Already up to date) |
| `pnpm build` | Đạt |
| `pnpm lint` | Đạt, 0 lỗi. Còn 1 cảnh báo có từ trước ở `apps/web/.../garmin-key-form.tsx`, không thuộc luồng này |
| `pnpm typecheck` | Đạt |
| `pnpm test` | Đạt. Luồng này chỉ thêm `it.todo` tiếng Việt, không viết thân test |
| `pnpm --filter @kinetiq/db rls:check` | Đạt, 18 bảng |
| `pnpm --filter @kinetiq/scoring recommend:demo` | 78 ca, 0 FAIL, thoát 0 |
| `pnpm --filter @kinetiq/scoring stress-energy:demo` | 93/93 ca đạt, thoát 0 |
| `pnpm --filter @kinetiq/contracts contracts:probe` | 65 ca đạt |
| `pnpm --filter @kinetiq/api isolation:check` | 162/162 đạt |

## Tệp chính

- DB:
  - `packages/db/src/schema/health.ts`: thêm `derivedDays`, `DerivedKind`, `DerivedEnergyCarry`.
  - `packages/db/drizzle/0015_derived_days.sql`, cùng snapshot và journal.
  - `docs/database-schema.md`.
- Worker:
  - Thư mục `apps/worker/src/derived/` gồm `derived-compute.ts` (phần tính thuần), `derived-store.ts` và
    `recompute-user-derived.ts`.
  - `handlers/recompute-derived.ts`.
  - `handlers/recompute-scores.ts`: xếp job tiếp theo.
  - `queues.ts`.
  - `scripts/derived-recompute.ts`.
  - `package.json`: thêm script và dependency workspace.
- Scoring:
  - `recommend/stress-energy.ts`, `recommend.ts`, `types.ts`, `params.ts`, `copy.ts`.
  - `scripts/recommend-demo.ts`.
  - `index.ts`: thêm một dòng export.
- Contracts: `packages/contracts/src/today.ts`; `apps/api/openapi.json` do build sinh lại.
- Cách ly: `apps/api/src/scripts/isolation-fixtures.ts` thêm một dòng `derived_days` của B. Câu chữ "18 bảng"
  được sửa ở `isolation-check.ts` và test.
- Manual test: `224-stress-storage.md`, `225-breathing-rule.md`, `231-energy-storage.md`.

## Bổ sung hợp đồng (append-only)

- `RecommendationStressFactsSchema`: `yesterdayAvg`, `yesterdayHighPct`, `avgThreshold`,
  `highPctThreshold`, `triggered`, `breathingAt`, `breathingWindow` (`peak_hour` | `default`).
- `RecommendationEnergyFactsSchema`: `at1400`, `low`.
- Thêm `stress` và `energy` vào `RecommendationFactsSchema` dưới dạng `.nullable().optional()`. Facts cũ vẫn
  hợp lệ.
- `RecommendInput` có thêm `stressDays?` và `energyToday?` (tuỳ chọn). Khi không truyền, kết quả giữ như trước
  E5, kể cả mục `skipped: stress_energy`.

## Lệch so với yêu cầu, quyết định cần ghi nhận

1. **Lỗi công thức (đã sửa ở be-formulas, `settleStressFloat` đã bỏ sau khi merge):** `maxRollingMean` trong
   `packages/scoring/src/stress/stress.ts` cộng trừ dồn tổng trượt, nên 15 bước bằng 100 cho ra
   `100.00000000000001`. Chạy thật có 7 ngày trượt `StressDaySchema` (`max ≤ 100`). Phía worker bù bằng
   `settleStressFloat`: chỉ nắn sai số dưới 1e-9 về biên (`max` ≤ 100, `max` ≥ `avg`). Cách sửa đúng là
   tính lại tổng mỗi cửa sổ hoặc kẹp kết quả trong `stress.ts`.
2. **Cột `carry` riêng:** lưu `{ level, gapMin, daysCollected }`, vì `EnergyDay` không có đủ khoảng thiếu
   và số ngày hiệu chỉnh để tính tiếp. CHECK: bắt buộc ở `energy`, null ở `stress`. Bảng không có
   `created_at`/`updated_at`, chỉ có `computed_at` như đề bài.
3. **Căng thẳng tính lại P và P + 1:** cửa sổ ngày D chạy từ giờ ngủ D tới giờ ngủ D + 1, nên mẫu đêm của
   ngày sinh lý P + 1 rơi vào cửa sổ Căng thẳng ngày P. Dòng chỉ được ghi khi nội dung khác (bỏ qua
   `updatedAt`), nên AC "chỉ ngày đó đổi `computed_at`" vẫn giữ.
4. **Nền 28 ngày của `stress.avg` không lưu:** nền được tính khi đọc bằng `stressBaselines` (median/MAD
   §2.2). Nhờ đó dữ liệu về muộn không kéo theo việc tính lại 28 ngày sau.
5. **Sàn σ của luật thở chưa có trong Spec:** TB lấy 2 điểm, tỷ lệ dải Cao lấy 1 điểm phần trăm. Không có
   sàn thì nền phẳng cho σ = 0 và luật bật với mọi dao động. Cần PO xác nhận.
6. **"Đủ 7 ngày" cho khung giờ được hiểu là cả 7 ngày trước đều có Căng thẳng.** Thiếu một ngày thì dùng
   15:00. Giờ hoà nhau thì chọn giờ sớm hơn. Khung xét là 08:00–20:00, tức giờ bắt đầu từ 8 tới 19.
7. **Năng lượng 14:00 dưới 30 khi dải xanh:** thay câu tập bằng `Vùng 1–2 nhẹ, không tập cường độ cao hôm
   nay` và headline `Năng lượng thấp: hôm nay tập nhẹ`, nhưng `driver` vẫn là `recovery_green`. Dải vàng,
   đỏ và ốm giữ nguyên, vì các dải này đã không có cường độ cao. "Dưới 30" so trên số làm tròn, khớp số
   người dùng thấy.
8. **Handler `recompute-scores` được sửa để xếp job tiếp theo.** Id của job mới cố định theo
   `<user>:<id job điểm>`, nên chạy lại không tạo job trùng.
9. **Worker thêm dependency workspace `@kinetiq/contracts`** (`workspace:*`, lockfile thêm 3 dòng) để kiểm
   schema. Không có package ngoài mới.
10. **Ngày không có mẫu nhịp tim không có dòng.** Ngày đó vẫn được tính trong bộ nhớ để chuỗi Năng lượng đếm
    khoảng thiếu. Trên 24 giờ thì đặt lại E = 50 và hiệu chỉnh lại.
11. **`updatedAt` của mọi dòng là `dataUntil`**, tức lần đồng bộ thành công cuối.
12. Để chạy `rls:check` cục bộ, đã chép `KINETIQ_DATABASE_URL` từ `apps/api/.env` vào `.env` gốc của
    worktree. Tệp này không commit.

## Sửa sau review đợt 2

Đã merge `feat/e5-metrics` (có bản sửa `maxRollingMean`) và bỏ `settleStressFloat` ở worker. Sau merge,
`derived:recompute --from 2026-10-15` ghi lại 19 dòng Căng thẳng, do công thức đã sửa; chạy lần hai ghi 0.

1. **Số dư của ngày chưa đóng.**
   - Đã sửa: `readCarryBefore` chỉ nhận dòng đã đóng (`summary->>'atBed'` khác null). Gặp dòng chưa đóng thì
     lượt tính lùi về ngày đó và tính lại cả Căng thẳng ngày đó. Dòng có nội dung không đổi không bị ghi.
   - Probe của reviewer chạy trên worktree này cho cùng số liệu lỗi (cách chạy cũ):
     - Số dư lúc 22:00 là 28, `gapMin` 0. Đúng ra phải là 16, `gapMin` 360.
     - Năng lượng D+1 là 19, đúng ra là 7.
   - Cách sửa cho lượt bắt đầu ở D, tức đúng nhánh "tính lại cả D và D+1" của probe.
   - Chạy thật (MT-231S-08):
     - Đặt dòng 13/11 thành chưa đóng với số dư 70, rồi chạy job từ 14/11.
     - Khoảng tính lùi về 13/11, và `atBed` 13/11 trở lại 6,2.
2. **Đổi `ALGO_VERSION`.**
   - Đã sửa: lô cuối của `recompute-history` xếp `recompute-derived` với `full: true`. Job này bỏ qua số dư
     đã lưu và tính cả chuỗi từ ngày đầu có mẫu.
   - Id job cố định từ `<user>:<id job lô cuối>`.
   - Chỉ xếp khi phiên bản của lượt là `ALGO_VERSION`. Với nhãn dev `KINETIQ_DEV_ALGO_VERSION` thì không xếp,
     vì Năng lượng chỉ đọc điểm của `ALGO_VERSION`.
   - Chưa chạy thật ca này (MT-231S-09). Chỉ có `it.todo` và typecheck.
3. **Hợp đồng nội bộ worker (thêm, không đổi nghĩa):**
   - `RecomputeDerivedJob.full?`.
   - `sendRecomputeDerived` đổi tên tuỳ chọn `scoresJobId` thành `afterJobId`.
   - `processRecomputeHistoryJob` nhận thêm `jobId` và trả `derivedJobId`.

## Ngủ trưa

Theo yêu cầu của điều phối, `derived-store.ts` (`napIntervals`) đọc `day_series` loại `nap` của các ngày
trong khoảng. Điểm có dạng `[phút bắt đầu, phút kết thúc]` tính từ 00:00 giờ Việt Nam của `metric_date`.
Các khoảng này được truyền vào `naps` của `stressSeries` và `energySeries`. Không có dòng thì coi như không
ngủ trưa. Không cần migration. Luồng `be-ingest-fix` chưa merge nên chưa kiểm được với dữ liệu thật. Ca
MT-224-08 và MT-231S-07 sẽ chạy sau khi merge.

## Tiến trình và cổng

| Tiến trình | PID | Cổng | Trạng thái |
|---|---|---|---|
| Máy chủ giả lập Garmin | 69599 | 4943 | Đã dừng |
| Worker (lượt 1) | 73540 | none | Đã dừng |
| Worker (lượt dữ liệu về muộn) | 75094 | none | Đã dừng |

API 4923 không chạy server. `isolation:check` tự dựng app trong tiến trình và đã thoát. `lsof` trên 4923 và
4943 không còn tiến trình nghe.

## Câu hỏi mở

- PO: sàn σ của luật thở (TB 2 điểm, dải Cao 1 điểm %) có giữ không?
- Luồng `be-today-spikes` cần truyền `stressDays` (28 ngày trước và hôm qua, có `series`) và `energyToday`
  vào `recommend()` từ `derived_days` thì Hôm nay mới hiện câu §10.6.
