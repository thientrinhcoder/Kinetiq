import { DEFAULT_WEEKLY_INTENSITY_GOAL_MIN } from "@kinetiq/contracts";
import type { Profile, Sex, SmokingStatus, TrainingGoal } from "@kinetiq/contracts";
import { TRAINING_GOAL_LABELS } from "@kinetiq/scoring";
import { formatDuration, formatNumber } from "@/lib/format";

// Lời văn của hồ sơ sức khoẻ ở một chỗ cho thẻ trên `/toi` và trang sửa `/toi/ho-so`, theo
// docs/design/health-profile.md §2. Dòng giải thích khớp đặc tả công thức; thẻ và gợi ý dưới ô dùng cùng câu.

export type ProfileRowKey =
  | "birthYear"
  | "sex"
  | "heightCm"
  | "sleepNeedBaseMin"
  | "smokingStatus"
  | "weeklyIntensityGoalMin"
  | "trainingGoal"
  | "morningTime";

export const HEALTH_PROFILE_FIELDS = {
  birthYear: {
    label: "Năm sinh",
    explanation: "Dùng cho nhu cầu ngủ mặc định và nhịp tim tối đa khi Garmin không gửi.",
  },
  sex: { label: "Giới tính", explanation: "Dùng để tính Strain." },
  heightCm: {
    label: "Chiều cao",
    explanation: "Dùng để tính BMI từ cân nặng của lần khám. Sau này dùng cho Tuổi Kinetiq.",
  },
  sleepNeedBaseMin: {
    label: "Nhu cầu ngủ",
    explanation: "Dùng để chấm điểm Giấc ngủ và gợi ý giờ đi ngủ.",
  },
  smokingStatus: {
    label: "Hút thuốc",
    explanation: "Chưa dùng cho chỉ số nào. Sau này dùng cho Tuổi Kinetiq.",
  },
  weeklyIntensityGoalMin: {
    label: "Mục tiêu phút vận động mỗi tuần",
    explanation: "Tính phút ở vùng tim 2 trở lên trong các buổi tập, từ Thứ Hai tới Chủ Nhật.",
  },
  trainingGoal: {
    label: "Mục tiêu thể lực",
    explanation: "Quyết định khuyến nghị nên tập vùng tim nào trong tuần.",
  },
  morningTime: {
    label: "Giờ đồng bộ và khuyến nghị buổi sáng",
    explanation: "Kinetiq đồng bộ Garmin và gửi khuyến nghị buổi sáng vào giờ này.",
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

/** Gợi ý dưới ô mục tiêu phút khi để trống. */
export const INTENSITY_GOAL_DEFAULT_HINT = `Để trống: ${formatNumber(DEFAULT_WEEKLY_INTENSITY_GOAL_MIN)} phút (mức WHO)`;

/** Ba mục tiêu thể lực theo thứ tự hiển thị, mỗi mục một câu nói liều tập tuần Kinetiq sẽ theo dõi và khuyên. */
export const TRAINING_GOAL_OPTIONS: ReadonlyArray<{ value: TrainingGoal; label: string; description: string }> = [
  {
    value: "maintain",
    label: TRAINING_GOAL_LABELS.maintain,
    description: "Đủ phút vùng tim 2+ và 2 buổi sức mạnh mỗi tuần (chuẩn WHO).",
  },
  {
    value: "improve",
    label: TRAINING_GOAL_LABELS.improve,
    description: "Phân cực 80/20: nền vùng 2, buổi vùng 4–5, tăng tải dần.",
  },
  {
    value: "biohack",
    label: TRAINING_GOAL_LABELS.biohack,
    description:
      "Liều tập vì tuổi thọ: 180 phút vùng 2, 1 buổi VO2max 4 × 4, 2 buổi sức mạnh, không tập nặng sát giờ ngủ.",
  },
];

/** Mục tiêu phút đang dùng và câu nói số đó từ đâu ra: chưa đặt thì dùng mức WHO. */
export function describeIntensityGoal(goalMin: number | null): { value: string; origin: string } {
  if (goalMin !== null) return { value: `${formatNumber(goalMin)} phút`, origin: "Bạn tự đặt." };
  return { value: `${formatNumber(DEFAULT_WEEKLY_INTENSITY_GOAL_MIN)} phút`, origin: "Mặc định theo mức tối thiểu của WHO." };
}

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

/**
 * Tám dòng của thẻ, theo thứ tự cố định: Năm sinh, Giới tính, Chiều cao, Nhu cầu ngủ, Hút thuốc, Mục tiêu phút vận
 * động, Mục tiêu thể lực, Giờ buổi sáng. Ba dòng cuối luôn có giá trị (mặc định 150 phút, Duy trì, 06:25).
 */
export function buildProfileRows(profile: Profile, currentYear: number): ProfileRow[] {
  const sleep = describeSleepNeed(profile, currentYear);
  const intensity = describeIntensityGoal(profile.weeklyIntensityGoalMin);
  const goal = TRAINING_GOAL_OPTIONS.find((option) => option.value === profile.trainingGoal);
  const values: Record<ProfileRowKey, string | null> = {
    birthYear: profile.birthYear === null ? null : String(profile.birthYear),
    sex: profile.sex === "unspecified" ? null : SEX_LABELS[profile.sex],
    heightCm: profile.heightCm === null ? null : formatMeasure(profile.heightCm, "cm"),
    sleepNeedBaseMin: sleep.value,
    smokingStatus: formatSmoking(profile.smokingStatus, profile.smokingQuitYear),
    weeklyIntensityGoalMin: intensity.value,
    trainingGoal: TRAINING_GOAL_LABELS[profile.trainingGoal],
    morningTime: profile.morningTime,
  };
  const explanations: Partial<Record<ProfileRowKey, string>> = {
    sleepNeedBaseMin: `${sleep.origin} ${HEALTH_PROFILE_FIELDS.sleepNeedBaseMin.explanation}`,
    weeklyIntensityGoalMin: `${intensity.origin} ${HEALTH_PROFILE_FIELDS.weeklyIntensityGoalMin.explanation}`,
    trainingGoal: goal?.description ?? HEALTH_PROFILE_FIELDS.trainingGoal.explanation,
  };
  const keys = Object.keys(HEALTH_PROFILE_FIELDS) as ProfileRowKey[];
  return keys.map((key) => ({
    key,
    label: HEALTH_PROFILE_FIELDS[key].label,
    value: values[key],
    explanation: explanations[key] ?? HEALTH_PROFILE_FIELDS[key].explanation,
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
