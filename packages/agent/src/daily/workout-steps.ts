// Các bước của buổi tập AI soạn (Spec §10.8). Mô hình trả từng bước có cấu trúc; mã kiểm môn, vùng, số phút, số hiệp theo giới
// hạn hồ sơ rồi tự ghép câu, nên câu hiện trên thẻ không thể nêu bài khác với bài đã kiểm. Phần chữ tự do duy nhất là `cue`
// (cách làm), không có chữ số, không đạt bộ kiểm thì bỏ riêng nó.
import { sportLabel } from "@kinetiq/scoring";
import type { TrainingPrescription } from "@kinetiq/contracts";
import { z } from "zod";
import { WORKOUT_SPORTS, buildWorkout, type WorkoutBounds, type WorkoutLimits, type WorkoutSport } from "./ai-workout.js";
import { isArticle } from "./insight-text.js";
import { extractNumbers } from "./number-guard.js";

const PHASES = { warm_up: "Khởi động", main: "Phần chính", cool_down: "Thả lỏng" } as const;

export const WorkoutStepSchema = z.object({
  phase: z.enum(["warm_up", "main", "cool_down"]),
  activity: z.enum([...WORKOUT_SPORTS, "none"]).describe("Mã môn trong monDuocChon; none cho việc không phải vận động, ví dụ đi ngủ sớm"),
  zone: z.number().describe("Vùng tim của bước, số nguyên từ 1, không quá zone của buổi; giãn cơ và sức mạnh thì ghi 1"),
  sets: z.number().describe("Số hiệp, 1 nếu làm liền một mạch"),
  minutes: z.number().describe("Số phút của MỖI hiệp, số nguyên hoặc lẻ 0.5; 0 khi đếm theo số lần"),
  reps: z.number().describe("Số lần mỗi hiệp cho bài sức mạnh; 0 khi đếm theo phút"),
  restMinutes: z.number().describe("Số phút nghỉ giữa các hiệp, số nguyên hoặc lẻ 0.5; 0 nếu không nghỉ"),
  cue: z.string().describe("Cách làm hoặc tên động tác, tối đa 90 ký tự, KHÔNG có con số; có thể rỗng"),
});
export type WorkoutStep = z.infer<typeof WorkoutStepSchema>;

const CUE_MAX = 90;
const STEPS_MAX = 6;
/** Phần nghỉ và thả lỏng hay làm tổng lệch vài phút so với thời lượng đã chọn. */
const TOTAL_SLACK_MIN = 5;
const SET_LIMITS = { sets: 20, reps: 30, rest: 10 } as const;
/** Thai kỳ, dưới 18 tuổi, đau lưng dưới: số lần thấp nghĩa là tạ nặng. */
const LIGHT_REPS_MIN = 8;

export interface StepRules {
  limits: WorkoutLimits;
  bounds: WorkoutBounds;
  /** Vùng và tổng số phút tối đa của cả buổi. */
  maxZone: number;
  maxMinutes: number;
  lightStrength: boolean;
  /** Ngày nghỉ thì không chia khởi động, phần chính, thả lỏng. */
  phased: boolean;
  /** Bộ kiểm chữ cho `cue`. */
  cueAllowed: (cue: string) => boolean;
}

const nameOf = (activity: WorkoutSport): string => (activity === "stretching" ? "giãn cơ" : (sportLabel(activity) ?? activity));
const upperFirst = (s: string): string => s.charAt(0).toLocaleUpperCase("vi") + s.slice(1);

function cleanCue(raw: string, allowed: StepRules["cueAllowed"]): string {
  const cue = raw.trim().replace(/[.;,\s]+$/u, "");
  const hasNumber = extractNumbers(cue).some((n) => n.raw.toLocaleLowerCase("vi") !== "một" || !isArticle(n, cue.slice(cue.indexOf(n.raw) + n.raw.length)));
  return cue === "" || cue.length > CUE_MAX || hasNumber || /\d/u.test(cue) || !allowed(cue) ? "" : upperFirst(cue);
}

/** Người dùng thuốc ảnh hưởng nhịp tim thì đo bằng mức gắng sức, như thẻ kê bài. */
const effortOf = (intensity: TrainingPrescription["intensity"]): string =>
  intensity.mode === "rpe" ? ` ở mức gắng sức ${intensity.rpe.min}–${intensity.rpe.max}/10` : ` ở vùng ${intensity.zone}`;

/** `0.5` là `30 giây`, `1.5` là `90 giây`, `2.5` là `2 phút 30 giây`. */
function duration(minutes: number): string {
  if (Number.isInteger(minutes)) return `${minutes} phút`;
  return minutes < 2 ? `${minutes * 60} giây` : `${Math.floor(minutes)} phút 30 giây`;
}

function describe(step: WorkoutStep, activity: WorkoutSport, cue: string, intensity: TrainingPrescription["intensity"], phased: boolean): string {
  const { sets, minutes, reps, restMinutes, phase } = step;
  const each = reps > 0 ? `${reps} lần` : duration(minutes);
  const amount = sets === 1 ? each : `${sets} hiệp, mỗi hiệp ${each}`;
  const zoned = reps > 0 || activity === "stretching" ? "" : effortOf(intensity);
  const rest = sets > 1 && restMinutes > 0 ? `, nghỉ ${duration(restMinutes)} giữa các hiệp` : "";
  const name = nameOf(activity);
  return `${phased ? `${PHASES[phase]}: ${name}` : upperFirst(name)} ${amount}${zoned}${rest}.${cue === "" ? "" : ` ${cue}.`}`;
}

/** Câu của từng bước; `null` khi có bước vượt giới hạn, số vô lý, hay tổng dài hơn buổi. */
export function buildSteps(steps: readonly WorkoutStep[], rules: StepRules): string[] | null {
  const { limits, bounds, maxZone, maxMinutes, lightStrength, phased, cueAllowed } = rules;
  if (steps.length > STEPS_MAX) return null;
  let total = 0;
  const lines: string[] = [];
  for (const step of steps) {
    const { activity, sets, minutes, reps, restMinutes } = step;
    // Giãn cơ và sức mạnh không đo bằng vùng tim, nên mô hình hay ghi 0.
    const zone = step.zone === 0 && (activity === "stretching" || activity === "strength_training") ? 1 : step.zone;
    const cue = cleanCue(step.cue, cueAllowed);
    if (activity === "none") {
      if (cue !== "") lines.push(`${cue}.`);
      continue;
    }
    if (![zone, sets, minutes * 2, reps, restMinutes * 2].every((n) => Number.isInteger(n) && n >= 0)) return null;
    if (sets < 1 || sets > SET_LIMITS.sets || reps > SET_LIMITS.reps || restMinutes > SET_LIMITS.rest) return null;
    if (minutes === 0 && reps === 0) return null;
    // Đếm theo số lần chỉ dành cho bài sức mạnh.
    if (reps > 0 && (activity !== "strength_training" || (lightStrength && reps < LIGHT_REPS_MIN))) return null;
    if (zone > maxZone) return null;
    // Đi bộ và giãn cơ luôn dùng được để khởi động, trừ khi đã chạm trần Strain.
    const sports = bounds.sports.includes("walking") ? bounds.sports : (["stretching"] as WorkoutSport[]);
    const checked = buildWorkout({ sport: activity, zone, minMinutes: 5, maxMinutes: 5 }, limits, { ...bounds, sports });
    if (checked === null) return null;
    total += sets * minutes + (sets - 1) * restMinutes;
    lines.push(describe(step, activity, cue, checked.intensity, phased));
  }
  return total > maxMinutes + TOTAL_SLACK_MIN ? null : lines;
}
