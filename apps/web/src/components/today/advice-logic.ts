import {
  ADVICE_WINDOW_STARTS,
  ADVICE_WINDOWS,
  type AdviceFigure,
  type AdviceSection,
  type AdviceWindow,
  type DayAdvice,
  type EveningSummary,
  type SafetyApplied,
  type SafetyRuleCode,
  type TodayResponse,
  type TrainingIntensity,
  type TrainingPrescription,
  type TrainingChecklist,
  type ZoneGuidance,
} from "@kinetiq/contracts";
import { TRAINING_GOAL_LABELS, zoneGuidanceTodayLine } from "@kinetiq/scoring";
import { zone2PlusMinutes } from "@/lib/metrics/hr-zone-minutes";
import { formatDuration, formatNumber, formatRange, formatTime, getVnDateParts, toVnDateKey } from "@/lib/format";

/*
 * Logic thuần của thẻ khuyến nghị theo khung giờ (docs/design/advice-card.md, evening-summary.md): khung theo giờ
 * Việt Nam, khoá khung chưa tới, tham số `?khung=`, tiêu đề, định dạng kê bài và chữ đọc. Không phụ thuộc React.
 */

/** Tham số URL `?khung=` ứng với từng khung gửi lên API (`window=`). */
export const KHUNG_PARAMS = { sang: "morning", chieu: "training", toi: "evening" } as const satisfies Record<
  string,
  AdviceWindow
>;
export type KhungParam = keyof typeof KHUNG_PARAMS;

const WINDOW_TO_KHUNG: Record<AdviceWindow, KhungParam> = { morning: "sang", training: "chieu", evening: "toi" };

/** Tên ngắn của khung trên bộ chọn. */
export const WINDOW_LABELS: Record<AdviceWindow, string> = { morning: "Sáng", training: "Chiều", evening: "Tối" };

export function khungOf(window: AdviceWindow): KhungParam {
  return WINDOW_TO_KHUNG[window];
}

export type ParsedKhung = { kind: "none" } | { kind: "ok"; window: AdviceWindow } | { kind: "invalid" };

/** `?khung=`: thiếu là `none` (API tự chọn khung hiện tại); giá trị lạ hoặc lặp tham số là `invalid`. */
export function parseKhungParam(raw: string | string[] | undefined): ParsedKhung {
  if (raw === undefined) return { kind: "none" };
  if (typeof raw !== "string" || !Object.hasOwn(KHUNG_PARAMS, raw)) return { kind: "invalid" };
  return { kind: "ok", window: KHUNG_PARAMS[raw as KhungParam] };
}

/** Phút trong ngày của giờ mở khung: sáng 420, chiều 960, tối 1260. */
export function windowStartMinutes(window: AdviceWindow): number {
  const [hour, minute] = ADVICE_WINDOW_STARTS[window].split(":").map(Number) as [number, number];
  return hour * 60 + minute;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Khung hiện tại theo giờ Việt Nam: 07:00–15:59 sáng, 16:00–20:59 chiều, từ 21:00 tối. Từ 00:00 tới 06:59 là
 * tổng kết (`evening`) của hôm qua, nên `date` lùi một ngày.
 */
export function adviceWindowAt(now: number): { date: string; window: AdviceWindow } {
  const { hour, minute } = getVnDateParts(now);
  const minutes = hour * 60 + minute;
  if (minutes < windowStartMinutes("morning")) return { date: toVnDateKey(now - DAY_MS), window: "evening" };
  const window = [...ADVICE_WINDOWS].reverse().find((w) => minutes >= windowStartMinutes(w)) ?? "morning";
  return { date: toVnDateKey(now), window };
}

/**
 * Các khung xem được của ngày `date` lúc `now`: ngày đã qua chỉ có `evening`; hôm nay có các khung đã tới; trước
 * 07:00 hôm nay chưa có khung nào (màn hiện tổng kết hôm qua). Ngày tương lai không có khung nào.
 */
export function openWindowsAt(date: string, now: number): AdviceWindow[] {
  const current = adviceWindowAt(now);
  const today = toVnDateKey(now);
  if (date > today) return [];
  if (date < today) return ["evening"];
  if (current.date !== today) return [];
  return ADVICE_WINDOWS.filter((w) => windowStartMinutes(w) <= windowStartMinutes(current.window));
}

export interface WindowOption {
  window: AdviceWindow;
  label: string;
  start: string;
  /** Khung chưa tới: ô khoá, không bấm được. */
  locked: boolean;
  /** Khung đang xem. */
  current: boolean;
}

/**
 * Ba ô của bộ chọn. Ô khoá khi API không liệt kê khung đó, hoặc khi đồng hồ máy (nếu có) cho biết khung chưa tới;
 * khung đang xem không bao giờ khoá.
 */
export function windowOptions(
  advice: Pick<DayAdvice, "date" | "window" | "availableWindows">,
  deviceNow: number | null = null,
): WindowOption[] {
  const deviceOpen = deviceNow === null ? null : openWindowsAt(advice.date, deviceNow);
  return ADVICE_WINDOWS.map((window) => {
    const current = window === advice.window;
    const locked =
      !current && (!advice.availableWindows.includes(window) || (deviceOpen !== null && !deviceOpen.includes(window)));
    return { window, label: WINDOW_LABELS[window], start: ADVICE_WINDOW_STARTS[window], locked, current };
  });
}

/** Bộ chọn chỉ hiện khi lời khuyên là của hôm nay (không hiện cho ngày đã qua và khoảng 00:00–06:59). */
export function showsWindowSwitch(advice: Pick<DayAdvice, "date">, today: string): boolean {
  return advice.date === today;
}

/** Liên kết của một khung, giữ `?ngay=` và các tham số khác (`kich-ban`). */
export function windowHref(window: AdviceWindow, keep: Record<string, string> = {}): string {
  const params = new URLSearchParams(keep);
  params.set("khung", khungOf(window));
  return `/?${params.toString()}`;
}

/** `2026-12-14` → `14/12/2026`. */
export function fullDate(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

export interface AdviceHeading {
  title: string;
  /** Dòng phụ dưới `h2`, chỉ khoảng 00:00–06:59. */
  caption: string | null;
}

/**
 * `h2` của thẻ: `Khuyến nghị sáng nay`, `Khuyến nghị chiều nay`, `Tổng kết hôm nay`; lời khuyên của ngày khác hôm
 * nay (ngày đã qua, hoặc 00:00–06:59 hiện của hôm qua) là `Tổng kết ngày 14/12/2026`.
 */
export function adviceHeading(advice: Pick<DayAdvice, "date" | "window">, viewedDate: string, today: string): AdviceHeading {
  if (advice.date !== today) {
    const earlyMorning = viewedDate === today;
    return {
      title: `Tổng kết ngày ${fullDate(advice.date)}`,
      caption: earlyMorning ? `Khuyến nghị sáng nay mở lúc ${ADVICE_WINDOW_STARTS.morning}` : null,
    };
  }
  switch (advice.window) {
    case "morning":
      return { title: "Khuyến nghị sáng nay", caption: null };
    case "training":
      return { title: "Khuyến nghị chiều nay", caption: null };
    case "evening":
      return { title: "Tổng kết hôm nay", caption: null };
  }
}

/** Strain một chữ số thập phân như thẻ và tin Telegram: `13,7`, `8,0`. */
export function formatStrain(value: number): string {
  return formatNumber(value, { fractionDigits: 1 });
}

/** Số nguyên giữ nguyên, số lẻ một chữ số: `12`, `12,5`. */
function compactStrain(value: number): string {
  return Number.isInteger(value) ? formatNumber(value) : formatStrain(value);
}

/** Khoảng phút: `45–60 phút`, hai đầu bằng nhau thì `40 phút`. */
export function formatMinutesRange(range: { min: number; max: number }): string {
  return formatRange(range.min, range.max, "phút");
}

/** Tiêu đề khối kê bài: `Chạy bộ 45–60 phút` (`label` chỉ là tên môn). */
export function prescriptionTitle(prescription: Pick<TrainingPrescription, "label" | "durationMin">): string {
  return `${prescription.label} ${formatMinutesRange(prescription.durationMin)}`;
}

export interface SpokenText {
  visible: string;
  spoken: string;
}

const spokenRange = (min: number, max: number) => (min === max ? `${min}` : `từ ${min} đến ${max}`);

/**
 * Cường độ: `Vùng 4 · 151–169 nhịp/phút`; thang gắng sức (hồ sơ có thuốc ảnh hưởng nhịp tim) là `Gắng sức 3–4/10`,
 * thêm ` · vẫn nói chuyện được thành câu` khi `talkTest`, và không bao giờ có nhịp/phút.
 */
export function formatIntensity(intensity: TrainingIntensity): SpokenText {
  if (intensity.mode === "hr") {
    const { bpm, zone } = intensity;
    return {
      visible: `Vùng ${zone} · ${formatRange(bpm.min, bpm.max)} nhịp/phút`,
      spoken: `Vùng ${zone}, ${spokenRange(bpm.min, bpm.max)} nhịp mỗi phút`,
    };
  }
  const { rpe, talkTest } = intensity;
  const talk = talkTest ? " · vẫn nói chuyện được thành câu" : "";
  return {
    visible: `Gắng sức ${formatRange(rpe.min, rpe.max)}/10${talk}`,
    spoken: `Gắng sức ${spokenRange(rpe.min, rpe.max)} trên thang 10${talkTest ? ", vẫn nói chuyện được thành câu" : ""}`,
  };
}

export interface TargetStrainText {
  label: string;
  value: string;
  spoken: string;
}

/**
 * Dòng Strain mục tiêu. `null` (dưới 18 tuổi) thì không có dòng. Chỉ có trần thì `Strain tối đa 8,0`; trần bằng sàn
 * (lớp lọc an toàn kẹp cả hai) thì một số `≤ 12`, không hiện `12–12`. Khung chiều đổi nhãn thành `Strain mục tiêu cả ngày`.
 */
export function formatTargetStrain(
  target: TrainingPrescription["targetStrain"],
  window: AdviceWindow = "morning",
): TargetStrainText | null {
  if (target === null) return null;
  const label = window === "training" ? "Strain mục tiêu cả ngày" : "Strain mục tiêu";
  if (target.min === null) {
    return { label: "Strain tối đa", value: formatStrain(target.max), spoken: `Strain tối đa ${formatStrain(target.max)}` };
  }
  if (target.min === target.max) {
    const value = compactStrain(target.max);
    return { label, value: `≤ ${value}`, spoken: `${label} không quá ${value}` };
  }
  return {
    label,
    value: `${formatStrain(target.min)}–${formatStrain(target.max)}`,
    spoken: `${label} từ ${formatStrain(target.min)} đến ${formatStrain(target.max)}`,
  };
}

/**
 * Dòng việc hiển thị của một phần. Ở phần `training` có kê bài, dòng đầu là câu kê bài mà khối kê bài đã hiện đủ
 * (tin Telegram cũng thay dòng này bằng câu kê bài), nên bỏ để khỏi lặp. Khung chiều chỉ bỏ khi dòng đầu đúng là câu
 * kê bài (mở đầu bằng tên môn), vì ca đã đạt mục tiêu có dòng đầu là lời dặn giãn cơ.
 */
export function visibleSectionLines(
  section: Pick<AdviceSection, "kind" | "lines">,
  advice: Pick<DayAdvice, "window" | "prescription">,
): string[] {
  const { prescription } = advice;
  if (section.kind !== "training" || prescription === null) return section.lines;
  const [first, ...rest] = section.lines;
  if (first === undefined) return [];
  if (advice.window === "morning" || first.startsWith(`${prescription.label} `)) return rest;
  return section.lines;
}

export interface StrainProgress {
  value: number;
  /** Phần trăm trên thang 0–21. */
  valuePct: number;
  target: { fromPct: number; toPct: number; text: string } | null;
  reached: boolean;
  ariaLabel: string;
}

const STRAIN_MAX = 21;
const pctOf = (value: number) => Math.min(100, Math.max(0, (value / STRAIN_MAX) * 100));

/** Thanh Strain đã đạt trên thang 0–21 kèm khung mục tiêu; đã đạt khi ≥ sàn, hoặc ≥ trần khi chỉ có trần. */
export function strainProgress(
  value: number,
  target: { min: number | null; max: number } | null,
): StrainProgress {
  const reached = target !== null && value >= (target.min ?? target.max);
  const from = target === null ? null : (target.min ?? 0);
  const targetPart =
    target === null || from === null
      ? null
      : {
          fromPct: pctOf(from),
          toPct: pctOf(target.max),
          text: target.min === null ? `tối đa ${formatStrain(target.max)}` : formatRange(target.min, target.max, undefined, { fractionDigits: 1 }),
        };
  const spokenTarget =
    target === null
      ? ""
      : target.min === null
        ? `, mục tiêu tối đa ${formatStrain(target.max)}`
        : `, mục tiêu từ ${formatStrain(target.min)} đến ${formatStrain(target.max)}`;
  return {
    value,
    valuePct: pctOf(value),
    target: targetPart,
    reached,
    ariaLabel: `Strain đã đạt ${formatStrain(value)} trên thang ${STRAIN_MAX}${spokenTarget}${reached ? ", đã đạt" : target ? ", chưa đạt" : ""}`,
  };
}

/** Nhãn ngắn của từng mã quy tắc an toàn, theo thứ tự hiển thị trong tiêu đề dải. */
export const SAFETY_RULE_LABELS: Readonly<Record<SafetyRuleCode, string>> = {
  injury_knee: "đầu gối",
  injury_ankle: "cổ chân",
  injury_lower_back: "lưng dưới",
  injury_shoulder: "vai",
  injury_wrist: "cổ tay",
  injury_other: "chấn thương khác",
  hr_medication: "thuốc ảnh hưởng nhịp tim",
  condition_cardio: "tim mạch, huyết áp",
  condition_diabetes: "tiểu đường",
  condition_asthma: "hen, COPD",
  pregnancy: "thai kỳ",
  under_18: "dưới 18 tuổi",
};

/** `Đã điều chỉnh theo hồ sơ: đầu gối, thuốc ảnh hưởng nhịp tim`; `null` khi không có quy tắc nào. */
export function safetyTitle(safety: readonly Pick<SafetyApplied, "code">[]): string | null {
  if (safety.length === 0) return null;
  const codes = new Set(safety.map((rule) => rule.code));
  const labels = (Object.keys(SAFETY_RULE_LABELS) as SafetyRuleCode[])
    .filter((code) => codes.has(code))
    .map((code) => SAFETY_RULE_LABELS[code]);
  return `Đã điều chỉnh theo hồ sơ: ${labels.join(", ")}`;
}

/**
 * Chân thẻ: `Luật và AI · 08:32` khi thẻ có khối nhận định, `Viết bởi AI · 08:32` với bản lưu cũ do mô hình viết cả thẻ,
 * còn lại `Viết theo luật · 08:32`; ngày khác hôm nay thì `15/12 07:40`.
 */
export function sourceLabel(
  advice: Pick<DayAdvice, "source" | "generatedAt">,
  today: string,
  hasInsight = false,
): string {
  const who = hasInsight ? "Luật và AI" : advice.source === "llm" ? "Viết bởi AI" : "Viết theo luật";
  const generated = Date.parse(advice.generatedAt);
  const generatedDay = toVnDateKey(generated);
  const time = formatTime(generated);
  const when = generatedDay === today ? time : `${generatedDay.slice(8, 10)}/${generatedDay.slice(5, 7)} ${time}`;
  return `${who} · ${when}`;
}

export interface FallbackNotice {
  title: string;
  description: string;
}

/**
 * Bản lùi "Chưa có dữ liệu đêm qua": khung sáng của hôm nay mà Hồi phục chưa tính được vì thiếu giấc ngủ chính hoặc
 * HRV (`scores.recovery.flags`). `updatedAt` là mốc đồng bộ gần nhất để nói số đêm qua chưa về.
 */
export function fallbackNotice(
  advice: Pick<DayAdvice, "date" | "window">,
  recovery: Pick<TodayResponse["scores"]["recovery"], "value" | "flags">,
  updatedAt: string | null,
  today: string,
): FallbackNotice | null {
  if (advice.window !== "morning" || advice.date !== today || recovery.value !== null) return null;
  const noSleep = recovery.flags.includes("no_main_sleep");
  if (!noSleep && !recovery.flags.includes("missing_hrv")) return null;
  if (noSleep) {
    const syncedAt = updatedAt === null ? Number.NaN : Date.parse(updatedAt);
    const syncedDay = Number.isNaN(syncedAt) ? null : toVnDateKey(syncedAt);
    const synced =
      syncedDay === null
        ? "Chưa có lần đồng bộ nào."
        : `Lần đồng bộ gần nhất ${syncedDay.slice(8, 10)}/${syncedDay.slice(5, 7)} lúc ${formatTime(syncedAt)}.`;
    return {
      title: "Chưa có dữ liệu đêm qua",
      description: `${synced} Bấm Đồng bộ ngay ở trên; trong lúc chờ, lời khuyên dưới đây dùng số gần nhất có ngày đi kèm.`,
    };
  }
  return {
    title: "Đêm qua thiếu HRV",
    description:
      "Chưa tính được Hồi phục. Lời khuyên dưới đây dùng số gần nhất có ngày đi kèm; đeo đồng hồ khi ngủ để có gợi ý sáng mai.",
  };
}

/** Chữ đọc của một chip số: `7g12p` → `7 giờ 12 phút`, `93%` → `93 phần trăm`, `12,7–15,7` → `12,7 đến 15,7`. */
export function spokenFigure(figure: Pick<AdviceFigure, "label" | "display">): string {
  const display = figure.display
    .replace(/(\d+)g(\d+)p/g, "$1 giờ $2 phút")
    .replace(/(\d+)p\b/g, "$1 phút")
    .replace(/%/g, " phần trăm")
    .replace(/–/g, " đến ")
    .replace(/·/g, ",");
  return `${figure.label} ${display}.`;
}

/** Nhu cầu ngủ để ghép câu giờ đi ngủ của tổng kết (`Nhu cầu ngủ` trong `figures`). */
export function sleepNeedDisplay(summary: Pick<EveningSummary, "figures">): string | null {
  return summary.figures.find((figure) => figure.label === "Nhu cầu ngủ")?.display ?? null;
}

/** Nhãn ô phút vận động tuần: phút ở vùng tim 2 trở lên của các buổi tập từ Thứ Hai. */
export const INTENSITY_WEEK_LABEL = "Phút vùng tim 2+ tuần này";

/** Chữ thêm vào dòng giờ của một buổi tập: `21p vùng 2+`; `null` khi buổi không có số vùng tim. */
export function activityZoneCaption(activity: EveningSummary["activities"][number]): string | null {
  const minutes = zone2PlusMinutes(activity.hrZones);
  return minutes === null ? null : `${formatDuration(minutes)} vùng 2+`;
}

/**
 * Dòng giải thích vì sao bản sáng chọn vùng tim này, dựng từ `recommendation.facts.zoneGuidance` của ngày đang xem
 * (cùng câu `@kinetiq/scoring` đưa vào phần Hoạt động). `null` khi không phải bản sáng của ngày đang xem, đang dùng
 * bản lùi, lý do là an toàn, hoặc phần Hoạt động đã có câu này (bản lưu dựng sau khi có trường này). `checklist`
 * (`facts.checklist`) cho Biohacking nói theo liều tập (`vùng 2 tuần này 54/180 phút`); vắng thì câu theo tỷ lệ vùng.
 */
export function morningZoneLine(
  advice: Pick<DayAdvice, "window" | "date" | "sections">,
  zoneGuidance: ZoneGuidance | null | undefined,
  viewedDate: string,
  fallback: boolean,
  checklist?: TrainingChecklist | null,
): string | null {
  if (zoneGuidance == null || fallback || advice.window !== "morning" || advice.date !== viewedDate) return null;
  const line = zoneGuidanceTodayLine(zoneGuidance, checklist);
  if (line === null) return null;
  const lead = `Mục tiêu ${TRAINING_GOAL_LABELS[zoneGuidance.goal]}`;
  const training = advice.sections.find((section) => section.kind === "training");
  if (training === undefined) return null;
  return training.lines.some((existing) => existing.startsWith(lead)) ? null : line;
}

/** Dòng phụ ô phút cường độ tuần. */
export function intensityWeekCaption(week: EveningSummary["intensityWeek"]): string {
  if (week === null) return "Chưa đủ số ngày để tính";
  return week.remainingMin === 0 ? "đã đạt mục tiêu tuần" : `còn ${formatNumber(week.remainingMin)} phút`;
}

/** Dòng phụ ô Strain của tổng kết: `mục tiêu 13,7–16,7 · chưa đạt`; không có mục tiêu thì `null`. */
export function eveningStrainCaption(strain: EveningSummary["strain"]): string | null {
  const { value, target } = strain;
  if (target === null) return null;
  const text = target.min === null ? `tối đa ${formatStrain(target.max)}` : formatRange(target.min, target.max, undefined, { fractionDigits: 1 });
  if (value === null) return `mục tiêu ${text}`;
  const reached = value >= (target.min ?? target.max);
  return `mục tiêu ${text} · ${reached ? "đã đạt" : "chưa đạt"}`;
}

export type JournalNotice =
  | { kind: "prompt"; title: string; description: string }
  | { kind: "line"; text: string; state: EveningSummary["journal"] };

/**
 * Ngày của tổng kết so với lúc xem: `today` (21:00–23:59), `last-night` (00:00–06:59 xem tổng kết hôm qua, vẫn kịp
 * ghi nhật ký), `past` (ngày đã qua chọn bằng `?ngay=`).
 */
export type SummaryDay = "today" | "last-night" | "past";

export function summaryDayOf(adviceDate: string, viewedDate: string, today: string): SummaryDay {
  if (adviceDate === today) return "today";
  return viewedDate === today ? "last-night" : "past";
}

/** Khối nhật ký của tổng kết: chưa ghi thì mời ghi (còn kịp); ngày đã qua chỉ một dòng chữ. */
export function journalNotice(journal: EveningSummary["journal"], day: SummaryDay): JournalNotice {
  const word = day === "today" ? "hôm nay" : day === "last-night" ? "hôm qua" : "ngày này";
  switch (journal) {
    case "missing":
      return day === "past"
        ? { kind: "line", text: "Chưa ghi nhật ký ngày này.", state: journal }
        : {
            kind: "prompt",
            title: `Chưa ghi nhật ký ${word}`,
            description: "Ghi trước khi ngủ để sáng mai có so sánh thói quen.",
          };
    case "filled":
      return { kind: "line", text: `Đã ghi nhật ký ${word}.`, state: journal };
    case "skipped":
      return { kind: "line", text: `Đã bỏ qua nhật ký ${word}.`, state: journal };
  }
}
