import type { MockScenario } from "@/lib/data-source";
import { getVnDateParts } from "@/lib/format";

export const PROFILE_PATH = "/toi";
export const PROFILE_EDIT_PATH = "/toi/ho-so";
export const LAB_RESULTS_PATH = "/toi/xet-nghiem";
export const BODY_MEASUREMENTS_PATH = "/toi/so-do-co-the";

/** Tham số báo cho `/toi` biết vừa lưu hồ sơ (`da-luu=ho-so`) và có tính lại điểm không (`tinh-lai=1`). */
const SAVED_PARAM = "da-luu";
const SAVED_VALUE = "ho-so";
const RECALC_PARAM = "tinh-lai";
const SCENARIO_PARAM = "kich-ban";

/** Năm hiện tại theo giờ Việt Nam, dùng cho khoảng năm hợp lệ và tuổi. */
export function currentVnYear(now: Date = new Date()): number {
  return getVnDateParts(now).year;
}

function withScenario(params: URLSearchParams, scenario: MockScenario | undefined): string {
  // Chế độ mock giữ kịch bản giữa các trang; "ready" là mặc định nên không cần ghi.
  if (scenario && scenario !== "ready") params.set(SCENARIO_PARAM, scenario);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** `/toi` (kèm kịch bản mock nếu có). */
export function profileHomeHref(scenario?: MockScenario): string {
  return `${PROFILE_PATH}${withScenario(new URLSearchParams(), scenario)}`;
}

/** `/toi/ho-so` (kèm kịch bản mock nếu có). */
export function profileEditHref(scenario?: MockScenario): string {
  return `${PROFILE_EDIT_PATH}${withScenario(new URLSearchParams(), scenario)}`;
}

/** Địa chỉ sau khi lưu xong: `/toi?da-luu=ho-so` và `tinh-lai=1` khi trường đã đổi làm tính lại điểm. */
export function savedProfileHref(recalculating: boolean, scenario?: MockScenario): string {
  const params = new URLSearchParams({ [SAVED_PARAM]: SAVED_VALUE });
  if (recalculating) params.set(RECALC_PARAM, "1");
  return `${PROFILE_PATH}${withScenario(params, scenario)}`;
}

export interface SavedProfileNotice {
  recalculating: boolean;
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Đọc `?da-luu=ho-so&tinh-lai=1` của `/toi`; không có (hoặc giá trị lạ) thì `null`. */
export function readSavedProfileNotice(
  searchParams: Record<string, string | string[] | undefined>,
): SavedProfileNotice | null {
  if (first(searchParams[SAVED_PARAM]) !== SAVED_VALUE) return null;
  return { recalculating: first(searchParams[RECALC_PARAM]) === "1" };
}
