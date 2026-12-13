import { LAB_RESULTS_PER_REQUEST_MAX } from "@kinetiq/contracts";
import type { MockScenario } from "@/lib/data-source";
import { LAB_RESULTS_PATH } from "../health-profile-links";
import { formatLocalDate } from "./lab-results-logic";

export { LAB_RESULTS_PATH };

const SCENARIO_PARAM = "kich-ban";
const NOTICE_PARAM = "da-luu";
const COUNT_PARAM = "so";
const DATE_PARAM = "ngay";
const NAME_PARAM = "ten";

function scenarioParams(scenario: MockScenario | undefined): URLSearchParams {
  const params = new URLSearchParams();
  // Chế độ mock giữ kịch bản giữa các trang; "ready" là mặc định nên không cần ghi.
  if (scenario && scenario !== "ready") params.set(SCENARIO_PARAM, scenario);
  return params;
}

function withQuery(path: string, params: URLSearchParams): string {
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

/** Việc vừa xong, báo bằng dải trên `/toi/xet-nghiem`. */
export type LabNotice =
  | { kind: "created"; count: number; measuredOn: string }
  | { kind: "updated"; name: string }
  | { kind: "deleted"; name: string; measuredOn: string };

const NOTICE_VALUES = { created: "them", updated: "sua", deleted: "xoa" } as const;

/** `/toi/xet-nghiem`, kèm dải thông báo và kịch bản mock nếu có. */
export function labResultsHref(scenario?: MockScenario, notice?: LabNotice): string {
  const params = scenarioParams(scenario);
  if (notice) {
    params.set(NOTICE_PARAM, NOTICE_VALUES[notice.kind]);
    if (notice.kind === "created") {
      params.set(COUNT_PARAM, String(notice.count));
      params.set(DATE_PARAM, notice.measuredOn);
    } else {
      params.set(NAME_PARAM, notice.name);
      if (notice.kind === "deleted") params.set(DATE_PARAM, notice.measuredOn);
    }
  }
  return withQuery(LAB_RESULTS_PATH, params);
}

/** `/toi/xet-nghiem/them`. */
export function labResultNewHref(scenario?: MockScenario): string {
  return withQuery(`${LAB_RESULTS_PATH}/them`, scenarioParams(scenario));
}

const METHOD_PARAM = "cach";
const PHOTO_METHOD = "chup";

/** `/toi/xet-nghiem/them?cach=chup`: luồng chụp phiếu khám. */
export function labResultPhotoHref(scenario?: MockScenario): string {
  const params = new URLSearchParams({ [METHOD_PARAM]: PHOTO_METHOD });
  for (const [key, value] of scenarioParams(scenario)) params.set(key, value);
  return withQuery(`${LAB_RESULTS_PATH}/them`, params);
}

/** `?cach=chup` của `/toi/xet-nghiem/them` mở luồng chụp phiếu; giá trị khác là biểu mẫu nhập tay. */
export function isPhotoMethod(params: Record<string, string | string[] | undefined>): boolean {
  const value = params[METHOD_PARAM];
  return (Array.isArray(value) ? value[0] : value) === PHOTO_METHOD;
}

/** `/toi/xet-nghiem/<id>`. */
export function labResultEditHref(id: string, scenario?: MockScenario): string {
  return withQuery(`${LAB_RESULTS_PATH}/${encodeURIComponent(id)}`, scenarioParams(scenario));
}

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function readDate(params: SearchParams): string | null {
  const value = first(params[DATE_PARAM]);
  return value && DATE_PATTERN.test(value) ? value : null;
}

function readName(params: SearchParams): string | null {
  const value = first(params[NAME_PARAM])?.trim();
  return value ? value.slice(0, 120) : null;
}

/** Đọc `?da-luu=them|sua|xoa` của `/toi/xet-nghiem`; thiếu tham số đi kèm hoặc giá trị lạ thì `null`. */
export function readLabNotice(params: SearchParams): LabNotice | null {
  const kind = first(params[NOTICE_PARAM]);
  if (kind === NOTICE_VALUES.created) {
    const count = Number(first(params[COUNT_PARAM]));
    const measuredOn = readDate(params);
    if (!Number.isInteger(count) || count < 1 || count > LAB_RESULTS_PER_REQUEST_MAX || !measuredOn) return null;
    return { kind: "created", count, measuredOn };
  }
  if (kind === NOTICE_VALUES.updated) {
    const name = readName(params);
    return name ? { kind: "updated", name } : null;
  }
  if (kind === NOTICE_VALUES.deleted) {
    const name = readName(params);
    const measuredOn = readDate(params);
    return name && measuredOn ? { kind: "deleted", name, measuredOn } : null;
  }
  return null;
}

/** Câu của dải vừa lưu, vừa sửa, vừa xoá. */
export function labNoticeMessage(notice: LabNotice): string {
  switch (notice.kind) {
    case "created":
      return `Đã lưu ${notice.count} kết quả của lần khám ${formatLocalDate(notice.measuredOn)}.`;
    case "updated":
      return `Đã lưu thay đổi cho ${notice.name}.`;
    case "deleted":
      return `Đã xoá kết quả ${notice.name} ngày ${formatLocalDate(notice.measuredOn)}.`;
  }
}
