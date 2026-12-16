import { HEIGHT_CM_RANGE, SLEEP_NEED_BASE_RANGE, WEEKLY_INTENSITY_GOAL_RANGE } from "@kinetiq/contracts";
import type { Profile, Sex, SmokingStatus, TrainingGoal, UpdateProfileRequest } from "@kinetiq/contracts";
import { formatDuration, formatNumber, parseDecimalInput } from "@/lib/format";
import { defaultSleepNeedMin } from "./health-profile-copy";

// Logic thuần của biểu mẫu sửa hồ sơ: trạng thái ô nhập, kiểm ở client, trường đã đổi và ánh xạ lỗi 400 của
// API vào từng ô. Câu lỗi theo docs/design/health-profile.md §4.2.

export type ProfileFieldKey =
  | "birthYear"
  | "sex"
  | "heightCm"
  | "sleepNeedBaseMin"
  | "smokingStatus"
  | "smokingQuitYear"
  | "weeklyIntensityGoalMin"
  | "trainingGoal"
  | "morningTime";

export const PROFILE_FIELD_KEYS: readonly ProfileFieldKey[] = [
  "birthYear",
  "sex",
  "heightCm",
  "sleepNeedBaseMin",
  "smokingStatus",
  "smokingQuitYear",
  "weeklyIntensityGoalMin",
  "trainingGoal",
  "morningTime",
];

/** Nhãn ô trong khối tóm tắt lỗi. */
export const PROFILE_FIELD_LABELS: Record<ProfileFieldKey, string> = {
  birthYear: "Năm sinh",
  sex: "Giới tính",
  heightCm: "Chiều cao",
  sleepNeedBaseMin: "Nhu cầu ngủ",
  smokingStatus: "Hút thuốc",
  smokingQuitYear: "Năm bỏ thuốc",
  weeklyIntensityGoalMin: "Mục tiêu phút vận động mỗi tuần",
  trainingGoal: "Mục tiêu thể lực",
  morningTime: "Giờ đồng bộ và khuyến nghị buổi sáng",
};

/** Mã (`id`) của phần tử để liên kết tóm tắt nhảy tới ô. */
export const PROFILE_FIELD_IDS: Record<ProfileFieldKey, string> = {
  birthYear: "nam-sinh",
  sex: "gioi-tinh",
  heightCm: "chieu-cao",
  sleepNeedBaseMin: "nhu-cau-ngu",
  smokingStatus: "hut-thuoc",
  smokingQuitYear: "nam-bo-thuoc",
  weeklyIntensityGoalMin: "muc-tieu-phut",
  trainingGoal: "muc-tieu-the-luc",
  morningTime: "gio-buoi-sang",
};

export type ProfileFieldErrors = Partial<Record<ProfileFieldKey, string>>;

/**
 * Ô nhập ở dạng chữ để người dùng gõ tự do; `sleepNeedBaseMin` rỗng nghĩa là "Mặc định theo tuổi",
 * `weeklyIntensityGoalMin` rỗng nghĩa là mặc định 150 phút, `morningTime` là `HH:MM` của ô giờ.
 */
export interface ProfileFormState {
  birthYear: string;
  sex: Sex;
  heightCm: string;
  sleepNeedBaseMin: string;
  smokingStatus: SmokingStatus;
  smokingQuitYear: string;
  weeklyIntensityGoalMin: string;
  trainingGoal: TrainingGoal;
  morningTime: string;
}

const MIN_YEAR = 1900;

/** Số trong ô nhập về chữ: 68.5 → `68,5` (người dùng Việt gõ dấu phẩy). */
function numberToInput(value: number | null): string {
  return value === null ? "" : String(value).replace(".", ",");
}

export function profileToFormState(profile: Profile): ProfileFormState {
  return {
    birthYear: profile.birthYear === null ? "" : String(profile.birthYear),
    sex: profile.sex,
    heightCm: numberToInput(profile.heightCm),
    sleepNeedBaseMin: profile.sleepNeedBaseMin === null ? "" : String(profile.sleepNeedBaseMin),
    smokingStatus: profile.smokingStatus,
    smokingQuitYear: profile.smokingQuitYear === null ? "" : String(profile.smokingQuitYear),
    weeklyIntensityGoalMin: profile.weeklyIntensityGoalMin === null ? "" : String(profile.weeklyIntensityGoalMin),
    trainingGoal: profile.trainingGoal,
    morningTime: profile.morningTime,
  };
}

/**
 * Mục tiêu phút là số nguyên trong khoảng cho phép, `null` khi ô rỗng, `NaN` khi sai. Chấp nhận dấu chấm ngăn
 * hàng nghìn kiểu Việt (`1.200`); số lẻ như `30.5` hay `30,5` là sai.
 */
function parseIntensityGoal(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const digits = /^\d{1,3}(\.\d{3})+$/.test(trimmed) ? trimmed.replace(/\./g, "") : trimmed;
  if (!/^\d+$/.test(digits)) return Number.NaN;
  const value = Number(digits);
  return value >= WEEKLY_INTENSITY_GOAL_RANGE.min && value <= WEEKLY_INTENSITY_GOAL_RANGE.max ? value : Number.NaN;
}

const MORNING_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Năm 4 chữ số trong khoảng cho phép, hoặc `null` khi ô rỗng, hoặc `NaN` khi sai. */
function parseYear(text: string, currentYear: number): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (!/^\d{4}$/.test(trimmed)) return Number.NaN;
  const year = Number(trimmed);
  return year >= MIN_YEAR && year <= currentYear ? year : Number.NaN;
}

function parseMeasure(text: string, range: { min: number; max: number }): number | null {
  const value = parseDecimalInput(text);
  if (value === null || Number.isNaN(value)) return value;
  return value >= range.min && value <= range.max ? value : Number.NaN;
}

/** Giá trị nhu cầu ngủ đã chọn: `null` là mặc định theo tuổi. */
function parseSleepNeed(text: string): number | null {
  return text === "" ? null : Number(text);
}

/** Kiểm ở client trước khi gửi; mỗi ô sai có đúng câu của đặc tả. Ô trống hợp lệ (nghĩa là "chưa nhập"). */
export function validateProfileForm(state: ProfileFormState, currentYear: number): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};

  const birthYear = parseYear(state.birthYear, currentYear);
  if (Number.isNaN(birthYear)) errors.birthYear = `Năm sinh phải từ ${MIN_YEAR} đến ${currentYear}.`;

  const heightText = state.heightCm.trim();
  if (heightText !== "") {
    const raw = parseDecimalInput(heightText);
    if (raw === null || Number.isNaN(raw)) errors.heightCm = "Chiều cao phải là số, ví dụ 172.";
    else if (Number.isNaN(parseMeasure(heightText, HEIGHT_CM_RANGE))) {
      errors.heightCm = `Chiều cao phải từ ${HEIGHT_CM_RANGE.min} đến ${HEIGHT_CM_RANGE.max} cm.`;
    }
  }

  // Ô năm bỏ thuốc chỉ có hiệu lực khi chọn `Đã bỏ`; ô ẩn giữ số đã nhập nhưng không bị kiểm.
  if (state.smokingStatus === "former") {
    const quitYear = parseYear(state.smokingQuitYear, currentYear);
    if (Number.isNaN(quitYear)) {
      errors.smokingQuitYear = `Năm bỏ thuốc phải từ ${MIN_YEAR} đến ${currentYear}.`;
    } else if (quitYear !== null && birthYear !== null && !Number.isNaN(birthYear) && quitYear < birthYear) {
      errors.smokingQuitYear = "Năm bỏ thuốc không được trước năm sinh.";
    }
  }

  if (Number.isNaN(parseIntensityGoal(state.weeklyIntensityGoalMin))) {
    errors.weeklyIntensityGoalMin = `Mục tiêu phút vận động phải là số nguyên từ ${formatNumber(
      WEEKLY_INTENSITY_GOAL_RANGE.min,
    )} đến ${formatNumber(WEEKLY_INTENSITY_GOAL_RANGE.max)} phút mỗi tuần.`;
  }

  if (!MORNING_TIME_PATTERN.test(state.morningTime)) {
    errors.morningTime = "Giờ buổi sáng phải có dạng HH:MM, ví dụ 06:25.";
  }

  return errors;
}

/**
 * Chỉ các trường đã đổi so với hồ sơ đang lưu. Ô số để trống gửi `null`. Đổi khỏi `Đã bỏ` thì gửi kèm
 * `smokingQuitYear: null` (API không tự xoá và từ chối năm bỏ thuốc đi với trạng thái khác `former`).
 * Chỉ gọi khi `validateProfileForm` không có lỗi.
 */
export function buildProfilePatch(profile: Profile, state: ProfileFormState, currentYear: number): UpdateProfileRequest {
  const patch: UpdateProfileRequest = {};

  const birthYear = parseYear(state.birthYear, currentYear);
  if (birthYear !== profile.birthYear) patch.birthYear = birthYear;
  if (state.sex !== profile.sex) patch.sex = state.sex;
  const heightCm = parseDecimalInput(state.heightCm);
  if (heightCm !== profile.heightCm) patch.heightCm = heightCm;
  const sleepNeed = parseSleepNeed(state.sleepNeedBaseMin);
  if (sleepNeed !== profile.sleepNeedBaseMin) patch.sleepNeedBaseMin = sleepNeed;
  if (state.smokingStatus !== profile.smokingStatus) patch.smokingStatus = state.smokingStatus;

  if (state.smokingStatus === "former") {
    const quitYear = parseYear(state.smokingQuitYear, currentYear);
    if (quitYear !== profile.smokingQuitYear) patch.smokingQuitYear = quitYear;
  } else if (profile.smokingQuitYear !== null) {
    patch.smokingQuitYear = null;
  }

  const intensityGoal = parseIntensityGoal(state.weeklyIntensityGoalMin);
  if (intensityGoal !== profile.weeklyIntensityGoalMin) patch.weeklyIntensityGoalMin = intensityGoal;
  if (state.trainingGoal !== profile.trainingGoal) patch.trainingGoal = state.trainingGoal;
  if (state.morningTime !== profile.morningTime) patch.morningTime = state.morningTime;

  return patch;
}

/** Đổi năm sinh, giới tính hoặc nhu cầu ngủ thì API xếp việc tính lại điểm 28 ngày gần nhất. */
export function patchRecalculatesScores(patch: UpdateProfileRequest): boolean {
  return patch.birthYear !== undefined || patch.sex !== undefined || patch.sleepNeedBaseMin !== undefined;
}

export interface SleepNeedOption {
  /** `""` là mặc định theo tuổi; còn lại là số phút. */
  value: string;
  label: string;
}

/**
 * Lựa chọn nhu cầu ngủ: `Mặc định theo tuổi (…)` (tính lại theo năm sinh đang nhập), rồi 13 mức từ 6g30p tới
 * 9g30p, bước 15 phút. Giá trị đang lưu không chia hết cho 15 thì thêm `… (đang dùng)` đúng vị trí.
 */
export function sleepNeedOptions(
  storedMin: number | null,
  birthYearInput: string,
  currentYear: number,
): SleepNeedOption[] {
  const parsed = parseYear(birthYearInput, currentYear);
  const birthYear = parsed === null || Number.isNaN(parsed) ? null : parsed;
  const options: SleepNeedOption[] = [
    {
      value: "",
      label: `Mặc định theo tuổi (${formatDuration(defaultSleepNeedMin(birthYear, currentYear))})`,
    },
  ];
  const levels: number[] = [];
  for (let min = SLEEP_NEED_BASE_RANGE.min; min <= SLEEP_NEED_BASE_RANGE.max; min += 15) levels.push(min);
  const offGrid = storedMin !== null && !levels.includes(storedMin) ? storedMin : null;
  const all = offGrid === null ? levels : [...levels, offGrid].sort((a, b) => a - b);
  for (const min of all) {
    options.push({
      value: String(min),
      label: min === offGrid ? `${formatDuration(min)} (đang dùng)` : formatDuration(min),
    });
  }
  return options;
}

export interface MappedApiErrors {
  /** Lỗi theo ô, nguyên câu của API. */
  fields: ProfileFieldErrors;
  /** Câu của API không gắn được vào ô nào (`path` rỗng hoặc lạ). */
  unmapped: string[];
}

/** Ánh xạ `details[]` của lỗi 400 vào ô theo `path`; hiện nguyên `message` của API. */
export function mapApiFieldErrors(details: ReadonlyArray<{ path: string; message: string }>): MappedApiErrors {
  const fields: ProfileFieldErrors = {};
  const unmapped: string[] = [];
  for (const { path, message } of details) {
    const key = PROFILE_FIELD_KEYS.find((candidate) => candidate === path);
    if (key === undefined) unmapped.push(message);
    else fields[key] ??= message;
  }
  return { fields, unmapped };
}
