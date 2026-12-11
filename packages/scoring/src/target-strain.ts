// Strain mục tiêu (Spec §6.5):
//   Tâm = 4 + 0,12 × Recovery; ACWR > 1,3 → −2; ACWR < 0,8 và Recovery ≥ 67 → +1;
//   Khoảng = [Tâm − 1,5; Tâm + 1,5] giới hạn trong 0–21;
//   Trần = 10 nếu dải đỏ, 8 nếu nhật ký "ốm/mệt" hoặc có dấu hiệu sắp ốm.
// Dải Hồi phục xếp trên giá trị đã làm tròn hiển thị (Spec §2.5), nên ngưỡng 67 (dải xanh) và 34 (dải đỏ)
// so với Recovery đã làm tròn. Trần kẹp tâm và hai cận về không quá trần.
import { RECOVERY, STRAIN, TARGET_STRAIN } from "./params/v1.js";
import type { TargetStrainResult } from "./types.js";

export interface TargetStrainInput {
  /** Hồi phục hôm nay 0–100 (số thực); null khi chưa tính được. */
  recovery: number | null;
  /** ACWR hôm nay (mục 7); null khi chưa có tải thì không điều chỉnh theo tải. */
  acwr: number | null;
  /** Nhật ký hôm nay ghi "ốm/mệt". */
  sickJournal: boolean;
  /** Có cảnh báo `illness_signs` (dấu hiệu sắp ốm). */
  illnessSigns: boolean;
}

const clampStrain = (v: number) => Math.min(Math.max(v, 0), STRAIN.scale.max);

/** Strain mục tiêu; `null` khi không có Recovery. Ném `RangeError` khi Recovery ngoài 0–100 hoặc ACWR âm. */
export function targetStrain(input: TargetStrainInput): TargetStrainResult | null {
  const { recovery, acwr } = input;
  if (recovery === null) return null;
  if (!Number.isFinite(recovery) || recovery < 0 || recovery > 100) {
    throw new RangeError(`Hồi phục phải nằm trong 0–100, nhận ${recovery}.`);
  }
  if (acwr !== null && (!Number.isFinite(acwr) || acwr < 0)) {
    throw new RangeError(`ACWR phải là số hữu hạn không âm, nhận ${acwr}.`);
  }

  const shownRecovery = Math.round(recovery);
  let center = TARGET_STRAIN.centerBase + TARGET_STRAIN.centerPerRecovery * recovery;
  if (acwr !== null && acwr > TARGET_STRAIN.acwrHigh.above) {
    center += TARGET_STRAIN.acwrHigh.adjust;
  } else if (acwr !== null && acwr < TARGET_STRAIN.acwrLow.below && shownRecovery >= TARGET_STRAIN.acwrLow.minRecovery) {
    center += TARGET_STRAIN.acwrLow.adjust;
  }
  center = clampStrain(center);

  const caps: number[] = [];
  if (shownRecovery < RECOVERY.bands.yellowMin) caps.push(TARGET_STRAIN.caps.redBand);
  if (input.sickJournal || input.illnessSigns) caps.push(TARGET_STRAIN.caps.sickOrIllnessSigns);
  const cap = caps.length > 0 ? Math.min(...caps) : null;
  const ceil = (v: number) => (cap === null ? v : Math.min(v, cap));

  return {
    center: ceil(center),
    range: {
      min: ceil(clampStrain(center - TARGET_STRAIN.halfRange)),
      max: ceil(clampStrain(center + TARGET_STRAIN.halfRange)),
    },
    cap,
  };
}
