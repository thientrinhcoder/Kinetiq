// Lời khuyên bản luật của một ngày ở một khung giờ (Spec §10.8): đọc dữ kiện (`readDayFacts`), hồ sơ an toàn, vùng nhịp
// tim, tác động thói quen và số của tổng kết tối, rồi gọi `buildAdvice` của `@kinetiq/scoring`. Dùng chung giữa
// worker (bản sáng lưu bảng) và API (bản tính khi đọc).
import {
  DEFAULT_AGENT_PROFILE,
  type AdviceWindow,
  type DayAdvice,
  type EveningSummary,
  type Recommendation,
} from "@kinetiq/contracts";
import type { InsightInput } from "@kinetiq/agent";
import { agentProfiles, dailyMetrics, journalDays, profiles, scores, readSickDates, sourceHrProfiles, type UserTransaction } from "@kinetiq/db";
import {
  ALGO_VERSION,
  buildAdvice,
  habitImpacts,
  pickAlgoVersion,
  resolveHrMax,
  strainCapOf,
  sumHrZones,
  type AdviceEveningInput,
  type HrZonesInput,
  type SafetyProfile,
} from "@kinetiq/scoring";
import { and, between, desc, eq, isNotNull } from "drizzle-orm";
import { readHabitImpactInput } from "../habits/habit-impact-input.js";
import { shiftDate } from "./day-dates.js";
import { readDayFacts, type DayFacts } from "./day-facts.js";
import { baselineMean } from "./tile-baseline.js";

/** Số ngày lùi tối đa khi tìm số gần nhất cho bản lùi "Chưa có dữ liệu đêm qua". */
const LAST_KNOWN_LOOKBACK_DAYS = 14;
/** HRmax tạm khi không suy được HRmax: `hrZones` trả `null` và buổi kê dùng thang gắng sức. */
const UNKNOWN_HR_MAX = 1;

const VN_TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Giờ `HH:mm` giờ Việt Nam của một thời điểm ISO. */
export const vietnamClock = (iso: string): string => VN_TIME.format(new Date(iso));

/** Hồ sơ an toàn của người dùng; chưa có dòng thì mặc định (không thuốc, không bệnh nền, không chấn thương). */
export async function readSafetyProfile(tx: UserTransaction, userId: string): Promise<SafetyProfile> {
  return (await readSafetyProfileVersioned(tx, userId)).profile;
}

/**
 * Hồ sơ an toàn kèm phiên bản (`agent_profiles.updated_at`, `null` khi chưa có dòng). Job sáng so phiên bản này lúc
 * ghi để không lưu bản dựng theo hồ sơ cũ khi người dùng vừa sửa hồ sơ.
 */
export async function readSafetyProfileVersioned(
  tx: UserTransaction,
  userId: string,
): Promise<{ profile: SafetyProfile; version: string | null }> {
  const [row] = await tx
    .select({
      hrMedication: agentProfiles.hrMedication,
      conditions: agentProfiles.conditions,
      injuries: agentProfiles.injuries,
      pregnant: agentProfiles.pregnant,
      updatedAt: agentProfiles.updatedAt,
    })
    .from(agentProfiles)
    .where(eq(agentProfiles.userId, userId));
  if (!row) return { profile: DEFAULT_AGENT_PROFILE, version: null };
  const { updatedAt, ...profile } = row;
  // Cột có CHECK theo đúng tập giá trị của hợp đồng; `applySafety` vẫn tự bỏ giá trị lạ và ghi `skipped`.
  return { profile: profile as SafetyProfile, version: updatedAt.toISOString() };
}

/**
 * Tuổi nhỏ nhất có thể có ở năm của `date` khi chỉ biết năm sinh: coi như chưa tới sinh nhật. Nhờ vậy người có
 * `năm − năm sinh ≤ 18` luôn được coi là dưới 18 tuổi (hướng an toàn hơn). `null` khi chưa có năm sinh.
 */
export function minimumAge(date: string, birthYear: number | null): number | null {
  if (birthYear === null) return null;
  return Math.max(0, Number(date.slice(0, 4)) - birthYear - 1);
}

/** Vùng nhịp tim §8: vùng Garmin nếu có, không thì Karvonen với nền nhịp nghỉ; thiếu cả hai thì thang gắng sức. */
async function readHrZonesInput(
  tx: UserTransaction,
  userId: string,
  date: string,
  birthYear: number | null,
  restingMu: number | null,
): Promise<HrZonesInput> {
  const [row] = await tx
    .select({
      hrMax: sourceHrProfiles.hrMaxUsedBpm,
      z1: sourceHrProfiles.zone1FloorBpm,
      z2: sourceHrProfiles.zone2FloorBpm,
      z3: sourceHrProfiles.zone3FloorBpm,
      z4: sourceHrProfiles.zone4FloorBpm,
      z5: sourceHrProfiles.zone5FloorBpm,
    })
    .from(sourceHrProfiles)
    .where(and(eq(sourceHrProfiles.userId, userId), eq(sourceHrProfiles.source, "garmin")));
  const hrMax = resolveHrMax({ profile: { hrMaxBpm: row?.hrMax ?? null, birthYear }, date, maxHr28dBpm: null }).bpm;
  const floors =
    row && row.z1 !== null && row.z2 !== null && row.z3 !== null && row.z4 !== null && row.z5 !== null
      ? ([row.z1, row.z2, row.z3, row.z4, row.z5] as const)
      : null;
  if (hrMax === null) return { restingHrBpm: null, hrMaxBpm: UNKNOWN_HR_MAX, zoneFloorsBpm: null };
  const rest = restingMu !== null && restingMu < hrMax ? Math.round(restingMu) : null;
  return { restingHrBpm: rest, hrMaxBpm: hrMax, zoneFloorsBpm: floors };
}

/** Hồ sơ an toàn, tuổi và vùng nhịp tim: thứ quyết định buổi tập nào được kê. */
export interface TrainingLimits {
  profile: SafetyProfile;
  /** Phiên bản hồ sơ (`agent_profiles.updated_at`), `null` khi chưa có hồ sơ. */
  version: string | null;
  age: number | null;
  hrZones: HrZonesInput;
}

export async function readTrainingLimits(tx: UserTransaction, userId: string, date: string, restingMu: number | null): Promise<TrainingLimits> {
  const [row] = await tx.select({ birthYear: profiles.birthYear }).from(profiles).where(eq(profiles.userId, userId));
  const birthYear = row?.birthYear ?? null;
  const { profile, version } = await readSafetyProfileVersioned(tx, userId);
  return { profile, version, age: minimumAge(date, birthYear), hrZones: await readHrZonesInput(tx, userId, date, birthYear, restingMu) };
}

/** Việc của riêng hôm nay siết buổi tập AI soạn: nhật ký ghi ốm, và Strain đã chạm trần của hồ sơ an toàn. */
export type DayLimitFlags = Pick<InsightInput["limits"], "sick" | "strainCapReached">;

/** Đọc thẳng nhật ký, vì bản sáng đã lưu không biết người dùng ghi ốm về sau. Chưa có `facts` thì chưa xét Strain. */
export async function readDayLimitFlags(tx: UserTransaction, userId: string, date: string, facts: DayFacts | null): Promise<DayLimitFlags> {
  const sick = (await readSickDates(tx, userId, date, date)).has(date);
  const cap = strainCapOf(await readSafetyProfile(tx, userId));
  const strain = facts?.scoreDay.strain.value ?? null;
  return { sick, strainCapReached: cap !== null && strain !== null && strain >= cap };
}

/** Hồi phục và HRV gần nhất trước `date` (bản lùi khi đêm qua chưa có Hồi phục); `null` khi 14 ngày qua không có. */
async function readLastKnown(tx: UserTransaction, userId: string, date: string): Promise<{ date: string; recovery: number | null; hrvMs: number | null } | null> {
  const rows = await tx
    .select({ date: scores.scoreDate, value: scores.value, algoVersion: scores.algoVersion })
    .from(scores)
    .where(
      and(
        eq(scores.userId, userId),
        eq(scores.kind, "recovery"),
        isNotNull(scores.value),
        between(scores.scoreDate, shiftDate(date, -LAST_KNOWN_LOOKBACK_DAYS), shiftDate(date, -1)),
      ),
    )
    .orderBy(desc(scores.scoreDate));
  const latest = rows[0]?.date;
  if (latest === undefined) return null;
  const sameDay = rows.filter((r) => r.date === latest);
  const version = pickAlgoVersion(new Set(sameDay.map((r) => r.algoVersion)), ALGO_VERSION);
  const recovery = sameDay.find((r) => r.algoVersion === version)?.value ?? null;
  const [hrv] = await tx
    .select({ hrv: dailyMetrics.hrvNightAvgMs })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.metricDate, latest), isNotNull(dailyMetrics.hrvNightAvgMs)))
    .limit(1);
  return { date: latest, recovery, hrvMs: hrv?.hrv ?? null };
}

async function readJournalState(tx: UserTransaction, userId: string, date: string): Promise<EveningSummary["journal"]> {
  const [row] = await tx
    .select({ status: journalDays.status })
    .from(journalDays)
    .where(and(eq(journalDays.userId, userId), eq(journalDays.date, date)));
  return row?.status === "filled" || row?.status === "skipped" ? row.status : "missing";
}

export interface DayAdviceRequest {
  date: string;
  window: AdviceWindow;
  availableWindows: readonly AdviceWindow[];
  /** Hôm nay giờ Việt Nam lúc dựng. */
  today: string;
  /** Thời điểm dựng (ISO, có độ lệch múi giờ). */
  generatedAt: string;
}

export interface BuiltDayAdvice {
  advice: DayAdvice;
  recommendation: Recommendation;
  facts: DayFacts;
  /** Phiên bản hồ sơ an toàn đã dùng (`agent_profiles.updated_at`), `null` khi chưa có hồ sơ. */
  profileVersion: string | null;
}

/**
 * Lời khuyên bản luật (`source = 'rules'`) của `date` ở `window`, cùng `recommendation` đã dùng. `facts` cho phép
 * nơi gọi dùng lại dữ kiện đã đọc (ví dụ màn Hôm nay). Truyền `facts` có sẵn để khỏi đọc lại.
 */
export async function buildDayAdvice(
  tx: UserTransaction,
  userId: string,
  request: DayAdviceRequest,
  facts?: DayFacts,
): Promise<BuiltDayAdvice> {
  const { date, window } = request;
  const day = facts ?? (await readDayFacts(tx, userId, date));
  const rec = day.recommendation;
  const input = day.recommendInput;

  const limits = await readTrainingLimits(tx, userId, date, input.baselines.restingHr.mu);
  const { profile: safetyProfile, version: profileVersion, age, hrZones: zones } = limits;

  const habitInput = window === "morning" ? await readHabitImpactInput(tx, userId, date) : null;
  const habits = habitInput === null ? [] : habitImpacts(habitInput).items;
  const journalFilledDays = habitInput === null ? 0 : habitInput.days.filter((d) => d.status === "filled").length;
  const lastKnown = rec.status === "insufficient_data" && window !== "evening" ? await readLastKnown(tx, userId, date) : null;

  const strainNow = day.scoreDay.strain.value === null ? null : Math.round(day.scoreDay.strain.value * 10) / 10;
  let evening: AdviceEveningInput | null = null;
  if (window === "evening") {
    const derived = day.stressEnergy.derived.get(date);
    const energy = derived?.energy ?? null;
    const energyNow = energy === null ? null : date === request.today ? energy.current : (energy.atBed ?? energy.current);
    // Vùng tim từng buổi ghép theo mã buổi của nguồn; buổi không có số vùng thì `null`, không cộng 0 giả.
    const zonesById = new Map(day.activityZones.map((z) => [z.sourceActivityId, z.zoneSeconds]));
    const dayZoneRows = day.activities.flatMap((a) => {
      const row = zonesById.get(a.activityId);
      return row === undefined ? [] : [row];
    });
    evening = {
      strain: strainNow,
      steps: day.metrics.find((m) => m.date === date)?.steps ?? null,
      stressAvg: derived?.stress?.avg ?? null,
      energyNow,
      activities: day.activities.map((a) => {
        const row = zonesById.get(a.activityId);
        return {
          name: a.name,
          sport: a.type,
          startTime: vietnamClock(a.startAt),
          durationMin: a.durationMin,
          strain: a.strain,
          hrZones: row === undefined ? null : (sumHrZones([row])?.zones ?? null),
        };
      }),
      hrZones: sumHrZones(dayZoneRows)?.zones ?? null,
      journal: await readJournalState(tx, userId, date),
    };
  }

  const advice = buildAdvice({
    date,
    today: request.today,
    window,
    availableWindows: request.availableWindows,
    generatedAt: request.generatedAt,
    algoVersion: day.scoreDay.algoVersion,
    recommendation: rec,
    input,
    asleepMin: (() => {
      const sleep = day.sleeps.find((s) => s.date === date);
      return sleep ? Math.round(sleep.asleepSeconds / 60) : null;
    })(),
    calibration: { daysCollected: day.scoreDay.calibration.daysCollected, daysRequired: day.scoreDay.calibration.daysRequired },
    lastKnown,
    training: { hrZones: zones, profile: safetyProfile, age, strainSoFar: window === "training" ? strainNow : null },
    habits,
    journalFilledDays,
    tileBaselines: {
      hrvMs: baselineMean(date, new Map(day.metrics.map((m) => [m.date, m.hrvNightMs]))),
      restingHrBpm: baselineMean(date, new Map(day.metrics.map((m) => [m.date, m.restingHrBpm]))),
    },
    evening,
  });
  return { advice, recommendation: rec, facts: day, profileVersion };
}
