// Khuyến nghị vùng tim theo mục tiêu thể lực (hàm thuần). Thứ tự quyết định: an toàn trước (ốm, cảnh báo §9, dải đỏ,
// chuỗi Strain cao → vùng 1; ACWR cao → vùng 2; dải vàng → vùng 2), chỉ khi an toàn mới chọn nhóm vùng thiếu nhiều
// nhất so với phân bố mục tiêu của tuần. Kết quả là mã; chữ do lớp copy dựng.
import type { HrZoneMinutes, RecoveryZone, TrainingGoal, ZoneGuidance, ZoneSharePct } from "@kinetiq/contracts";
import { RECOMMEND } from "./params.js";

export interface ZoneGuidanceInput {
  goal: TrainingGoal;
  /** Phút từng vùng của tuần tới ngày xem (hoặc cả tuần, cho tổng kết tuần); `null` khi chưa có buổi nào có số vùng. */
  zones: HrZoneMinutes | null;
  /** Mục tiêu phút cường độ tuần (số nguyên dương). */
  goalMin: number;
  /** Dải Hồi phục hôm nay; `null` khi không xét (tổng kết tuần khuyên cho tuần sau). */
  recoveryZone: RecoveryZone | null;
  /** ACWR 7/28 ngày; `null` khi chưa có tải hoặc không xét. */
  acwr: number | null;
  /** Hôm nay phải giữ sức: ốm, cảnh báo §9, dải đỏ hoặc ngày nhẹ sau chuỗi Strain cao. */
  holdBack: boolean;
}

type Group = keyof ZoneSharePct;

/** Vùng tập cho nhóm thiếu: nền → vùng 2, tempo → vùng 3, cường độ cao → vùng 4 (Biohacking: vùng 5, buổi 4 × 4). */
const FOCUS_BY_GROUP: Record<Group, (goal: TrainingGoal) => ZoneGuidance["focusZone"]> = {
  easy: () => 2,
  tempo: () => 3,
  hard: (goal) => (goal === "biohack" ? 5 : 4),
};
const REASON_BY_GROUP: Record<Group, ZoneGuidance["reason"]> = {
  easy: "base_deficit",
  tempo: "tempo_deficit",
  hard: "hard_deficit",
};
/** Thứ tự xét khi hai nhóm thiếu bằng nhau: nền trước. */
const GROUPS: readonly Group[] = ["easy", "tempo", "hard"];

function validate(input: ZoneGuidanceInput): void {
  if (!(Number.isInteger(input.goalMin) && input.goalMin > 0)) {
    throw new RangeError(`Mục tiêu phút cường độ phải là số nguyên dương, nhận ${input.goalMin}.`);
  }
  if (input.zones !== null) {
    for (const [key, v] of Object.entries(input.zones)) {
      if (!(Number.isFinite(v) && v >= 0)) throw new RangeError(`Phút ${key} phải là số không âm, nhận ${v}.`);
    }
  }
  if (input.acwr !== null && !(Number.isFinite(input.acwr) && input.acwr >= 0)) {
    throw new RangeError(`ACWR phải là số hữu hạn không âm, nhận ${input.acwr}.`);
  }
}

/** Phút theo nhóm: `easy` vùng 1–2, `tempo` vùng 3, `hard` vùng 4–5. */
function groupMinutes(z: HrZoneMinutes): Record<Group, number> {
  return { easy: z.z1 + z.z2, tempo: z.z3, hard: z.z4 + z.z5 };
}

/** Tỷ lệ phần trăm nguyên theo nhóm; `null` khi tổng phút bằng 0. */
export function zoneSharePct(zones: HrZoneMinutes | null): ZoneSharePct | null {
  if (zones === null) return null;
  const g = groupMinutes(zones);
  const total = g.easy + g.tempo + g.hard;
  if (total <= 0) return null;
  const pct = (v: number): number => Math.round((v / total) * 100);
  return { easy: pct(g.easy), tempo: pct(g.tempo), hard: pct(g.hard) };
}

/** Vùng tim nên tập và lý do (xem đầu tệp). Ném `RangeError` khi mục tiêu phút, phút vùng hay ACWR không hợp lệ. */
export function zoneGuidance(input: ZoneGuidanceInput): ZoneGuidance {
  validate(input);
  const targetPct = { ...RECOMMEND.zoneGuidance.targets[input.goal] };
  const actualPct = zoneSharePct(input.zones);
  const result = (focusZone: ZoneGuidance["focusZone"], reason: ZoneGuidance["reason"]): ZoneGuidance => ({
    goal: input.goal,
    targetPct,
    actualPct,
    focusZone,
    reason,
  });

  if (input.holdBack || input.recoveryZone === "red") return result(1, "recovery");
  if (input.acwr !== null && input.acwr > RECOMMEND.acwrHigh) return result(2, "load_high");
  if (input.recoveryZone === "yellow") return result(2, "yellow");

  const done = groupMinutes(input.zones ?? { z1: 0, z2: 0, z3: 0, z4: 0, z5: 0 });
  const base = Math.max(input.goalMin, done.easy + done.tempo + done.hard);
  let worst: Group = "easy";
  let worstDeficit = Number.NEGATIVE_INFINITY;
  for (const group of GROUPS) {
    const deficit = (base * targetPct[group]) / 100 - done[group];
    if (deficit > worstDeficit) {
      worst = group;
      worstDeficit = deficit;
    }
  }
  if (worstDeficit <= RECOMMEND.zoneGuidance.balancedToleranceMin) return result(2, "balanced");
  return result(FOCUS_BY_GROUP[worst](input.goal), REASON_BY_GROUP[worst]);
}
