// Chi tiết buổi tập: gộp phần tử `activities-search` (S) với `activity-detail` (D, `summaryDTO` và
// `splitSummaries`) khi đã kéo. Trường có ở cả hai lấy D trước (bản chi tiết), thiếu thì S. Chỉ đọc
// trường có tên trong danh mục mục 7; không đọc toạ độ, địa danh hay đường chạy dù payload còn chúng.
import { bool, first, gramsToKg, int, list, num, pick, str } from "./normalize-helpers.js";
import type {
  NormalizedActivityDetail,
  NormalizedActivitySplit,
  NormalizedBestSplit,
  NormalizedStrengthSet,
} from "./normalize-types.js";

/** Cự ly của `fastestSplit_<mét>` (1 km, 1 dặm, 5 km, 10 km, bán marathon). */
export const BEST_SPLIT_DISTANCES_M = [1000, 1609, 5000, 10000, 21098] as const;

export interface ActivityDetailInput {
  sourceActivityId: string;
  startAt: Date;
  /** Phần tử `activities-search` của buổi tập và id bản thô chứa nó. */
  search: { item: unknown; rawPayloadId: string };
  /** Payload `activity-detail` của buổi tập (nếu đã kéo) và id bản thô. */
  detail: { payload: unknown; rawPayloadId: string } | null;
}

function split(item: unknown): NormalizedActivitySplit {
  return {
    type: str(pick(item, "splitType")),
    durationSec: num(pick(item, "duration")),
    distanceM: num(pick(item, "distance")),
    avgSpeedMps: num(pick(item, "averageSpeed")),
    avgHr: num(pick(item, "averageHR")),
    maxHr: num(pick(item, "maxHR")),
    avgPowerW: num(pick(item, "averagePower")),
    avgCadence: first(num(pick(item, "averageRunCadence")), num(pick(item, "avgStepFrequency"))),
    elevationGainM: first(num(pick(item, "elevationGain")), num(pick(item, "totalAscent"))),
    kcal: num(pick(item, "calories")),
  };
}

function strengthSet(item: unknown): NormalizedStrengthSet | null {
  const category = str(pick(item, "category"));
  if (!category) return null;
  return {
    category,
    subCategory: str(pick(item, "subCategory")),
    sets: int(pick(item, "sets")),
    reps: int(pick(item, "reps")),
    maxWeightKg: gramsToKg(pick(item, "maxWeight")),
    volumeKg: gramsToKg(pick(item, "volume")),
  };
}

function bestSplits(search: unknown): NormalizedBestSplit[] {
  const out: NormalizedBestSplit[] = [];
  for (const distanceM of BEST_SPLIT_DISTANCES_M) {
    const durationSec = num(pick(search, `fastestSplit_${distanceM}`));
    if (durationSec !== null && durationSec > 0) out.push({ distanceM, durationSec });
  }
  return out;
}

/** Dòng `activity_details` của một buổi tập; `raw_payload_id` là bản chi tiết khi có, không thì bản tìm. */
export function buildActivityDetail({ sourceActivityId, startAt, search, detail }: ActivityDetailInput): NormalizedActivityDetail {
  const s = search.item;
  const d = detail ? pick(detail.payload, "summaryDTO") : undefined;
  /** Số của D (`summaryDTO`) trước, thiếu thì của S. */
  const ds = (dKey: string, sKey: string = dKey): number | null => first(num(pick(d, dKey)), num(pick(s, sKey)));
  /** Số của S trước, thiếu thì của D (trường S có tên riêng, ví dụ guồng chân, running dynamics). */
  const sd = (sKey: string, dKey: string): number | null => first(num(pick(s, sKey)), num(pick(d, dKey)));
  const round = (v: number | null): number | null => (v === null ? null : Math.round(v));
  const splitSource = detail ? list(detail.payload, "splitSummaries") : [];
  const splits = (splitSource.length > 0 ? splitSource : list(s, "splitSummaries")).map(split);

  return {
    sourceActivityId,
    rawPayloadId: detail?.rawPayloadId ?? search.rawPayloadId,
    startAt,
    detailFetched: detail !== null,
    isPr: first(bool(pick(s, "pr")), bool(pick(s, "isPR")), bool(pick(detail?.payload, "metadataDTO", "personalRecord"))),
    lapCount: first(int(pick(s, "lapCount")), int(pick(detail?.payload, "metadataDTO", "lapCount"))),
    movingSeconds: ds("movingDuration"),
    elapsedSeconds: ds("elapsedDuration"),
    speedAvgMps: ds("averageSpeed"),
    speedMaxMps: ds("maxSpeed"),
    gapMps: ds("avgGradeAdjustedSpeed"),
    hrMinBpm: round(num(pick(d, "minHR"))),
    powerAvgW: ds("averagePower", "avgPower"),
    powerMaxW: ds("maxPower"),
    powerNormW: ds("normalizedPower", "normPower"),
    powerZone1Seconds: num(pick(s, "powerTimeInZone_1")),
    powerZone2Seconds: num(pick(s, "powerTimeInZone_2")),
    powerZone3Seconds: num(pick(s, "powerTimeInZone_3")),
    powerZone4Seconds: num(pick(s, "powerTimeInZone_4")),
    powerZone5Seconds: num(pick(s, "powerTimeInZone_5")),
    cadenceAvgSpm: sd("averageRunningCadenceInStepsPerMinute", "averageRunCadence"),
    cadenceMaxSpm: sd("maxRunningCadenceInStepsPerMinute", "maxRunCadence"),
    groundContactMs: sd("avgGroundContactTime", "groundContactTime"),
    verticalOscillationCm: sd("avgVerticalOscillation", "verticalOscillation"),
    verticalRatioPct: sd("avgVerticalRatio", "verticalRatio"),
    strideLengthCm: sd("avgStrideLength", "strideLength"),
    elevationGainM: ds("elevationGain"),
    elevationLossM: ds("elevationLoss"),
    elevationMinM: ds("minElevation"),
    elevationMaxM: ds("maxElevation"),
    teAerobic: sd("aerobicTrainingEffect", "trainingEffect"),
    teAnaerobic: sd("anaerobicTrainingEffect", "anaerobicTrainingEffect"),
    teLabel: first(str(pick(s, "trainingEffectLabel")), str(pick(d, "trainingEffectLabel"))),
    vendorLoad: ds("activityTrainingLoad"),
    kcal: ds("calories"),
    kcalBmr: ds("bmrCalories"),
    intensityMinutesModerate: round(ds("moderateIntensityMinutes")),
    intensityMinutesVigorous: round(ds("vigorousIntensityMinutes")),
    bodyBatteryDelta: round(ds("differenceBodyBattery")),
    waterLossMl: ds("waterEstimated"),
    staminaBeginPct: num(pick(d, "beginPotentialStamina")),
    staminaEndPct: num(pick(d, "endPotentialStamina")),
    staminaMinPct: num(pick(d, "minAvailableStamina")),
    impactLoad: num(pick(d, "impactLoad")),
    tempAvgC: num(pick(d, "averageTemperature")),
    tempMinC: ds("minTemperature"),
    tempMaxC: ds("maxTemperature"),
    recoveryHrBpm: round(num(pick(d, "recoveryHeartRate"))),
    rpe: round(num(pick(d, "directWorkoutRpe"))),
    feel: round(num(pick(d, "directWorkoutFeel"))),
    compliancePct: num(pick(d, "directWorkoutComplianceScore")),
    totalSets: first(int(pick(s, "totalSets")), int(pick(d, "activeSets"))),
    totalReps: first(int(pick(s, "totalReps")), int(pick(d, "totalExerciseReps"))),
    splits,
    bestSplits: bestSplits(s),
    strengthSets: list(s, "summarizedExerciseSets")
      .map(strengthSet)
      .filter((x): x is NormalizedStrengthSet => x !== null),
  };
}
