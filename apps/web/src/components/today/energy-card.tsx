import { energyBandOf, type TodayEnergy } from "@kinetiq/contracts";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { energyCalibrationProgress } from "@/components/charts/chart-a11y";
import { MiniRing } from "@/components/charts/mini-ring";
import { updatedAtText } from "@/components/metrics/stress/stress-format";
import { cardVariants } from "@/components/ui/card";
import { EMPTY_VALUE, formatNumber, getVnDateParts } from "@/lib/format";
import { energyBandLabel } from "@/lib/metrics/labels";
import { screenHref } from "@/lib/metrics/screen-params";

/*
 * Thẻ `Năng lượng (Kinetiq)` trên màn Hôm nay (docs/design/today-screen.md mục 10): vòng, ba số, Body Battery của Garmin
 * để đối chiếu và mốc cập nhật. Cả thẻ là một liên kết tới phần Năng lượng của màn Stress và năng lượng,
 * giữ `?ngay=` của ngày đang xem.
 */

const ENERGY_SECTION_PATH = "/chi-so/stress";
const ENERGY_SECTION_HASH = "#nang-luong";

/** Liên kết sang mục Năng lượng của màn Stress, mang theo `?ngay=` của ngày đang xem (hôm nay thì không ghi). */
export function energyCardHref(date: string, today: string): string {
  return `${screenHref(ENERGY_SECTION_PATH, { date, today })}${ENERGY_SECTION_HASH}`;
}
const HEADING_ID = "nang-luong-tieu-de";
/** Tiêu đề phân biệt với vòng Năng lượng (Body Battery của Garmin) ở hàng vòng phía trên. */
const CARD_TITLE = "Năng lượng (Kinetiq)";
const EMPTY_TITLE = "Chưa có Năng lượng";
const NEED_HEART_RATE = "Kinetiq cần nhịp tim từ đồng hồ để tính Năng lượng.";
const EMPTY_HINT = `${NEED_HEART_RATE} Đeo đồng hồ và đồng bộ Garmin.`;

export interface EnergyCardProps {
  /** `GET /api/today` → `kinetiqEnergy`; vắng (API cũ) hoặc `null` (chưa có nhịp tim) hiện trạng thái `Chưa có Năng lượng`. */
  energy: TodayEnergy | null | undefined;
  /** Ngày đang xem `YYYY-MM-DD`. */
  date: string;
  /** Ngày hôm nay `YYYY-MM-DD` giờ Việt Nam. */
  today: string;
}

/** `Cập nhật lúc 16:12` hôm nay; ngày đã qua là số cuối ngày: `Số cuối ngày 09/12`. */
export function energyStampText(updatedAt: string, date: string, today: string): string | null {
  if (date !== today) return `Số cuối ngày ${date.slice(8, 10)}/${date.slice(5, 7)}`;
  return updatedAtText(updatedAt, date);
}

/** Giờ đọc thành lời: `16:12` → `16 giờ 12`, `07:00` → `7 giờ`. */
function spokenClock(iso: string): string | null {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return null;
  const { hour, minute } = getVnDateParts(at);
  return minute === 0 ? `${hour} giờ` : `${hour} giờ ${minute}`;
}

/** Câu đọc của liên kết (today-screen.md mục 10.4); bắt đầu bằng tiêu đề nhìn thấy `Năng lượng (Kinetiq)`. */
export function describeEnergyCard(energy: TodayEnergy | null | undefined, date: string, today: string): string {
  if (!energy) return `${CARD_TITLE}: chưa có dữ liệu. ${NEED_HEART_RATE} Xem chi tiết Năng lượng.`;
  const level = formatNumber(energy.current);
  const sentences = [`${CARD_TITLE} ${level} trên 100, mức ${energyBandLabel(energyBandOf(energy.current))}.`];
  if (energy.calibration.stage === "calibrating") {
    const { day, required } = energyCalibrationProgress(energy.calibration);
    sentences.push(`Đang hiệu chỉnh, ngày ${day} trên ${required}.`);
  }
  const wake = energy.atWake === null ? "Lúc dậy chưa có dữ liệu" : `Lúc dậy ${formatNumber(energy.atWake)}`;
  sentences.push(`${wake}, nạp ${formatNumber(energy.charged)}, tiêu ${formatNumber(energy.drained)}.`);
  sentences.push(
    energy.vendorBodyBattery === null
      ? "Body Battery của Garmin: không có dữ liệu."
      : `Body Battery của Garmin ${energy.vendorBodyBattery}, để đối chiếu.`,
  );
  if (date !== today) {
    sentences.push(`Số cuối ngày ${date.slice(8, 10)}/${date.slice(5, 7)}.`);
  } else {
    const clock = spokenClock(energy.updatedAt);
    if (clock) sentences.push(`Cập nhật lúc ${clock}.`);
  }
  sentences.push("Xem chi tiết Năng lượng.");
  return sentences.join(" ");
}

function Figure({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-caption text-text-muted">{label}</dt>
      <dd className="font-numeric text-headline text-text tabular-nums">
        {value === null ? (
          <>
            <span aria-hidden="true" className="text-text-subtle">
              {EMPTY_VALUE}
            </span>
            <span className="sr-only">chưa có dữ liệu</span>
          </>
        ) : (
          formatNumber(value)
        )}
      </dd>
    </div>
  );
}

export function EnergyCard({ energy, date, today }: EnergyCardProps) {
  const stamp = energy ? energyStampText(energy.updatedAt, date, today) : null;
  return (
    <section data-slot="energy-card" aria-labelledby={HEADING_ID} className="min-w-0">
      <h2 id={HEADING_ID} className="sr-only">
        {CARD_TITLE}
      </h2>
      <Link
        href={energyCardHref(date, today)}
        aria-label={describeEnergyCard(energy, date, today)}
        data-state={energy ? (energy.calibration.stage === "calibrating" ? "learning" : "full") : "empty"}
        className={cardVariants({ interactive: true })}
      >
        <div aria-hidden="true" className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <MiniRing kind="energy" name={CARD_TITLE} value={energy?.current ?? null} calibration={energy?.calibration} order={3} flat className="flex-1" />
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-subtle" />
          </div>
          {energy ? (
            <>
              <dl className="grid min-w-0 grid-cols-3 gap-3">
                <Figure label="Lúc dậy" value={energy.atWake} />
                <Figure label="Nạp" value={energy.charged} />
                <Figure label="Tiêu" value={energy.drained} />
              </dl>
              <p className="flex min-w-0 flex-wrap gap-x-1 text-caption text-text-subtle">
                <span>{`Body Battery (Garmin) ${energy.vendorBodyBattery === null ? EMPTY_VALUE : energy.vendorBodyBattery}`}</span>
                {stamp ? <span>{`· ${stamp}`}</span> : null}
              </p>
            </>
          ) : (
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-footnote text-text">{EMPTY_TITLE}</p>
              <p className="text-caption text-text-subtle">{EMPTY_HINT}</p>
            </div>
          )}
        </div>
      </Link>
    </section>
  );
}
