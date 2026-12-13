import { EMPTY_VALUE, formatNumber } from "@/lib/format";
import { LABEL_FALLBACK_VI } from "@/lib/metrics/labels";

/*
 * Tên tiếng Việt của các mã thô Garmin trên màn chi tiết hoạt động (docs/design/metrics-strain.md mục 2.2,
 * 2.3): loại đoạn, loại bài sức mạnh, loại bước giáo án, cự ly thời gian tốt nhất. Mã lạ hiện
 * `Chưa có bản dịch`, không hiện chữ thô tiếng Anh. Tên buổi tập (`name`) không qua đây: giữ nguyên văn.
 */

const SPLIT_TYPE_LABELS: Readonly<Record<string, string>> = {
  RWD_RUN: "Chạy",
  RWD_WALK: "Đi bộ",
  RWD_STAND: "Đứng nghỉ",
  INTERVAL_WARMUP: "Khởi động",
  INTERVAL_COOLDOWN: "Thả lỏng",
  INTERVAL_RECOVERY: "Hồi phục",
  INTERVAL_REST: "Nghỉ",
};

const STRENGTH_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  SQUAT: "Squat",
  DEADLIFT: "Deadlift",
  BENCH_PRESS: "Đẩy ngực",
  LUNGE: "Chùng chân",
  PULL_UP: "Kéo xà",
  PUSH_UP: "Chống đẩy",
  ROW: "Kéo lưng",
  SHOULDER_PRESS: "Đẩy vai",
  CURL: "Cuốn tay",
  PLANK: "Plank",
  CORE: "Bài bụng",
};

const PLAN_STEP_LABELS: Readonly<Record<string, string>> = {
  warmup: "Khởi động",
  interval: "Bài chính",
  recovery: "Hồi phục",
  rest: "Nghỉ",
  cooldown: "Thả lỏng",
};

const BEST_SPLIT_LABELS: Readonly<Record<number, string>> = {
  1000: "1 km",
  1609: "1 dặm",
  5000: "5 km",
  10000: "10 km",
  21098: "Bán marathon",
};

/** Loại buổi có quãng đường: có ô Quãng đường, vùng công suất, thời gian tốt nhất (mục 2.1, 2.6). */
export const DISTANCE_ACTIVITY_TYPES: ReadonlySet<string> = new Set([
  "running",
  "trail_running",
  "treadmill_running",
  "walking",
  "hiking",
  "cycling",
  "indoor_cycling",
  "swimming",
  "lap_swimming",
]);

function lookup(table: Readonly<Record<string, string>>, key: string, normalize: (key: string) => string): string {
  const normalized = normalize(key);
  return Object.hasOwn(table, normalized) ? (table[normalized] ?? LABEL_FALLBACK_VI) : LABEL_FALLBACK_VI;
}

export const splitTypeLabel = (type: string) => lookup(SPLIT_TYPE_LABELS, type, (k) => k.trim().toUpperCase());
export const strengthCategoryLabel = (category: string) => lookup(STRENGTH_CATEGORY_LABELS, category, (k) => k.trim().toUpperCase());
export const planStepLabel = (type: string) => lookup(PLAN_STEP_LABELS, type, (k) => k.trim().toLowerCase());

/** `1000` → `1 km`, `1609` → `1 dặm`, `21098` → `Bán marathon`; cự ly lạ hiện số mét. */
export function bestSplitLabel(distanceM: number): string {
  return Object.hasOwn(BEST_SPLIT_LABELS, distanceM) ? (BEST_SPLIT_LABELS[distanceM] ?? "") : `${formatNumber(distanceM)} m`;
}

/** Thời gian tốt nhất từ số giây: `312` → `5:12`, `5025` → `1:23:45`; không hợp lệ → `—`. */
export function formatSplitTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return EMPTY_VALUE;
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
}
