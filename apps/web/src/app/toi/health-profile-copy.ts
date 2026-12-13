import type { Profile, Sex, SmokingStatus } from "@kinetiq/contracts";
import { formatDuration, formatNumber } from "@/lib/format";

// Lời văn của hồ sơ sức khoẻ ở một chỗ cho thẻ trên `/toi` và trang sửa `/toi/ho-so`, theo
// docs/design/health-profile.md §2. Dòng giải thích khớp đặc tả công thức; thẻ và gợi ý dưới ô dùng cùng câu.

export type ProfileRowKey = "birthYear" | "sex" | "weightKg" | "heightCm" | "sleepNeedBaseMin" | "smokingStatus";

export const HEALTH_PROFILE_FIELDS = {
  birthYear: {
    label: "Năm sinh",
    explanation: "Dùng cho nhu cầu ngủ mặc định và nhịp tim tối đa khi Garmin không gửi.",
  },
  sex: { label: "Giới tính", explanation: "Dùng để tính Strain." },
  weightKg: { label: "Cân nặng", explanation: "Dùng để tính lượng nước gợi ý mỗi ngày." },
  heightCm: {
    label: "Chiều cao",
    explanation: "Chưa dùng cho chỉ số nào. Sau này dùng cho Tuổi Kinetiq.",
  },
  sleepNeedBaseMin: {
    label: "Nhu cầu ngủ",
    explanation: "Dùng để chấm điểm Giấc ngủ và gợi ý giờ đi ngủ.",
  },
  smokingStatus: {
    label: "Hút thuốc",
    explanation: "Chưa dùng cho chỉ số nào. Sau này dùng cho Tuổi Kinetiq.",
  },
} as const satisfies Record<ProfileRowKey, { label: string; explanation: string }>;

export const NOT_ENTERED = "Chưa nhập";

export const SEX_LABELS: Record<Sex, string> = { male: "Nam", female: "Nữ", unspecified: "Chưa trả lời" };

export const SMOKING_LABELS: Record<SmokingStatus, string> = {
  never: "Chưa từng hút",
  former: "Đã bỏ",
  current: "Đang hút",
  unspecified: "Chưa trả lời",
};

/** Nhu cầu ngủ nền theo tuổi (công thức §5.1): ≤ 17 tuổi 8g30p, 18–64 tuổi 7g30p, ≥ 65 tuổi 7g. */
export function defaultSleepNeedMin(birthYear: number | null, currentYear: number): number {
  if (birthYear === null) return 450;
  const age = currentYear - birthYear;
  if (age <= 17) return 510;
  if (age >= 65) return 420;
  return 450;
}

/** Số đo một chữ số thập phân, bỏ `,0`: 68 → `68 kg`, 68.5 → `68,5 kg`. */
export function formatMeasure(value: number, unit: string): string {
  const rounded = Math.round(value * 10) / 10;
  return `${formatNumber(rounded, { fractionDigits: Number.isInteger(rounded) ? 0 : 1 })} ${unit}`;
}

export function formatSmoking(status: SmokingStatus, quitYear: number | null): string | null {
  if (status === "unspecified") return null;
  if (status === "former" && quitYear !== null) return `Đã bỏ từ ${quitYear}`;
  return SMOKING_LABELS[status];
}

/** Nhu cầu ngủ luôn có số vì công thức luôn có nền; kèm câu nói số đó từ đâu ra. */
export function describeSleepNeed(
  profile: Pick<Profile, "birthYear" | "sleepNeedBaseMin">,
  currentYear: number,
): { value: string; origin: string } {
  if (profile.sleepNeedBaseMin !== null) {
    return { value: formatDuration(profile.sleepNeedBaseMin), origin: "Bạn tự chỉnh." };
  }
  return {
    value: formatDuration(defaultSleepNeedMin(profile.birthYear, currentYear)),
    origin: profile.birthYear === null ? "Mặc định vì chưa có năm sinh." : "Mặc định theo tuổi.",
  };
}

export interface ProfileRow {
  key: ProfileRowKey;
  label: string;
  /** `null` khi chưa nhập; giao diện hiện `Chưa nhập`. */
  value: string | null;
  explanation: string;
}

/** Sáu dòng của thẻ, theo thứ tự cố định: Năm sinh, Giới tính, Cân nặng, Chiều cao, Nhu cầu ngủ, Hút thuốc. */
export function buildProfileRows(profile: Profile, currentYear: number): ProfileRow[] {
  const sleep = describeSleepNeed(profile, currentYear);
  const values: Record<ProfileRowKey, string | null> = {
    birthYear: profile.birthYear === null ? null : String(profile.birthYear),
    sex: profile.sex === "unspecified" ? null : SEX_LABELS[profile.sex],
    weightKg: profile.weightKg === null ? null : formatMeasure(profile.weightKg, "kg"),
    heightCm: profile.heightCm === null ? null : formatMeasure(profile.heightCm, "cm"),
    sleepNeedBaseMin: sleep.value,
    smokingStatus: formatSmoking(profile.smokingStatus, profile.smokingQuitYear),
  };
  const keys = Object.keys(HEALTH_PROFILE_FIELDS) as ProfileRowKey[];
  return keys.map((key) => ({
    key,
    label: HEALTH_PROFILE_FIELDS[key].label,
    value: values[key],
    explanation:
      key === "sleepNeedBaseMin"
        ? `${sleep.origin} ${HEALTH_PROFILE_FIELDS[key].explanation}`
        : HEALTH_PROFILE_FIELDS[key].explanation,
  }));
}

/** Lời nhắc khi thiếu năm sinh hoặc giới tính (đặc tả §3.1). */
export function needsBirthYearOrSex(profile: Pick<Profile, "birthYear" | "sex">): boolean {
  return profile.birthYear === null || profile.sex === "unspecified";
}

export const MISSING_PROFILE_HINT = "Nhập năm sinh và giới tính để điểm Strain và Giấc ngủ chính xác hơn.";

/** Dải "vừa lưu" trên `/toi` (đặc tả §4.5). */
export function savedProfileMessage(recalculating: boolean): string {
  return recalculating
    ? "Đã lưu hồ sơ sức khoẻ. Kinetiq đang tính lại điểm 28 ngày gần nhất, có thể mất vài phút."
    : "Đã lưu hồ sơ sức khoẻ.";
}
