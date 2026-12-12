import type { EnergyDay, MetricCode, MetricValue } from "@kinetiq/contracts";
import { Card } from "@/components/ui/card";
import { EMPTY_VALUE, formatDate, formatNumber } from "@/lib/format";
import { numberOf } from "@/lib/metrics/metric-display";
import { ENERGY_VENDOR_NOTE } from "./stress-format";

const TITLE_ID = "doi-chieu-body-battery";

interface Row {
  label: string;
  self: number | null;
  vendorCode: MetricCode;
}

function Cell({ value }: { value: number | null }) {
  return (
    <td className="px-0 py-0 text-right font-numeric text-footnote tabular-nums">
      {value === null ? (
        <>
          <span aria-hidden="true" className="text-text-subtle">
            {EMPTY_VALUE}
          </span>
          <span className="sr-only">không có dữ liệu</span>
        </>
      ) : (
        <span className="text-text">{formatNumber(value)}</span>
      )}
    </td>
  );
}

export interface EnergyVendorCardProps {
  day: EnergyDay | null;
  metrics: ReadonlyArray<MetricValue>;
  date: string;
  today: string;
}

/** Khối 4: Năng lượng của Kinetiq cạnh Body Battery của Garmin; ô thiếu là `—`, không bao giờ `0`. */
export function EnergyVendorCard({ day, metrics, date, today }: EnergyVendorCardProps) {
  const isToday = date === today;
  const rows: Row[] = [
    {
      label: isToday ? "Hiện tại" : "Cuối ngày",
      // Ngày đã qua: số lúc đi ngủ (`atBed`), số cuối ngày; chưa có thì lấy mẫu gần nhất.
      self: day === null ? null : isToday ? day.current : (day.atBed ?? day.current),
      vendorCode: "energy.vendor_latest",
    },
    { label: "Thấp nhất", self: day?.min ?? null, vendorCode: "energy.vendor_min" },
    { label: "Nạp", self: day?.charged ?? null, vendorCode: "energy.vendor_charged" },
    { label: "Tiêu", self: day?.drained ?? null, vendorCode: "energy.vendor_drained" },
  ];
  return (
    <Card data-slot="energy-vendor" role="group" aria-labelledby={TITLE_ID}>
      <h3 id={TITLE_ID} className="text-headline text-text">
        Đối chiếu với Body Battery (Garmin)
      </h3>
      <table className="w-full table-fixed border-separate border-spacing-0">
        <caption className="sr-only">{`Năng lượng của Kinetiq và Body Battery của Garmin trong ngày ${formatDate(new Date(`${date}T12:00:00+07:00`))}`}</caption>
        <colgroup>
          <col className="w-27.5" />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr className="h-8 align-top">
            <th scope="col">
              <span className="sr-only">Chỉ số</span>
            </th>
            <th scope="col" className="text-right text-caption font-normal text-text-muted">
              Năng lượng
            </th>
            <th scope="col" className="text-right text-caption font-normal text-text-muted">
              Body Battery (Garmin)
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="h-8">
              <th scope="row" className="text-left text-footnote font-normal text-text-muted">
                {row.label}
              </th>
              <Cell value={row.self} />
              <Cell value={numberOf(metrics, row.vendorCode)} />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-caption text-text-subtle">{ENERGY_VENDOR_NOTE}</p>
    </Card>
  );
}
