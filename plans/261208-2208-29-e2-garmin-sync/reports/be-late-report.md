# Báo cáo luồng `be-late` (#46)

Ngày 08/12/2026 · nhánh `feat/e2-be-late-data` (cắt từ `feat/e2-garmin-sync` @ 6eaaff0) · database
`kinetiq_e2_late` (5433) · máy chủ giả lập cổng 4646 · trạng thái: xong, commit cục bộ, chưa merge, chưa
push. Story #46 "[BE] Dữ liệu về muộn kích hoạt tính lại ngày cũ". AC: payload mới của ngày đã qua làm
điểm ngày đó cập nhật. E3 chưa có công thức nên AC được chứng minh tới mức: đúng ngày được xếp job
`recompute-scores` và handler gọi `recomputeScores` với đúng ngày đó.

## Đã giao

| Tệp | Việc |
|---|---|
| `apps/worker/src/sync/changed-days.ts` (mới) | Hàm thuần `changedPhysiologicalDays({ before, after, removed })`, `physiologicalDateOf`, `physiologicalDatesOfSpan` |
| `apps/worker/src/sync/sync-user.ts` | Đọc bản thô trước khi ghi, `upsertRawPayloads` trả `{ written, changed }`, thay dòng chuẩn hoá của khoảng, tính ngày đổi, xếp `recompute-scores` **trong transaction**; kết quả thêm `changedDays`, `recomputeJobId`, `counts.rawPayloadsChanged` |
| `apps/worker/src/sync/normalized-store.ts` | `normalizeRows`, `replaceNormalizedRange` (upsert rồi xoá dòng trong khoảng có `updated_at < now()`, trả `removed`); `normalizeStoredRange` giữ chữ ký |
| `apps/worker/src/boss.ts` | `transactionExecutor(tx)`: tuỳ chọn `db` của `send` (pg-boss) chạy trên transaction Drizzle, bind lại `$1…$n` bằng `sql.param` |
| `apps/worker/src/queues.ts` | `RecomputeScoresJob = { userId, dates }`, `JobSender`, `recomputeScoresKey`, `assertRecomputeScoresJob`, `sendRecomputeScores(boss, job, { runId, db })` |
| `apps/worker/src/handlers/recompute-scores.ts` | Handler thật: kiểm dữ liệu job, gọi `recomputeScores`, lỗi thì ghi log rồi ném lại |
| `apps/worker/src/handlers/sync-user.ts` | Truyền `boss` vào `syncUser` (trước là `undefined`) |
| `apps/worker/src/scripts/sender-boss.ts` (mới), `sync-once.ts`, `backfill-run.ts` | Lệnh dev cũng xếp job; `sync:once` in ngày đổi và id job |
| `packages/scoring/src/recompute-scores.ts` (mới), `index.ts`, `package.json` | `recomputeScores({ userId, dates }) → { recomputedDays }`, kiểm đầu vào, một dòng log JSON `scores.recompute`, `scoring: "pending"`; thân hàm để E3 thay. Thêm `exports` như các gói khác |
| `packages/sources/src/garmin/normalize.ts` | Payload theo khoảng kéo sau thay phần tử của mọi ngày trong cửa sổ của nó (xoá trên Garmin không bị payload cũ chồng ngày đưa lại) |
| `packages/sources/src/garmin/personal-api-adapter.ts` | Endpoint theo khoảng luôn trả một payload, kể cả rỗng (`[]`) |
| `tools/garmin-fake/src/late-data.ts` (mới), `modes.ts`, `server.ts`, `README.md` | Chế độ `late-hr=YYYY-MM-DD`, `drop-activity=YYYY-MM-DD` |
| `docs/database-schema.md` | Bước 2, 5, 6 của "Từ bản thô tới bảng chuẩn hoá", quy tắc payload theo khoảng, lệnh `sync:once` |
| `*.test.ts` | `it.todo` mới: `changed-days` 24, `recompute-scores` (scoring 9, handler 5), `sync-user` +11, `normalized-store` +8, `queues` +7, `boss` +5, `normalize` +6, adapter +2, fake +9 |
| [manual-tests/46-late-data-recompute.md](../manual-tests/46-late-data-recompute.md) | MT-46-01 … MT-46-10 |

Không sửa `packages/contracts`, `apps/api`, `apps/web`, migration. `data/spike` chỉ được máy chủ giả lập
đọc.

## Quyết định

- **Ngày đổi tính từ kết quả chuẩn hoá, không từ từng trường JSON thô.** Mọi lần đồng bộ (không chỉ khi
  có payload đổi băm) chuẩn hoá các bản thô trước và sau lần ghi trong bộ nhớ rồi so theo khoá chống trùng
  (bỏ `rawPayloadId`). Cách này dùng lại toàn bộ quy tắc Garmin của `normalizeGarmin` và xử lý được cửa sổ
  trượt: bản thô `daily-summaries`, `activities-search` của cửa sổ mới là dòng mới (băm "mới") nhưng ngày
  chung không đổi nội dung nên không vào job (MT-46-06). Payload đổi băm ở trường không chuẩn hoá thì không
  có ngày, nên không có job. Ngày sinh lý: giấc ngủ gắn ngày thức dậy, giờ dậy đổi (kể cả thêm hay mất giấc
  ngủ chính) thì thêm ngày trước; mẫu nhịp tim, buổi tập theo `[giờ dậy D, giờ dậy D + 1)`, thiếu giấc ngủ
  thì mốc 04:00 (`physiologicalDayWindow`); buổi qua mốc chạm mọi ngày nó đi qua (MT-46-07).
- **Hôm nay cũng được tính lại.** Ngày đổi gồm cả hôm nay. Điểm của hôm nay cũng phải cập nhật khi dữ liệu
  về, và yêu cầu chỉ cấm xếp job khi không có gì đổi.
- **Job xếp trong transaction ghi dữ liệu** (pg-boss `send` với tuỳ chọn `db`). Nếu gửi sau commit,
  tiến trình chết giữa hai bước sẽ làm mất ngày: lần đồng bộ sau không thấy gì đổi nên không xếp lại. Nếu
  gửi trước commit, worker có thể tính trên dữ liệu cũ. Ở đây xếp job lỗi thì cả transaction huỷ,
  `sync_runs` thành `failed` với lời chung, và lần sau phát hiện lại.
- **Id job `jobIdFromKey("recompute-scores", "<user>:<run>")`, `singletonKey` cùng giá trị.** Hàng đợi
  đã tạo với policy `short`. Index của pg-boss 12 là `(name, coalesce(singleton_key, ''))` khi `created`.
  Giữ khoá cũ `<user>:<ngày>` (hoặc không có khoá) sẽ làm job của lần đồng bộ sau bị bỏ khi job trước còn
  chờ, tức mất ngày. Không có khoá thì cả hàng đợi chỉ một job chờ (đã thấy khi gửi job tay ở MT-46-09).
  Khoá theo lần chạy giữ mọi ngày; job trùng ngày giữa hai lần chạy là chấp nhận được vì tính lại là việc
  lặp được.
- **Đồng bộ lại thay đúng các dòng chuẩn hoá của khoảng** (đề xuất từ báo cáo #41). Tôi không dùng
  `deleteNormalizedRange` rồi chèn lại, vì như thế đổi `id` của mọi dòng. Cách đã làm là upsert như cũ
  (`updated_at = now()`) rồi xoá dòng trong khoảng mà transaction này không ghi. Dòng còn nguyên giữ `id`,
  số dòng không đổi khi nguồn không đổi (quyết định #38 giữ: MT-46-02). Ngày của dòng bị xoá tính là đã
  đổi. Phần này cần thêm hai sửa nhỏ ở `packages/sources/src/garmin`, nếu không thì việc xoá không có tác
  dụng:
  1. `normalizeGarmin`: với `daily-summaries`, `activities-search`, payload kéo sau là bản đầy đủ của mọi
     ngày trong cửa sổ của nó. Nếu không, buổi đã xoá sẽ quay lại từ payload cửa sổ cũ chồng ngày (luôn có
     vì cửa sổ trượt mỗi ngày). Ngày của buổi tập theo `startTimeLocal`, cách Garmin lọc.
  2. Adapter: endpoint theo khoảng luôn trả payload, kể cả `[]`. Nếu không, khi xoá buổi cuối cùng của cửa
     sổ, adapter không trả gì, bản thô cũ còn nguyên và việc xoá không được phản ánh. Lỗi này phát hiện khi
     chạy MT-46-07: lần đầu lệnh in "Không có ngày nào đổi" dù đã bật `drop-activity`.
- **`recomputeScores` nằm trong `@kinetiq/scoring`**, nhận `deps.log` (mặc định một dòng JSON ra stdout)
  để gói vẫn không phụ thuộc I/O cố định. Đầu vào sai thì ném `RangeError`. Handler cũng kiểm dữ liệu job
  ở biên hàng đợi (`assertRecomputeScoresJob`) và ném lại mọi lỗi.

## Kiểm chứng (chạy thật, máy chủ giả lập 4646)

Mọi `sync:once` in `Nguồn garmin: http://127.0.0.1:4646`. Evidence ở [evidence/46/](../evidence/46/) chỉ có
số dòng, ngày, id.

| Ca | Kết quả |
|---|---|
| MT-46-01 lần đầu 10–12/11 | raw 11 (đổi 11), dm 3, sleeps 3, hr 2012, act 4; `Ngày đổi (4): 09–12/11`; 1 job, id khớp `jobIdFromKey` |
| MT-46-02 đồng bộ lại | `raw_payloads_changed 0`, "Không có ngày nào đổi", số dòng giữ nguyên, vẫn 1 job |
| MT-46-03 `late-hr=2026-11-10` | 1 bản thô đổi (`heart-rate-daily|2026-11-10`), đúng 1 job mới `["2026-11-10"]` |
| MT-46-04 `drop-activity=2026-11-10` | activities 4 → 1 (10/11: 3 → 0) không cần `renormalize`; job `["2026-11-10"]` |
| MT-46-05 `reset` | activities về 4; job `["2026-11-10"]` |
| MT-46-06 cửa sổ trượt 11–13/11 | 5 bản thô mới hoặc đổi, job chỉ `["2026-11-12","2026-11-13"]` |
| MT-46-07 buổi qua nửa đêm 05→06/11 bị xoá | activities của cửa sổ còn 0, job `["2026-11-05","2026-11-06"]` |
| MT-46-08 worker | 7 job `completed`, mỗi job một dòng log `scores.recompute` đúng `dates` |
| MT-46-09 job sai | 2 job `failed` sau 3 lần thử, lời lỗi tiếng Việt ở log và `output` |
| MT-46-10 nạp lịch sử qua worker | `done 28/28`, 4 khúc `backfill` `succeeded`, 4 job `completed` (18–24/10, 24–31/10, 01–07/11, 07–14/11) |

Kiểm nhanh hàm thuần bằng Node (ngoài test): 07:30 với giờ dậy 06:10 cho 10/11, 05:00 cho 09/11, 03:59
cho ngày trước, 04:00 cho ngày đó khi không có giấc ngủ; chỉ khác `rawPayloadId` thì rỗng; chỉ đổi Sleep
Score thì `[D]`, đổi giờ dậy thì `[D − 1, D]`.

Cổng kiểm ở gốc worktree: `pnpm lint`, `pnpm typecheck`, `pnpm test` (worker 348, sources 212, scoring 14,
garmin-fake 71 todo, các gói khác không đổi), `pnpm build` đều mã thoát 0. Tiến trình tôi khởi động và đã
dừng theo PID: máy chủ giả lập 75565, worker 80757 (SIGTERM). Các lệnh `sync:once` tự kết thúc. Cổng 4646
đã trống.

## Lưu ý cho phiên điều phối

- **Cách đếm số bản thô đổi so với các kịch bản cũ.** Cửa sổ không có buổi tập giờ có thêm một dòng
  `activities-search` với `[]`, và cửa sổ không có tóm tắt ngày thì có `daily-summaries` rỗng. Số dòng
  `raw_payloads` trong evidence của #37, #38, #39, #41 không đổi vì các cửa sổ đó đều có buổi tập, nhưng QA
  chạy lại với cửa sổ khác có thể thấy nhiều hơn 1–2 dòng. Đồng bộ theo lịch với cửa sổ không có dữ liệu
  (máy chủ giả lập ở tháng 12) cũng ghi hai dòng rỗng mỗi cửa sổ.
- **`renormalize --compare` trên DB cũ** có thể báo `KHÁC ở: activities` nếu bảng còn buổi đã bị xoá trên
  Garmin (trước đây bị payload cũ đưa lại). Đây là hành vi đúng mới, không phải hồi quy.
- **Vẫn còn hai giới hạn.** (1) Endpoint theo ngày (`sleep-daily`, `hrv-daily`, `heart-rate-daily`) bị
  Garmin đổi từ có dữ liệu sang 204 thì bản thô cũ của ngày đó vẫn được dùng. Adapter bỏ ngày không có dữ
  liệu theo hợp đồng `HealthSource`. Sửa cần đổi hợp đồng ở `packages/sources/src/health-source.ts`, nên
  tôi chưa làm. Trường hợp này hiếm vì Garmin hầu như không xoá cả một ngày. (2) Nếu Garmin trả nhầm `[]`
  cho tìm hoạt động, Kinetiq tin nguồn và xoá các buổi của cửa sổ.
- **Job tay vào `recompute-scores` phải có `singletonKey` riêng** (policy `short`). Đổi policy sang
  `standard` cần tạo lại hàng đợi; `queue:migrate` hiện chỉ tạo hàng đợi còn thiếu.
- `notImplemented` trong `define-handler.ts` không còn hàng đợi nào dùng; tôi để nguyên.
- Sau khi gộp: `pnpm install` (worker phụ thuộc `@kinetiq/scoring`), rồi
  `pnpm --filter "@kinetiq/worker^..." build`. Không cần migration hay `queue:migrate` mới.
- Trong lúc chạy, một worker của luồng `qa-ui` (PID 81556, thư mục `.worktrees/qa-ui`) ghi log vào cùng
  tệp scratchpad với tôi. Tôi không đụng tiến trình đó (cả PID 79712 và máy chủ giả lập 4654 của nó). Evidence
  MT-46-08…10 đã lọc theo id job và người thử của DB `kinetiq_e2_late`.
