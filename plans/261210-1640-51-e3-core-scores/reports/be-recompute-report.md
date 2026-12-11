# Báo cáo luồng BE: `recompute-scores` ghi bảng `scores` có `algo_version`

Nhánh `feat/e3-be-recompute` (worktree `.worktrees/be-recompute`), đã merge `feat/e3-core-scores` (gồm
be-scores-api). Database thử `kinetiq_e3_recompute`, máy chủ giả lập cổng 4728. Không push, không PR.

## Đã làm

| Phần | File |
|------|------|
| Hàm thuần tính một ngày từ dữ liệu `[D − 31, D + 1]` | `packages/scoring/src/score-day.ts` (+ test) |
| Cờ `strain_not_computable`, `bodyweight_sets_skipped` | `packages/scoring/src/strain.ts` (+ 3 test) |
| `recomputeScores(input, deps)`: một lần `load`, `scoreDay` từng ngày, một lần `save` | `packages/scoring/src/recompute-scores.ts` (+ test) |
| Đọc dữ liệu, upsert, xoá dòng thừa dưới RLS (role member) | `apps/worker/src/scores/score-store.ts`, `recompute-user-scores.ts` |
| Handler job gọi phần trên | `apps/worker/src/handlers/recompute-scores.ts` |
| Hồ sơ nhịp tim đổi khi đồng bộ → job gồm thêm 28 ngày gần nhất | `apps/worker/src/sync/sync-user.ts`, helper ở `sync/changed-days.ts` |
| Lệnh dev `scores:recompute --user --from --to`, `scores:show --user --date` (che `user_id`) | `apps/worker/src/scripts/scores-recompute.ts`, `scores-show.ts` |
| Manual test | [manual-tests/66-recompute-scores.md](../manual-tests/66-recompute-scores.md) |

Thứ tự tính trong `scoreDay`: nền 28 ngày → Strain D−1 → nhu cầu ngủ và ngủ thực 3 đêm trước → Sleep D →
Recovery D (dùng `sleepPct`) → Strain D và từng buổi → chuỗi TRIMP → tải 7/28 → Strain mục tiêu. Giá trị
lưu số thực, không làm tròn. `components` khớp `Stored{Recovery,Sleep,Strain}ComponentsSchema` của hợp
đồng (test kiểm bằng `.strict()`; manual test MT-66-03 kiểm lại trên dòng thật).

Quy tắc ghi mỗi ngày (`algo_version = ALGO_VERSION` = `1.1.0`, khoá `(user_id, score_date, kind,
algo_version)`):

- `recovery`: chỉ khi có điểm và nền HRV không còn `learning` (n ≥ 7); `confidence` `provisional` khi cờ
  có `provisional` (n 7–13), còn lại `full`.
- `sleep`: khi có điểm (có giấc ngủ chính).
- `strain`: khi ngày có mẫu nhịp tim hoặc buổi tập (kể cả khi chỉ có cờ `strain_not_computable`, value 0).
- Tính lại xoá dòng cùng `algo_version` của ngày đó mà lần này không sinh ra (ví dụ ngày mất HRV); dòng
  phiên bản khác giữ nguyên.

## Migration 0011 (yêu cầu của điều phối): **chưa làm**, cách thay thế

Điều phối yêu cầu migration 0011 cho `scores.value`, `scores.confidence` nullable và lưu dòng Recovery
value null, `flags: [missing_hrv]`. Tôi đã viết xong (Drizzle schema bỏ `.notNull()`, SQL hai câu
`ALTER COLUMN … DROP NOT NULL`, CHECK giữ nguyên vì Postgres coi NULL là đạt; `rls:check` đạt 12 bảng) rồi
**gỡ lại**, vì:

- Sau khi đổi schema, `pnpm --filter @kinetiq/api typecheck` lỗi: `apps/api/src/scores/scores.service.ts`
  (`toScoreRow`) trả `value: number | null` vào `ScoreRow` của `packages/contracts` (`value: number`,
  `confidence` không null). Sửa cần chạm `packages/contracts/src/scores.ts`, `scores.service.ts`,
  `apps/api/src/scores/score-day.ts` (`calibrationFor` dùng `recovery.confidence` làm stage). Ba file này
  ngoài phạm vi được giao (cấm sửa `packages/contracts`, `apps/api`), và lệnh sửa bị từ chối khi chạy.
- Giữ nửa vời (DB nullable nhưng hợp đồng không) thì nhánh không xanh.

Đã gỡ khỏi repo và database thử (đặt lại NOT NULL, xoá bản ghi migration 12 trong
`drizzle.__drizzle_migrations`). Bản đã viết để luồng có quyền dùng lại:

- SQL kèm chú thích: [be-recompute/0011-scores-nullable-draft.sql](be-recompute/0011-scores-nullable-draft.sql)
  (sinh lại bằng `pnpm --filter @kinetiq/db db:generate --name scores_nullable_value_confidence` để có snapshot)
- Diff schema Drizzle: [be-recompute/0011-schema-draft.diff](be-recompute/0011-schema-draft.diff)
- Sửa kèm theo phía hợp đồng/API (chưa áp): `ScoreRow.value: number | null`, `confidence: … | null`;
  `toScoreRow` chấp nhận `confidence` null; `calibrationFor` dùng `recovery?.confidence ??
  calibrationStage(days)`. Phía `scoreDay` cần thêm: Recovery không tính được khi nền không còn học thì
  ghi `value: null, confidence: null` với `flags` lý do; Sleep/Strain lúc nền HRV đang học ghi
  `confidence: null`.

Hiện tại (đã chạy): ngày không tính được Recovery **không có dòng `recovery`**; lý do không lưu. Sleep và
Strain lúc nền đang học lưu `confidence = full` (không có cờ `provisional`). Cần quyết định của điều phối:
cho luồng này sửa contracts + api, hoặc giao cho luồng be-scores-api làm phần hợp đồng trước.

## Điểm lệch so với giao việc

- **Không dùng điểm đã lưu của ngày trước.** `scoreDay` tính lại chuỗi nhu cầu ngủ và Strain các ngày
  trước từ dữ liệu `[D − 31, D + 1]`. Nhờ vậy điểm một ngày chỉ phụ thuộc dữ liệu, không phụ thuộc thứ tự
  hay khoảng tính lại (MT-66-05: tính riêng một ngày cho cùng băm bảng). Giá: mỗi ngày đọc 33 ngày dữ
  liệu; `loadScoreDataset` đọc một lần cho cả khoảng.
- **`save(rows, scope)`** thay cho `save(rows)`: cần phạm vi (người, ngày, phiên bản) để xoá dòng thừa.
- `activities[].id` = `sourceActivityId`; `strengthSets` rỗng (chưa có nguồn hiệp tạ); cân nặng null;
  cờ `device_changed` chưa phát.
- HRmax 28 ngày lấy từ `hr_samples` (bpm 30–230, theo ngày giờ Việt Nam).

## `PUT /api/me/profile` (API, không làm)

Khi người dùng sửa hồ sơ (năm sinh, giới, nhu cầu ngủ nền), API nên xếp `recompute-scores` cho 28 ngày
gần nhất (cùng dạng job worker dùng: `{ userId, dates }`, `dates` = `recentDays(today)` ở
`apps/worker/src/sync/changed-days.ts`). Chưa làm vì ngoài phạm vi `apps/api`.

## Kiểm tra

`pnpm build && pnpm lint && pnpm typecheck && pnpm test` xanh sau merge (lint chỉ còn cảnh báo cũ của
`apps/web`). Scoring 65 test thật + 127 todo; worker chỉ todo (test DB chưa có hạ tầng).

`apps/api/openapi.json` được build sinh lại với hai cờ mới trong enum `ScoreFlag`; file ở nhánh chung đã
cũ từ trước (cũng bẩn ở worktree điều phối). Không commit vì thuộc `apps/api`; luồng API nên sinh lại.

## Manual test

Chạy 11/12/2026, dữ liệu spike qua máy chủ giả lập 4728, hai người thử `mt66-a`, `mt66-b`. 9/9 ca đạt;
chi tiết ở [manual-tests/66-recompute-scores.md](../manual-tests/66-recompute-scores.md#kết-quả-lần-chạy-của-agent-phát-triển),
evidence ở [evidence/66-recompute/](../evidence/66-recompute/).

- AC "chạy hai lần cùng kết quả": băm `scores` (gồm `id`, `created_at`, bỏ `updated_at`) hai lần
  `65|a7bd94913fd183e710e084777741e9ad`.
- 28 ngày → 65 dòng: recovery 15 (provisional 7, full 8, ngày đầu 26/10), sleep 22, strain 28.
- Worker thật xử lý 4 job của backfill và 1 job hồ sơ đổi (28 ngày 14/11–11/12), nội dung bảng không đổi.
- RLS: A đọc 0/6 dòng của B; UPDATE/DELETE 0; INSERT mang `user_id` B bị chặn.

Đã xoá hai người thử và job của họ; đã dừng worker và máy chủ giả lập (cổng 4728 trống).
