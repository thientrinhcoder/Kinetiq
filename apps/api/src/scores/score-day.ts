import {
  BASELINE_DAYS_REQUIRED,
  ScoreKindSchema,
  scoreDayFromRows,
  type ScoreCalibration,
  type ScoreDay,
  type ScoreRow,
} from "@kinetiq/contracts";
import type { scores } from "@kinetiq/db";
import { ALGO_VERSION, calibrationStage } from "@kinetiq/scoring";

/*
 * Hàm thuần dùng chung của `GET /api/scores/:date` và `GET /api/today`: chọn phiên bản công thức để đọc,
 * dựng `calibration` và ghép các dòng `scores` thành `ScoreDay`.
 */

/** Cửa sổ đếm ngày có dữ liệu cho `calibration.daysCollected` (Spec §2: nền 28 ngày). */
export const DATA_WINDOW_DAYS = 28;

function semverParts(version: string): number[] {
  return version.split(".").map((part) => Number.parseInt(part, 10) || 0);
}

/** So sánh semver theo từng số (`1.10.0` mới hơn `1.9.0`); âm khi `a` cũ hơn `b`. */
export function compareSemver(a: string, b: string): number {
  const x = semverParts(a);
  const y = semverParts(b);
  for (let index = 0; index < Math.max(x.length, y.length); index += 1) {
    const diff = (x[index] ?? 0) - (y[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Phiên bản để đọc trong các phiên bản đã có của một ngày: `current` nếu có, không thì phiên bản mới
 * nhất. Chưa có phiên bản nào thì `null`.
 */
export function pickAlgoVersion(available: Iterable<string>, current: string): string | null {
  let newest: string | null = null;
  for (const version of available) {
    if (version === current) return current;
    if (newest === null || compareSemver(version, newest) > 0) newest = version;
  }
  return newest;
}

const STAGE_RANGE = {
  learning: { min: 0, max: 6 },
  provisional: { min: 7, max: BASELINE_DAYS_REQUIRED - 1 },
  full: { min: BASELINE_DAYS_REQUIRED, max: BASELINE_DAYS_REQUIRED },
} as const;

/**
 * Trạng thái hiệu chỉnh của một ngày. `daysWithData`: số ngày có `sleeps` hoặc `daily_metrics` trong 28
 * ngày trước ngày đó.
 * - Chưa có dòng điểm nào: `learning`, `daysCollected` = `daysWithData` chặn trên 14.
 * - Có dòng Hồi phục với `confidence`: giai đoạn theo `confidence` của dòng đó (điểm đã tính với nền nào
 *   thì giải thích theo nền đó); không có dòng, hoặc dòng không điểm (`confidence` null) thì theo số ngày
 *   (`calibrationStage` của `@kinetiq/scoring`).
 *   `daysCollected` kẹp vào khoảng của giai đoạn để chip "x/14 ngày" không mâu thuẫn với giai đoạn.
 */
export function calibrationFor(rows: ReadonlyArray<Pick<ScoreRow, "kind" | "confidence">>, daysWithData: number): ScoreCalibration {
  const days = Math.max(0, Math.min(Math.trunc(daysWithData), BASELINE_DAYS_REQUIRED));
  if (rows.length === 0) return { stage: "learning", daysCollected: days, daysRequired: BASELINE_DAYS_REQUIRED };
  const recovery = rows.find((row) => row.kind === "recovery");
  const stage = recovery?.confidence ?? calibrationStage(days);
  const range = STAGE_RANGE[stage];
  return {
    stage,
    daysCollected: Math.max(range.min, Math.min(days, range.max)),
    daysRequired: BASELINE_DAYS_REQUIRED,
  };
}

/**
 * Các loại điểm có endpoint riêng (`GET /api/stress/:date`, `GET /api/training-status/:date`, `GET /api/readiness/:date`) nên không nằm trong
 * `ScoreDay` và không quyết định phiên bản công thức của màn Hôm nay.
 */
const OWN_ENDPOINT_KINDS: readonly string[] = ["stress", "training_status", "readiness"];
export const inScoreDay = (row: { kind: string }): boolean => !OWN_ENDPOINT_KINDS.includes(row.kind);

type SelectedRow = Pick<typeof scores.$inferSelect, "kind" | "value" | "confidence" | "algoVersion" | "components">;

/** `kind`, `confidence` là text có CHECK ở database; kiểm lại theo hợp đồng trước khi ghép. `confidence` null là hợp lệ. */
export function toScoreRow(row: SelectedRow): ScoreRow {
  const { confidence } = row;
  if (confidence !== null && confidence !== "full" && confidence !== "provisional") {
    throw new Error(`ScoresService: confidence không hợp lệ "${confidence}"`);
  }
  return { ...row, kind: ScoreKindSchema.parse(row.kind), confidence };
}

/**
 * `ScoreDay` của `date` từ mọi dòng `scores` của ngày đó (mọi phiên bản công thức): đọc phiên bản
 * hiện hành nếu có, không thì phiên bản mới nhất, rồi ghép cùng `calibrationFor`. Dòng lệch hợp đồng ném lỗi.
 */
export function scoreDayFromStoredRows(date: string, allRows: readonly SelectedRow[], daysWithData: number): ScoreDay {
  const rows = allRows.filter(inScoreDay);
  const version = pickAlgoVersion(new Set(rows.map((row) => row.algoVersion)), ALGO_VERSION);
  const chosen: ScoreRow[] = rows.filter((row) => row.algoVersion === version).map(toScoreRow);
  return scoreDayFromRows(date, chosen, calibrationFor(chosen, daysWithData), ALGO_VERSION);
}
