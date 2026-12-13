// Trạng thái tập luyện của một ngày sinh lý từ dữ liệu `scoreDay` đã đọc (Spec §19).
//
// Chuỗi tải dựng riêng, độc lập với cửa sổ 32 ngày của Strain: từ ngày có dữ liệu đầu tiên nhưng không xa hơn
// `TRAINING_STATUS.lookbackDays` ngày trước D. Tải ngày cộng mọi buổi (cả buổi phụ chồng giờ). Tải buổi lấy Training Load của nguồn; chỉ buổi thiếu số đó mới tính
// TRIMP buổi, và TRIMP đó dùng nền nhịp nghỉ đầy đủ của chính ngày của buổi (không bị cắt theo cửa sổ), để một buổi
// cho cùng tải dù tính lại ở ngày nào.
import { computeBaseline } from "./baseline.js";
import { byDay, dateOf } from "./day-index.js";
import { BASELINE, TRAINING_STATUS } from "./params/v1.js";
import type { ScoreDayInput } from "./score-day.js";
import { computeDayStrain } from "./strain.js";
import {
  computeTrainingStatus,
  resolveSessionLoad,
  type TrainingDay,
  type TrainingSession,
  type TrainingStatusLabel,
  type TrainingStatusRule,
  type Vo2MaxMeasure,
  type Vo2Trend,
} from "./training-status.js";
import type { BaselineValue, ScoreFlag, StrainResult } from "./types.js";
import { validateDay } from "./validate.js";

/** `components` của dòng `training_status`; `value` của dòng là ACWR. */
export interface StoredTrainingStatusComponents {
  /** Nhãn hiển thị, đã qua quy tắc ổn định 2 ngày. */
  label: TrainingStatusLabel;
  /** Kết quả thô của ngày. Khác `label` nghĩa là nhãn mới đang chờ ngày thứ hai. */
  rawLabel: TrainingStatusLabel;
  /** Luật 1–7 của kết quả thô (Spec §19.2). */
  rule: TrainingStatusRule;
  acwr: number;
  acuteLoad: number;
  chronicLoad: number;
  chainDays: number;
  validSessions14d: number;
  hrvStatus: string | null;
  hrvBad: boolean;
  vo2: {
    trend: Vo2Trend;
    delta: number | null;
    first: Vo2MaxMeasure | null;
    last: Vo2MaxMeasure | null;
  };
  /** Buổi của 7 ngày cuối kèm nguồn tải, mới nhất trước. */
  sessions: TrainingSession[];
  flags: ScoreFlag[];
}

export interface TrainingStatusRecord {
  value: number;
  confidence: "full";
  components: StoredTrainingStatusComponents;
}

/** Chuỗi tải của Trạng thái tập luyện cho ngày `today`, kèm giờ kết thúc của từng buổi (Sẵn sàng tập cần giờ này). */
export interface TrainingChain {
  /** Liền nhau tăng dần, phần tử cuối là ngày tính; buổi nào cũng có `load` hoặc `source = "missing"`. */
  days: TrainingDay[];
  /** Giờ kết thúc của buổi theo mã buổi. */
  endOf: ReadonlyMap<string, Date>;
}

/**
 * Dựng chuỗi tải tới `today` (số ngày của `input.date`): từ ngày có dữ liệu đầu tiên nhưng không xa hơn
 * `TRAINING_STATUS.lookbackDays` ngày trước. Không có ngày nào có dữ liệu thì `null`.
 */
export function buildTrainingChain(input: ScoreDayInput, today: number): TrainingChain | null {
  const lo = today - TRAINING_STATUS.lookbackDays;
  const hr = byDay(input.hrDays, lo, today);
  const hasData = (d: number) => {
    const day = hr.get(d);
    return day !== undefined && (day.samples.length > 0 || day.activities.length > 0 || (day.otherActivities?.length ?? 0) > 0);
  };
  let start = lo;
  while (start <= today && !hasData(start)) start += 1;
  if (start > today) return null;

  const hrvOf = byDay(input.metrics, lo, today);

  // Nền nhịp nghỉ đầy đủ của từng ngày trong chuỗi, dựng khi cần TRIMP dự phòng (hiếm).
  let wide: { resting: BaselineValue[]; maxHr: Map<number, number> } | null = null;
  const wideContext = () => {
    if (wide) return wide;
    const from = lo - BASELINE.windowDays;
    const sleeps = byDay(input.sleeps, from, today + 1);
    const metrics = byDay(input.metrics, from, today + 1);
    const resting: BaselineValue[] = [];
    for (let d = from; d <= today; d += 1) {
      const value = validateDay({
        mainSleep: sleeps.get(d) ? { asleepMin: sleeps.get(d)!.asleepMin } : null,
        hrvNightMs: metrics.get(d)?.hrvNightMs ?? null,
        restingHrBpm: metrics.get(d)?.restingHrBpm ?? null,
        respirationBrpm: sleeps.get(d)?.respirationBrpm ?? null,
      }).baseline.restingHr;
      if (value !== null) resting.push({ date: dateOf(d), value });
    }
    const maxHr = new Map<number, number>();
    for (const [d, row] of byDay(input.dailyMaxHr, from, today)) maxHr.set(d, row.bpm);
    wide = { resting, maxHr };
    return wide;
  };
  const strainCache = new Map<number, StrainResult>();
  const trimpOfSession = (d: number, activityId: string): number | null => {
    let strain = strainCache.get(d);
    if (!strain) {
      const ctx = wideContext();
      let maxHr28: number | null = null;
      for (let k = d - BASELINE.windowDays; k < d; k += 1) {
        const bpm = ctx.maxHr.get(k);
        if (bpm !== undefined && Number.isFinite(bpm) && (maxHr28 === null || bpm > maxHr28)) maxHr28 = bpm;
      }
      const day = hr.get(d)!;
      strain = computeDayStrain({
        day: { ...day, activities: [...day.activities, ...(day.otherActivities ?? [])] },
        profile: input.profile,
        hrRestBpm: computeBaseline(ctx.resting, dateOf(d), BASELINE.sigmaFloor.restingHr).mu,
        maxHr28dBpm: maxHr28,
        bodyWeightKg: input.bodyWeightKg,
      });
      strainCache.set(d, strain);
    }
    if (strain.flags.includes("strain_not_computable")) return null;
    return strain.activities.find((a) => a.activityId === activityId)?.trimp ?? null;
  };

  const days: TrainingDay[] = [];
  const endOf = new Map<string, Date>();
  for (let d = start; d <= today; d += 1) {
    const date = dateOf(d);
    const day = hr.get(d);
    const sessions: TrainingSession[] = [...(day?.activities ?? []), ...(day?.otherActivities ?? [])].map((a) => {
      endOf.set(a.id, new Date(a.start.getTime() + Math.max(0, a.durationSec) * 1000));
      const sourceLoad = a.trainingLoad ?? null;
      const resolved = resolveSessionLoad(sourceLoad, sourceLoad === null ? trimpOfSession(d, a.id) : null);
      return { id: a.id, type: a.type, name: a.name, date, ...resolved };
    });
    days.push({ date, sessions, hrvStatus: hrvOf.get(d)?.hrvStatus?.trim().toUpperCase() || null });
  }

  return { days, endOf };
}

/** Cho `scoreDay`: `today` là số ngày của `input.date`. Không có ngày nào có dữ liệu thì `null`. */
export function scoreTrainingStatusDay(input: ScoreDayInput, today: number): TrainingStatusRecord | null {
  const chain = buildTrainingChain(input, today);
  if (!chain) return null;
  const result = computeTrainingStatus({ days: chain.days, vo2Max: input.vo2Max ?? [] });
  return {
    value: result.acwr,
    confidence: "full",
    components: {
      label: result.label,
      rawLabel: result.rawLabel,
      rule: result.rule,
      acwr: result.acwr,
      acuteLoad: result.acute,
      chronicLoad: result.chronic,
      chainDays: result.chainDays,
      validSessions14d: result.validSessions14d,
      hrvStatus: result.hrvStatus,
      hrvBad: result.hrvBad,
      vo2: { trend: result.vo2.trend, delta: result.vo2.delta, first: result.vo2.first, last: result.vo2.last },
      sessions: result.sessions,
      flags: result.flags,
    },
  };
}
