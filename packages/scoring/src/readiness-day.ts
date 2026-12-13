// Sẵn sàng tập của một ngày sinh lý từ dữ liệu `scoreDay` đã đọc (Spec §20).
//
// Lấy từ ba nơi:
//   - Hồi phục, Sleep Score Garmin, nợ ngủ của ngày D: kết quả `scoreDay` vừa tính (lớp gọi truyền vào).
//   - ACWR cuối ngày D − 1 và các buổi tập gần đây: chuỗi tải 112 ngày của Trạng thái tập luyện (Spec §19.1), không
//     phải ACWR của Strain (mục 7), vì chuỗi đó là TRIMP cả ngày còn đây là tải buổi của nguồn.
//   - Căng thẳng hôm qua: điểm `stress` đã lưu của các ngày trước (`ScoreDataset.stressHistory`), không tính lại.
// Điểm cố định lúc thức dậy: buổi tập mới trong ngày D chỉ ảnh hưởng điểm của ngày sau (Spec §20.8).
import { computeBaseline, zScore } from "./baseline.js";
import { dateOf } from "./day-index.js";
import { ewmaSeries } from "./ewma.js";
import { LOAD, PHYSIOLOGICAL_DAY, READINESS, TRAINING_STATUS, VALIDITY } from "./params/v1.js";
import {
  computeReadiness,
  recoveryTime,
  type ReadinessBand,
  type ReadinessKey,
  type ReadinessPart,
  type RecoverySession,
  type RecoverySessionRemaining,
} from "./readiness.js";
import type { ScoreDayInput } from "./score-day.js";
import { buildTrainingChain } from "./training-status-day.js";
import { dayLoad, trainingAcwr } from "./training-status.js";
import type { LocalDate, ScoreFlag } from "./types.js";

const VN_OFFSET_MS = 7 * 3_600_000;

/** `stress.avg` đã lưu của một ngày kèm độ phủ nhịp tim, để dựng nền căng thẳng 28 ngày. */
export interface ScoreDayStressAvg {
  date: LocalDate;
  avg: number | null;
  /** Tỷ lệ cửa sổ có mẫu nhịp tim (0–1); dưới `VALIDITY.wearCoverageMin` thì ngày không dùng. */
  coverage: number;
}

/** `components` của dòng `readiness`; `value` của dòng là điểm Sẵn sàng tập. */
export interface StoredReadinessComponents {
  /** Dải theo điểm đã làm tròn. */
  band: ReadinessBand;
  /** Thành phần có dữ liệu kèm điểm, trọng số danh nghĩa, trọng số đã chia lại và phần góp vào điểm. */
  parts: ReadinessPart[];
  /** Thành phần không có dữ liệu hôm nay (trọng số đã chia lại cho phần còn lại). */
  missing: ReadinessKey[];
  /** Giờ hồi phục còn lại lúc thức dậy (0–96). */
  recoveryHours: number;
  /** Buổi còn giờ hồi phục, nhiều nhất trước. */
  recoverySessions: RecoverySessionRemaining[];
  /** ISO 8601 UTC: lúc thức dậy làm mốc tính giờ hồi phục. */
  wakeAt: string;
  flags: ScoreFlag[];
}

export interface ReadinessRecord {
  value: number;
  confidence: "provisional" | "full";
  components: StoredReadinessComponents;
}

/** Kết quả `scoreDay` mà Sẵn sàng tập cần. */
export interface ReadinessScoreContext {
  /** Hồi phục đã ghi (1–99); null khi ngày không có dòng Hồi phục có điểm. */
  recovery: number | null;
  /** Hồi phục mang nền 7–13 ngày ("Tạm tính"). */
  recoveryProvisional: boolean;
  vendorSleepScore: number | null;
  /** Nợ ngủ của đêm kết thúc sáng D (phút, đã chặn ở 60); null khi ngày không có giấc ngủ chính. */
  sleepDebtMin: number | null;
  /** Giờ thức dậy ngày D; null thì dùng 04:00 giờ Việt Nam (Spec §2.1). */
  wakeAt: Date | null;
}

/** Giờ thức dậy làm mốc: giờ dậy của giấc ngủ chính, không có thì 04:00 giờ Việt Nam của ngày D. */
export function wakeTime(date: LocalDate, mainSleepEnd: Date | null): Date {
  if (mainSleepEnd) return mainSleepEnd;
  return new Date(Date.parse(`${date}T00:00:00Z`) - VN_OFFSET_MS + PHYSIOLOGICAL_DAY.defaultBoundaryHour * 3_600_000);
}

/**
 * z của stress.avg ngày `date − 1` so với nền 28 ngày trước đó (Spec §20.2). Chỉ dùng ngày có độ phủ nhịp tim đủ;
 * nền cần từ 7 ngày (Spec §2.2); null khi hôm qua không có điểm dùng được.
 */
export function stressZYesterday(history: readonly ScoreDayStressAvg[], yesterday: LocalDate): number | null {
  const usable = history.filter((h) => h.avg !== null && Number.isFinite(h.avg) && h.coverage >= VALIDITY.wearCoverageMin);
  const today = usable.find((h) => h.date === yesterday);
  if (!today) return null;
  const stats = computeBaseline(
    usable.map((h) => ({ date: h.date, value: h.avg! })),
    yesterday,
    READINESS.stressSigmaFloor,
  );
  if (stats.stage === "learning") return null;
  return zScore(today.avg!, stats);
}

/**
 * Sẵn sàng tập của `input.date` (`today` là số ngày của nó). Không có điểm khi thiếu Hồi phục hoặc dưới 4 thành phần.
 */
export function scoreReadinessDay(input: ScoreDayInput, today: number, ctx: ReadinessScoreContext): ReadinessRecord | null {
  if (ctx.recovery === null) return null;
  const wakeAt = ctx.wakeAt ?? wakeTime(input.date, null);
  const chain = buildTrainingChain(input, today);

  // ACWR cuối ngày D − 1: chuỗi tải bỏ ngày D, cần ≥ 28 ngày (Spec §20.8).
  let acwr: number | null = null;
  const recentSessions: RecoverySession[] = [];
  let loadMissing = false;
  if (chain) {
    const before = chain.days.slice(0, -1);
    if (before.length >= TRAINING_STATUS.minChainDays) {
      const loads = before.map(dayLoad);
      acwr = trainingAcwr(ewmaSeries(loads, LOAD.acuteDays).at(-1)!, ewmaSeries(loads, LOAD.chronicDays).at(-1)!);
    }
    const horizon = wakeAt.getTime() - READINESS.recoveryTime.lookbackDays * 86_400_000;
    for (const day of chain.days) {
      for (const s of day.sessions) {
        const endAt = chain.endOf.get(s.id);
        if (!endAt || endAt.getTime() > wakeAt.getTime() || endAt.getTime() < horizon) continue;
        if (s.load === null) loadMissing = true;
        else recentSessions.push({ id: s.id, type: s.type, name: s.name, endAt, load: s.load, source: s.source });
      }
    }
  }
  const recovered = recoveryTime(recentSessions, wakeAt);
  const stressZ = stressZYesterday(input.stressHistory ?? [], dateOf(today - 1));

  const result = computeReadiness({
    recovery: ctx.recovery,
    sleepScore: ctx.vendorSleepScore,
    sleepDebtMin: ctx.sleepDebtMin,
    acwr,
    recoveryHours: recovered.hours,
    stressZ,
  });
  if (result.value === null || result.band === null) return null;

  const flags: ScoreFlag[] = ["readiness_uncalibrated"];
  if (loadMissing) flags.push("session_load_missing");
  if (recovered.sessions.some((s) => s.source === "trimp")) flags.push("trimp_fallback_used");
  return {
    value: result.value,
    confidence: ctx.recoveryProvisional ? "provisional" : "full",
    components: {
      band: result.band,
      parts: result.parts,
      missing: result.missing,
      recoveryHours: recovered.hours,
      recoverySessions: recovered.sessions,
      wakeAt: wakeAt.toISOString(),
      flags,
    },
  };
}
