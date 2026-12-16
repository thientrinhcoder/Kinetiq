import type { ZoneTime } from "@kinetiq/contracts";
import { CircleSlash, HeartPulse } from "lucide-react";
import { LoadingState } from "@/components/states";
import { formatDuration, formatNumber } from "@/lib/format";
import { describeZones, HR_ZONE_NAMES, type ZoneKind } from "./chart-a11y";
import {
  ChartErrorBlock,
  ChartFigure,
  ChartSkeletonBlock,
  ChartStateBlock,
  ChartTitle,
  chartIds,
  type ChartHeadingLevel,
} from "./chart-frame";
import { percentOf, ZONE_ROW_HEIGHT } from "./chart-geometry";
import { ZoneRows, type ZoneRowView } from "./zone-rows";

/*
 * Thanh vùng nhịp tim và vùng công suất (docs/design/charts.md §7): năm hàng `ZoneTime`, mọi thanh màu
 * `strain`, nhãn `Vùng n` phân biệt vùng. Thành phần server dựng trạng thái và chữ của từng hàng; `ZoneRows`
 * (client) xử lý chạm chọn hàng (`Vùng 2 · 32p`).
 */

/** Thân dưới tiêu đề: dòng đọc số 48 + 12 + năm hàng 44. */
const BODY_HEIGHT = 48 + 12 + 5 * ZONE_ROW_HEIGHT;

const TITLES: Record<ZoneKind, string> = { hr: "Vùng nhịp tim", power: "Vùng công suất" };

export interface HrZoneBarsProps {
  kind?: ZoneKind;
  /** Năm vùng theo thứ tự 1–5; `null` khi buổi tập hay ngày không có dữ liệu vùng. */
  zones: ReadonlyArray<ZoneTime> | null;
  /** Mốc dưới của năm vùng nhịp tim (`hrZoneFloors`), cho dòng phụ `129–146 nhịp/phút`. */
  floors?: ReadonlyArray<number> | null;
  /** Thiết bị không đo được (vùng công suất khi `workout.power_avg` là `unsupported`). */
  unsupported?: boolean;
  loading?: boolean;
  error?: boolean;
  title?: string;
  id?: string;
  headingLevel?: ChartHeadingLevel;
  /** Chọn sẵn một vùng (1–5) cho ảnh chụp trang mẫu; màn thật không truyền. */
  demoSelected?: number;
  /**
   * Nằm lồng trong một thẻ khác (tổng kết tối, tổng kết tuần): bỏ nền và lề của thẻ biểu đồ, tiêu đề theo kiểu
   * tiêu đề mục `text-footnote` của thẻ chứa.
   */
  embedded?: boolean;
}

const EMBEDDED_FIGURE = "bg-transparent p-0";
const EMBEDDED_TITLE = "text-footnote font-semibold text-text-muted";

/** Khoảng nhịp của vùng `zone` (1–5) từ năm mốc dưới: vùng n là mốc n tới mốc n+1 − 1; vùng 5 từ mốc 5. */
export function zoneBpmRange(floors: ReadonlyArray<number> | null | undefined, zone: number): string | null {
  if (!floors || floors.length !== 5 || floors.some((f) => !Number.isFinite(f))) return null;
  const low = floors[zone - 1];
  if (low === undefined) return null;
  const next = floors[zone];
  return next === undefined ? `Từ ${formatNumber(low)} nhịp/phút` : `${formatNumber(low)}–${formatNumber(next - 1)} nhịp/phút`;
}

export function HrZoneBars({
  kind = "hr",
  zones,
  floors,
  unsupported,
  loading,
  error,
  title,
  id,
  headingLevel = 3,
  demoSelected,
  embedded = false,
}: HrZoneBarsProps) {
  const figureClass = embedded ? EMBEDDED_FIGURE : undefined;
  const heading = title ?? TITLES[kind];
  const idBase = id ?? (kind === "hr" ? "vung-nhip-tim" : "vung-cong-suat");
  const ids = chartIds(idBase);
  const header = (
    <ChartTitle id={ids.title} level={headingLevel} className={embedded ? EMBEDDED_TITLE : undefined}>
      {heading}
    </ChartTitle>
  );

  if (unsupported) {
    return (
      <ChartFigure className={figureClass} chart="hr-zones" state="unsupported" idBase={idBase} summary={`${heading}: thiết bị không hỗ trợ.`}>
        {header}
        <ChartStateBlock
          height={BODY_HEIGHT}
          icon={<CircleSlash strokeWidth={1.75} />}
          title="Thiết bị không hỗ trợ"
          description="Gói Garmin Personal không trả chỉ số này."
        />
      </ChartFigure>
    );
  }

  if (error) {
    return (
      <ChartFigure className={figureClass} chart="hr-zones" state="error" idBase={idBase} summary={`${heading}: không tải được dữ liệu.`}>
        {header}
        <ChartErrorBlock height={BODY_HEIGHT} />
      </ChartFigure>
    );
  }

  if (loading) {
    const loadingTitle = `Đang tải ${heading.toLowerCase()}…`;
    return (
      <ChartFigure className={figureClass} chart="hr-zones" state="loading" idBase={idBase} summary={loadingTitle}>
        {header}
        <LoadingState title={loadingTitle} className="flex flex-col" style={{ height: BODY_HEIGHT }}>
          <span className="mb-3 flex h-12 flex-col justify-center gap-2">
            <ChartSkeletonBlock className="h-6 w-44" />
            <ChartSkeletonBlock className="h-3 w-36" />
          </span>
          {[1, 2, 3, 4, 5].map((zone) => (
            <span key={zone} className="flex items-center gap-3" style={{ height: ZONE_ROW_HEIGHT }}>
              <ChartSkeletonBlock className="h-3 w-13 shrink-0" />
              <ChartSkeletonBlock className="h-2 min-w-0 flex-1 rounded-full" />
              <ChartSkeletonBlock className="h-3 w-11 shrink-0" />
            </span>
          ))}
        </LoadingState>
      </ChartFigure>
    );
  }

  if (zones === null || zones.length === 0) {
    const noun = kind === "hr" ? "vùng nhịp tim" : "vùng công suất";
    return (
      <ChartFigure className={figureClass} chart="hr-zones" state="empty" idBase={idBase} summary={`${heading}: không có dữ liệu.`}>
        {header}
        <ChartStateBlock height={BODY_HEIGHT} icon={<HeartPulse strokeWidth={1.75} />} title={`Không có dữ liệu ${noun}`} />
      </ChartFigure>
    );
  }

  const total = zones.reduce((sum, z) => sum + z.minutes, 0);
  const rows: ZoneRowView[] = zones.map((z) => {
    const name = HR_ZONE_NAMES[z.zone - 1] ?? "";
    const pct = percentOf(z.minutes, total);
    const detail =
      kind === "hr"
        ? [zoneBpmRange(floors, z.zone), name].filter(Boolean).join(" · ")
        : pct === null
          ? ""
          : `${formatNumber(pct)}% thời gian trong năm vùng`;
    return { zone: z.zone, minutes: z.minutes, detail };
  });

  return (
    <ChartFigure className={figureClass} chart="hr-zones" state="full" idBase={idBase} summary={describeZones(kind, zones)}>
      <figcaption className="flex min-w-0 flex-col gap-3">{header}</figcaption>
      <ZoneRows kind={kind} rows={rows} defaultTitle={`Tổng ${formatDuration(total)} trong năm vùng`} demoSelected={demoSelected} />
    </ChartFigure>
  );
}
