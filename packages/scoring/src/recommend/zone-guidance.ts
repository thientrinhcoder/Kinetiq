// Khuyến nghị vùng tim theo mục tiêu thể lực (hàm thuần). Thứ tự quyết định: an toàn trước (ốm, cảnh báo §9, dải đỏ,
// chuỗi Strain cao → vùng 1; ACWR cao → vùng 2; dải vàng → vùng 2), chỉ khi an toàn mới xét mục tiêu:
// - Biohacking có bảng kiểm: chưa có buổi VO2max và hôm qua không có buổi nặng → 4 × 4 vùng 5 (`vo2max_due`); phút vùng 2
//   hay buổi vùng 2 dài chưa đạt → vùng 2 (`base_deficit`); còn lại vùng 2 duy trì (`balanced`).
// - Tăng cường với ACWR dưới 0,8 → vùng 2 buổi dài hơn để kéo tải lên (`build_load`).
// - Còn lại (và Biohacking chưa có bảng kiểm): nhóm vùng thiếu nhiều nhất so với phân bố mục tiêu của tuần.
// Kết quả là mã; chữ do lớp copy dựng.
import type { HrZoneMinutes, RecoveryZone, TrainingChecklist, TrainingGoal, ZoneGuidance, ZoneSharePct } from "@kinetiq/contracts";
import { RECOMMEND } from "./params.js";
import { checklistItem } from "./training-checklist.js";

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
  /** Bảng kiểm liều tập của tuần (`trainingChecklist`); Biohacking chọn vùng theo bảng này khi có. */
  checklist?: TrainingChecklist | null;
  /** Hôm qua có buổi ≥ 10 phút vùng 4–5: chưa kê 4 × 4 hôm nay. Vắng thì coi như không. */
  hardYesterday?: boolean;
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
  if (input.checklist != null && input.checklist.goal !== input.goal) {
    throw new RangeError(`Bảng kiểm của mục tiêu ${input.checklist.goal} không khớp mục tiêu ${input.goal}.`);
  }
}

/** Biohacking theo bảng kiểm: VO2max trước (trừ sau ngày nặng), rồi liều vùng 2, rồi buổi duy trì. */
function biohackByChecklist(checklist: TrainingChecklist, hardYesterday: boolean): Pick<ZoneGuidance, "focusZone" | "reason"> {
  const met = (code: Parameters<typeof checklistItem>[1]): boolean => checklistItem(checklist, code)?.met ?? true;
  if (!met("vo2max_sessions") && !hardYesterday) return { focusZone: 5, reason: "vo2max_due" };
  if (!met("zone2_minutes") || !met("zone2_long_sessions")) return { focusZone: 2, reason: "base_deficit" };
  return { focusZone: 2, reason: "balanced" };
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

  if (input.goal === "biohack" && input.checklist != null) {
    const pick = biohackByChecklist(input.checklist, input.hardYesterday === true);
    return result(pick.focusZone, pick.reason);
  }
  if (input.goal === "improve" && input.acwr !== null && input.acwr < RECOMMEND.zoneGuidance.buildLoadBelowAcwr) {
    return result(2, "build_load");
  }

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
