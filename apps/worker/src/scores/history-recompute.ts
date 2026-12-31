// Tính lại điểm lịch sử theo lô: mỗi job `recompute-history` tính một lô 14 ngày của một người qua
// `recomputeUserScores`, rồi xếp lô kế tiếp với id cố định. Lỗi giữa chừng thì pg-boss thử lại đúng lô
// đó; upsert theo khoá tự nhiên `(user, ngày, kind, algo_version)` nên chạy lại không sinh dòng trùng,
// và dòng của phiên bản khác không bị đọc, sửa hay xoá nên API vẫn đọc được điểm cũ trong lúc chạy.
import { listSyncTargets, type Database, type UserTransaction } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { transactionExecutor } from "../boss.js";
import { recomputeUserStress } from "../derived/recompute-user-derived.js";
import {
  assertRecomputeHistoryJob,
  sendRecomputeDerived,
  sendRecomputeHistory,
  type JobSender,
  type RecomputeHistoryJob,
} from "../queues.js";
import { historyBatch, historyBatchCount } from "./history-batches.js";
import { countScoresAtVersion, readDataDayRange, readDataDayRangeIn } from "./history-store.js";
import { recomputeUserScores } from "./recompute-user-scores.js";

export type RecomputeHistoryBatchResult =
  /** Đã tính lô; `nextJobId` là job lô kế tiếp (`null` khi hết lượt hoặc lô kế đã được xếp từ trước). */
  | {
      status: "done";
      days: number;
      savedRows: number;
      deletedRows: number;
      last: boolean;
      nextJobId: string | null;
      /** Job `recompute-derived` cả chuỗi xếp ở lô cuối; `null` khi chưa phải lô cuối hoặc đã xếp từ trước. */
      derivedJobId: string | null;
    }
  /** Job của phiên bản không còn là phiên bản worker này tính: bỏ qua, không ghi gì. */
  | { status: "stale"; jobVersion: string; currentVersion: string };

/**
 * Xử lý một job `recompute-history`. Lỗi đọc, ghi DB hoặc xếp lô kế được ném lại để pg-boss thử lại
 * đúng lô này; lô kế chỉ được xếp sau khi lô này đã ghi xong, nên không có lô nào bị nhảy qua.
 * `currentVersion`: phiên bản worker đang tính (xem `resolveHistoryAlgoVersion`); job của phiên bản khác
 * (ví dụ job dev còn sót sau khi worker khởi động lại không có biến dev) bị bỏ qua để không ghi nhãn sai.
 * Lô cuối xếp `recompute-derived` cả chuỗi (id cố định từ `jobId`) để Năng lượng lịch sử đọc Hồi phục của
 * phiên bản mới; chỉ khi phiên bản là `ALGO_VERSION` (nhãn dev không phải bản `recompute-derived` đọc).
 */
export async function processRecomputeHistoryJob(
  db: Database,
  boss: JobSender,
  data: unknown,
  options: { currentVersion: string; jobId: string },
): Promise<RecomputeHistoryBatchResult> {
  assertRecomputeHistoryJob(data);
  if (data.algoVersion !== options.currentVersion) {
    return { status: "stale", jobVersion: data.algoVersion, currentVersion: options.currentVersion };
  }
  const batch = historyBatch(data.cursorDate, data.toDate);
  // Căng thẳng của lô (và ngày sau) trước điểm: Sẵn sàng tập đọc Căng thẳng D − 1, và các lô chạy lần lượt nên
  // nền 28 ngày trước lô đã có từ các lô trước.
  const stress = await recomputeUserStress(db, { userId: data.userId, dates: batch.dates });
  const result = stress.userGone
    ? { recomputedDays: 0, savedRows: 0, deletedRows: 0, userGone: true as const }
    : await recomputeUserScores(
        db,
        { userId: data.userId, dates: batch.dates, algoVersion: data.algoVersion },
        { log: () => undefined },
      );
  // Người dùng đã bị xoá thì dừng chuỗi lô, không xếp lô kế tiếp.
  const nextJobId = batch.nextCursorDate && !result.userGone
    ? await sendRecomputeHistory(boss, { ...data, cursorDate: batch.nextCursorDate })
    : null;
  const last = batch.nextCursorDate === null || result.userGone === true;
  const derivedJobId = batch.nextCursorDate === null && !result.userGone && data.algoVersion === ALGO_VERSION
    ? await sendRecomputeDerived(boss, { userId: data.userId, dates: batch.dates, full: true }, { afterJobId: options.jobId })
    : null;
  return {
    status: "done",
    days: result.recomputedDays,
    savedRows: result.savedRows,
    deletedRows: result.deletedRows,
    last,
    nextJobId,
    derivedJobId,
  };
}

export type StartHistoryRecomputeOutcome =
  | { userId: string; action: "started"; from: string; to: string; batches: number; jobId: string }
  /** Lô đầu của lượt này đã được xếp trước đó (cùng người, phiên bản, ngày đầu và ngày cuối). */
  | { userId: string; action: "exists"; from: string; to: string }
  | { userId: string; action: "skipped"; reason: "no-data-days" | "has-scores" }
  | { userId: string; action: "failed"; message: string };

/**
 * Bắt đầu tính lại lịch sử cho một người: từ ngày có dữ liệu sớm nhất (hoặc `from` nếu muộn hơn) tới
 * ngày muộn nhất, ở `algoVersion`. Người chưa có ngày dữ liệu nào thì bỏ qua; người đã có điểm ở phiên
 * bản đó cũng bỏ qua trừ khi `force` (tính lại, vẫn an toàn vì upsert). Lượt `force` mang `requestId`
 * (mặc định là thời điểm xếp) nên không bị khoá chống trùng của lượt cùng khoảng ngày đã chạy trước đó chặn.
 * `from` dùng khi chỉ các ngày từ đó trở đi có dữ liệu chuẩn hoá đổi (điểm các ngày trước không đổi).
 */
export async function startHistoryRecompute(
  db: Database,
  boss: JobSender,
  options: { userId: string; algoVersion: string; force?: boolean; from?: string; requestId?: string },
): Promise<StartHistoryRecomputeOutcome> {
  const { userId, algoVersion } = options;
  const range = await readDataDayRange(db, userId, "garmin");
  if (!range) return { userId, action: "skipped", reason: "no-data-days" };
  if (!options.force && (await countScoresAtVersion(db, userId, algoVersion)) > 0) {
    return { userId, action: "skipped", reason: "has-scores" };
  }
  const cursorDate = options.from && options.from > range.from ? options.from : range.from;
  if (cursorDate > range.to) return { userId, action: "skipped", reason: "no-data-days" };
  const requestId = options.requestId ?? (options.force ? new Date().toISOString() : undefined);
  const job: RecomputeHistoryJob = {
    userId,
    algoVersion,
    cursorDate,
    toDate: range.to,
    ...(requestId ? { requestId } : {}),
  };
  const jobId = await sendRecomputeHistory(boss, job);
  if (!jobId) return { userId, action: "exists", from: cursorDate, to: range.to };
  return { userId, action: "started", from: cursorDate, to: range.to, batches: historyBatchCount(cursorDate, range.to), jobId };
}

/**
 * Xếp lượt tính lại cưỡng bức từ `from` trong transaction đang mở của chính người đó: transaction commit thì job chắc
 * chắn có, huỷ thì không có cả hai. `requestId` cố định nên gọi lại không sinh lượt thứ hai (trả `null`).
 */
export async function enqueueHistoryRecompute(
  tx: UserTransaction,
  boss: JobSender,
  options: { userId: string; algoVersion: string; from: string; requestId: string },
): Promise<string | null> {
  const { userId, algoVersion, requestId } = options;
  const range = await readDataDayRangeIn(tx, userId, "garmin");
  if (!range) return null;
  const cursorDate = options.from > range.from ? options.from : range.from;
  if (cursorDate > range.to) return null;
  return sendRecomputeHistory(boss, { userId, algoVersion, cursorDate, toDate: range.to, requestId }, { db: transactionExecutor(tx) });
}

/**
 * Khởi động tính lại lịch sử cho mọi người có kết nối nguồn đang hoạt động (cùng danh sách với lịch
 * đồng bộ, đọc bằng hàm hệ thống nên không cần ngữ cảnh người dùng) mà có ngày dữ liệu nhưng chưa có
 * điểm ở `algoVersion`. Lỗi của một người được ghi nhận trong kết quả, không chặn người khác.
 */
export async function startPendingHistoryRecomputes(
  db: Database,
  boss: JobSender,
  options: { algoVersion: string; userId?: string; force?: boolean },
): Promise<StartHistoryRecomputeOutcome[]> {
  const targets = await listSyncTargets(db);
  const userIds = [...new Set(targets.map((t) => t.userId))].filter((id) => !options.userId || id === options.userId);
  const outcomes: StartHistoryRecomputeOutcome[] = [];
  for (const userId of userIds) {
    try {
      outcomes.push(
        await startHistoryRecompute(db, boss, {
          userId,
          algoVersion: options.algoVersion,
          ...(options.force ? { force: true } : {}),
        }),
      );
    } catch (error) {
      outcomes.push({ userId, action: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  }
  return outcomes;
}
