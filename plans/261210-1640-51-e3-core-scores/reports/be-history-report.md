# Báo cáo luồng BE: tính lại lịch sử điểm theo lô

Nhánh `feat/e3-be-history` (worktree `.worktrees/be-history`, cắt từ `feat/e3-core-scores`). Database thử
`kinetiq_e3_history` (giữ lại), máy chủ giả lập cổng 4778. Không push, không PR.

## Đã làm

| Phần | File |
|------|------|
| Hàng đợi `recompute-history`, kiểu job, khoá lô, kiểm job, `sendRecomputeHistory` | `apps/worker/src/queues.ts` |
| Chia lô 14 ngày (hàm thuần) | `apps/worker/src/scores/history-batches.ts` |
| `processRecomputeHistoryJob`, `startHistoryRecompute`, `startPendingHistoryRecomputes` | `apps/worker/src/scores/history-recompute.ts` |
| Đọc khoảng ngày có dữ liệu, đếm điểm theo phiên bản (dưới RLS của chính người đó) | `apps/worker/src/scores/history-store.ts` |
| Phiên bản công thức và biến dev `KINETIQ_DEV_ALGO_VERSION` | `apps/worker/src/scores/history-algo-version.ts`, `apps/worker/.env.example` |
| Handler đăng ký ở `HANDLERS` | `apps/worker/src/handlers/history-recompute.ts`, `handlers/index.ts` |
| Lượt quét lúc worker khởi động; `RunningWorker` có thêm `database` | `apps/worker/src/main.ts` |
| Lệnh dev `scores:recompute-all [--user] [--force]` | `apps/worker/src/scripts/scores-recompute-all.ts`, `apps/worker/package.json` |
| `RecomputeScoresInput.algoVersion` tuỳ chọn (mặc định `ALGO_VERSION`) | `packages/scoring/src/recompute-scores.ts` |
| Test mới là `it.todo` tiếng Việt (thường, biên, lỗi); test cũ giữ nguyên và xanh | `*.test.ts` cạnh code, `queues.test.ts`, `recompute-scores.test.ts` |
| Manual test | [manual-tests/67-recompute-history.md](../manual-tests/67-recompute-history.md) |

## Cách chạy

- Job `{ userId, algoVersion, cursorDate, toDate }`; một job tính `[cursorDate, min(cursorDate + 13, toDate)]`
  qua `recomputeUserScores` (một lần đọc, một lần ghi), rồi xếp lô kế với id
  `jobIdFromKey("recompute-history", "<user>:<phiên bản>:<ngày đầu lô>:<toDate>")`. `toDate` nằm trong khoá để
  một lượt tính mới (ngày dữ liệu mới) không bị chặn bởi job của lượt cũ.
- Lô kế chỉ được xếp sau khi lô này ghi xong. Lô lỗi hoặc worker chết thì job được pg-boss thử lại (5 lần,
  lùi luỹ thừa từ 30 giây; heartbeat 30 giây); upsert nên chạy lại an toàn; xếp lô kế lần hai trả `null`.
- Khởi động: lượt quét trong `main.ts` lấy người từ `listSyncTargets` (hàm hệ thống, không mở RLS), mỗi người
  đọc khoảng ngày `daily_metrics` ∪ `sleeps` và số dòng `scores` ở phiên bản hiện hành dưới `withUserContext`;
  có ngày dữ liệu mà 0 dòng thì xếp lô đầu `{ cursorDate: ngày đầu, toDate: ngày cuối có dữ liệu }`. Lỗi một
  người chỉ ghi vào kết quả; lỗi cả lượt quét chỉ ghi log (worker vẫn chạy).
- Điểm phiên bản cũ: `saveScores` chỉ xoá dòng cùng `algo_version` trong các ngày của lô, nên dòng phiên bản
  khác không bị chạm; API chọn phiên bản theo `pickAlgoVersion` và vẫn đọc được trong lúc chạy.
- Biến dev `KINETIQ_DEV_ALGO_VERSION=X.Y.Z` chỉ đổi nhãn (công thức vẫn là bản hiện hành); đặt khi
  `NODE_ENV=production` hoặc sai dạng thì worker và `scores:recompute-all` từ chối chạy. Job mang phiên bản khác
  phiên bản worker đang tính bị bỏ qua có cảnh báo (không ghi nhãn sai). Handler `recompute-scores` và
  `scores:recompute` vẫn dùng `ALGO_VERSION`, không đọc biến này.

## Manual test

Chạy 11/12/2026, 30 ngày dữ liệu spike (16/10–14/11) cho hai người thử qua máy chủ giả lập 4778; 6/6 ca đạt.
Chi tiết ở [manual-tests/67-recompute-history.md](../manual-tests/67-recompute-history.md#kết-quả-lần-chạy-của-agent-phát-triển),
evidence ở [evidence/67-history/](../evidence/67-history/).

- Chạy trọn: 3 lô mỗi người (29, 36, 6 dòng), 71 dòng `1.1.0` mỗi người (recovery 17, sleep 24, strain 30); mỗi
  lô khoảng 1 giây.
- Biến dev `1.1.1`: dòng `1.1.0` giữ 71 và cùng băm trong lúc `1.1.1` tăng 0, 29, 65, 71; băm nội dung bằng nhau.
- Giết (`kill -9`) giữa lô 2: 29 dòng đã ghi; khởi động lại, pg-boss thử lại lô 2 (`retry 1`) sau 124 giây, 71 dòng,
  0 khoá trùng.
- Chạy lại: bảng không đổi (284 dòng, cùng băm có `id`, `created_at`), bằng cả một lần `scores:recompute` 30 ngày.
- RLS: job của B không đổi dòng nào của A (0/284 ghi lại); A đọc 0 dòng B, UPDATE 0, DELETE 0, INSERT bị chặn.

## Quyết định và điểm cần lưu ý

- Lượt quét chỉ thấy người có kết nối nguồn `active` (cùng danh sách với lịch đồng bộ). Người có dữ liệu nhưng
  kết nối hết hạn không được quét tự động; `scores:recompute-all --user <id>` cũng dùng danh sách này. Muốn bao
  cả họ cần thêm một hàm hệ thống trong `packages/db` (ngoài phạm vi được giao).
- Người đã có dòng ở phiên bản hiện hành (kể cả khi lượt trước dừng nửa chừng) bị quét bỏ qua; việc chạy tiếp là
  của pg-boss thử lại. Lượt hỏng hết 5 lần thử thì cần `scores:recompute-all -- --user <id> --force` (xoá job
  cũ cùng khoá nếu còn trong 30 ngày giữ lại, hoặc đổi `toDate` bằng ngày dữ liệu mới).
- Hàng đợi mới cần `pnpm --filter @kinetiq/worker queue:migrate` ở mọi database đã có; worker thiếu hàng đợi sẽ
  dừng và báo cách sửa (cơ chế sẵn có).
- Lúc kết nối nguồn mới (chưa có điểm nào), việc tính điểm ban đầu vẫn do `recompute-scores` sau mỗi lần đồng bộ;
  lượt khởi động chỉ lo phiên bản công thức mới.
- Ca MT-67-03 cho thấy thời gian phục hồi ~2 phút sau `kill -9` (heartbeat 30 giây cộng chu kỳ giám sát của
  pg-boss); chấp nhận được cho tác vụ nền.
- Chưa cập nhật checkbox trong `phase-05-history-and-spike.md` và bảng trong `plan.md` (tệp dùng chung, phiên
  điều phối gộp). `apps/worker/.env.example` được thêm dòng ghi chú biến dev.

## Kiểm tra

`pnpm build && pnpm lint && pnpm typecheck && pnpm test` xanh (lint chỉ còn cảnh báo cũ của `apps/web`). Test
mới là `it.todo` theo yêu cầu; test thật hiện có của `packages/scoring` vẫn xanh.

Đã dừng worker (SIGTERM, hoặc `kill -9` theo mã tiến trình trong log ở ca giết) và máy chủ giả lập; cổng 4778
trống. Database `kinetiq_e3_history` giữ nguyên cùng ba người thử và job.
