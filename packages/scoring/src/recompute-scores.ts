// Tính lại điểm của một người cho các ngày sinh lý có dữ liệu vừa đổi (dữ liệu về muộn, đồng bộ lại,
// hồ sơ đổi). Phần thuần: kiểm đầu vào, gọi `deps.load` một lần cho mọi ngày, `scoreDay` từng ngày theo
// thứ tự tăng dần, rồi `deps.save` một lần. Đọc, ghi DB do lớp gọi (worker) cung cấp qua `deps`.
//
// Tất định: cùng dữ liệu đọc được (kể cả `stress.avg` đã lưu của các ngày trước) cho cùng các dòng ghi.
// `scoreDay` đọc dữ liệu thô tới 112 ngày trước D cho chuỗi tải của Strain và Trạng thái tập luyện (thêm nền 28 ngày
// phía trước, VO2 max từ 40 ngày trước), nên khoảng đọc của `deps.load` phải phủ chừng đó, không chỉ vài chục ngày.
// Ngoại lệ duy nhất không đọc từ dữ liệu thô là `stress.avg` của các ngày trước (`stressHistory`).
import { ALGO_VERSION } from "./params/v1.js";
import { scoreDay, type ScoreDataset, type ScoreDayRecord } from "./score-day.js";

export interface RecomputeScoresInput {
  userId: string;
  /** Ngày sinh lý `YYYY-MM-DD` (giờ Việt Nam). */
  dates: readonly string[];
  /**
   * Nhãn `algo_version` của các dòng ghi; mặc định `ALGO_VERSION`. Chỉ để tính lại lịch sử cho một
   * phiên bản đã chọn (job `recompute-history`); công thức luôn là bản hiện hành.
   */
  algoVersion?: string;
}

export interface RecomputeScoresResult {
  /** Số ngày (không trùng) đã xử lý. */
  recomputedDays: number;
  /** Số dòng `scores` đã ghi (upsert). */
  savedRows: number;
}

/** Một dòng bảng `scores` (khoá `user_id, score_date, kind, algo_version`). */
export interface ScoreRow {
  userId: string;
  scoreDate: string;
  kind: ScoreDayRecord["kind"];
  algoVersion: string;
  /** Số thực, không làm tròn; `null` khi ngày có dòng nhưng không tính được điểm. */
  value: number | null;
  confidence: ScoreDayRecord["confidence"];
  components: ScoreDayRecord["components"];
}

/**
 * Phạm vi một lần ghi: mọi ngày đã tính lại. Lớp lưu upsert `rows`, rồi xoá dòng cùng `algoVersion` của
 * các ngày này mà kind không còn trong `rows` (ví dụ ngày mất HRV), để bảng `scores` luôn khớp lần tính
 * mới nhất.
 */
export interface SaveScoresScope {
  userId: string;
  /** Tăng dần, không trùng. */
  dates: readonly string[];
  algoVersion: string;
}

/** Bản ghi log có cấu trúc của một lần tính lại điểm; không chứa số đo sức khoẻ. */
export interface RecomputeScoresLogEntry {
  event: "scores.recompute";
  userId: string;
  dates: string[];
  recomputedDays: number;
  savedRows: number;
  algoVersion: string;
}

export interface RecomputeScoresDeps {
  /**
   * Đọc dữ liệu của người đó đủ cho `scoreDay` mọi ngày trong `dates` (tăng dần, không trùng): dữ liệu thô từ
   * 112 ngày (cộng nền 28 ngày) trước ngày nhỏ nhất tới ngày lớn nhất + 1, VO2 max từ 40 ngày trước.
   * `stressHistory` là điểm `stress` đã lưu ở đúng `algoVersion` này (29 ngày trước ngày nhỏ nhất tới ngày lớn nhất).
   */
  load(userId: string, dates: readonly string[], algoVersion: string): Promise<ScoreDataset>;
  /** Ghi các dòng của mọi ngày trong `scope.dates` trong một transaction. */
  save(rows: readonly ScoreRow[], scope: SaveScoresScope): Promise<void>;
  /** Mặc định: một dòng JSON ra stdout. */
  log?: (entry: RecomputeScoresLogEntry) => void;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

const defaultLog = (entry: RecomputeScoresLogEntry): void => {
  console.log(JSON.stringify(entry));
};

/**
 * Tính lại điểm cho `dates` của `userId` và ghi bằng `deps.save`. Ngày trùng chỉ tính một lần. Ném
 * `RangeError` khi thiếu `userId`, danh sách ngày rỗng hoặc có ngày sai dạng (lỗi của code gọi, không
 * bỏ qua lặng lẽ); lỗi của `load`, `save` được ném lại.
 */
export async function recomputeScores(
  input: RecomputeScoresInput,
  deps: RecomputeScoresDeps,
): Promise<RecomputeScoresResult> {
  if (typeof input.userId !== "string" || !input.userId.trim()) {
    throw new RangeError("Tính lại điểm cần userId.");
  }
  if (!Array.isArray(input.dates) || input.dates.length === 0) {
    throw new RangeError("Tính lại điểm cần ít nhất một ngày.");
  }
  const invalid = input.dates.find((d) => !isCalendarDate(d));
  if (invalid !== undefined) {
    throw new RangeError(`Ngày "${String(invalid)}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  const algoVersion = input.algoVersion ?? ALGO_VERSION;
  if (!algoVersion.trim()) throw new RangeError("Tính lại điểm cần algoVersion không rỗng.");
  const dates = [...new Set(input.dates)].sort();
  const dataset = await deps.load(input.userId, dates, algoVersion);

  // Các ngày tính theo thứ tự tăng dần; căng thẳng vừa tính của ngày trước vào nền căng thẳng của ngày sau trong
  // cùng lần chạy, kể cả khi dòng đã lưu còn là bản cũ.
  const stressHistory = new Map((dataset.stressHistory ?? []).map((h) => [h.date, h]));
  const rows: ScoreRow[] = [];
  for (const date of dates) {
    const { records } = scoreDay({ ...dataset, stressHistory: [...stressHistory.values()], date });
    const stress = records.find((r) => r.kind === "stress");
    if (stress) stressHistory.set(date, { date, avg: stress.value, coverage: stress.components.coverage });
    else stressHistory.delete(date);
    for (const record of records) {
      rows.push({
        userId: input.userId,
        scoreDate: date,
        kind: record.kind,
        algoVersion,
        value: record.value,
        confidence: record.confidence,
        components: record.components,
      });
    }
  }
  await deps.save(rows, { userId: input.userId, dates, algoVersion });

  (deps.log ?? defaultLog)({
    event: "scores.recompute",
    userId: input.userId,
    dates,
    recomputedDays: dates.length,
    savedRows: rows.length,
    algoVersion,
  });
  return { recomputedDays: dates.length, savedRows: rows.length };
}
