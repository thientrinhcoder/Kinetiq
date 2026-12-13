// Nối `recomputeScores` (thuần, `@kinetiq/scoring`) với DB: đọc bằng `loadScoreDataset`, ghi bằng
// `saveScores`. Handler `recompute-scores` và lệnh dev `scores:recompute` dùng chung hàm này.
import type { Database, DataSource } from "@kinetiq/db";
import { recomputeScores, type RecomputeScoresInput, type RecomputeScoresLogEntry } from "@kinetiq/scoring";
import { loadScoreDataset, saveScores } from "./score-store.js";

export interface RecomputeUserScoresResult {
  recomputedDays: number;
  /** Số dòng `scores` đã upsert. */
  savedRows: number;
  /** Số dòng cùng `algo_version` bị xoá vì lần tính này không còn kind đó. */
  deletedRows: number;
  /** `true` khi người dùng đã bị xoá trước khi job chạy: không ghi gì và không thử lại. */
  userGone?: boolean;
}

/** Postgres báo vi phạm khoá ngoại `scores.user_id` khi người dùng đã bị xoá giữa lúc xếp job và lúc chạy. */
function isDeletedUserError(error: unknown): boolean {
  const own = error as { code?: unknown; constraint?: unknown; cause?: unknown };
  const cause = (typeof own.cause === "object" && own.cause !== null ? own.cause : {}) as {
    code?: unknown;
    constraint?: unknown;
  };
  const code = own.code ?? cause.code;
  const constraint = own.constraint ?? cause.constraint;
  return code === "23503" && constraint === "scores_user_id_user_id_fk";
}

export async function recomputeUserScores(
  db: Database,
  input: RecomputeScoresInput,
  options: { source?: DataSource; log?: (entry: RecomputeScoresLogEntry) => void } = {},
): Promise<RecomputeUserScoresResult> {
  let deletedRows = 0;
  try {
    const result = await recomputeScores(input, {
      load: (userId, dates, algoVersion) => loadScoreDataset(db, userId, dates, options.source ?? "garmin", algoVersion),
      save: async (rows, scope) => {
        deletedRows = (await saveScores(db, rows, scope)).deleted;
      },
      ...(options.log ? { log: options.log } : {}),
    });
    return { ...result, deletedRows };
  } catch (error) {
    // Thử lại không bao giờ thành công khi người dùng đã bị xoá, nên kết thúc job thay vì ném lỗi.
    if (isDeletedUserError(error)) return { recomputedDays: 0, savedRows: 0, deletedRows: 0, userGone: true };
    throw error;
  }
}
