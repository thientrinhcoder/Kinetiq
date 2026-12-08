// Tính lại điểm của một người cho các ngày sinh lý có dữ liệu vừa đổi (dữ liệu về muộn, đồng bộ lại).
// Bản này chưa có công thức: chỉ kiểm đầu vào, ghi một dòng log có cấu trúc các ngày nhận được và trả
// số ngày. Công thức điểm (epic E3) thay thân `recomputeScores`, giữ nguyên chữ ký.

export interface RecomputeScoresInput {
  userId: string;
  /** Ngày sinh lý `YYYY-MM-DD` (giờ Việt Nam). */
  dates: readonly string[];
}

export interface RecomputeScoresResult {
  /** Số ngày (không trùng) đã xử lý. */
  recomputedDays: number;
}

/** Bản ghi log có cấu trúc của một lần tính lại điểm. */
export interface RecomputeScoresLogEntry {
  event: "scores.recompute";
  userId: string;
  dates: string[];
  recomputedDays: number;
  /** `pending`: công thức điểm chưa có, chưa ghi bảng `scores`. */
  scoring: "pending";
}

export interface RecomputeScoresDeps {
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
 * Tính lại điểm cho `dates` của `userId`. Ngày trùng chỉ tính một lần. Ném `RangeError` khi thiếu
 * `userId`, danh sách ngày rỗng hoặc có ngày sai dạng (lỗi của code gọi, không bỏ qua lặng lẽ).
 */
export async function recomputeScores(
  input: RecomputeScoresInput,
  deps: RecomputeScoresDeps = {},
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
  const dates = [...new Set(input.dates)].sort();
  (deps.log ?? defaultLog)({
    event: "scores.recompute",
    userId: input.userId,
    dates,
    recomputedDays: dates.length,
    scoring: "pending",
  });
  return { recomputedDays: dates.length };
}
