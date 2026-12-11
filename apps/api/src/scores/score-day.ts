import { BASELINE_DAYS_REQUIRED, type ScoreCalibration, type ScoreRow } from "@kinetiq/contracts";
import { calibrationStage } from "@kinetiq/scoring";

/*
 * Hàm thuần của `GET /api/scores/:date`: chọn phiên bản công thức để đọc và dựng `calibration`.
 */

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
