import { scoreDayLearningFixture, scoreDayLowConfidenceFixture } from "@kinetiq/contracts/fixtures";
import type { ScoreDay } from "@kinetiq/contracts";
import type { Metadata } from "next";
import { MetricTile, type MetricTileProps } from "@/components/score/metric-tile";
import { ScoreRing, type ScoreRingProps } from "@/components/score/score-ring";
import { scoreStateFromDetail, type ScoreKind } from "@/components/score/score-state";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { formatDelta, formatDuration, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ShowcaseSection, Specimen, SpecimenGrid } from "../thu-thanh-phan/specimen";
import { BandsSection } from "./bands-section";

export const metadata: Metadata = {
  title: "Thử điểm",
  robots: { index: false, follow: false },
};

const NAV = [
  ["vong-diem", "Vòng điểm"],
  ["hang-ba-vong", "Hàng ba vòng"],
  ["o-chi-so", "Ô chỉ số"],
  ["dai-diem", "Dải điểm"],
] as const;

const KINDS: ScoreKind[] = ["recovery", "sleep", "strain"];

// Mỗi mẫu có id neo `mau-*` để kịch bản kiểm thử cuộn tới và chụp riêng.
const RING_SPECIMENS: (ScoreRingProps & { id: string; caption: string })[] = [
  { id: "mau-vong-du", caption: "Đủ tin cậy, nền 14 ngày", kind: "recovery", value: 75.7, state: { kind: "full" } },
  { id: "mau-vong-hoc", caption: "Đang học, 5/14 ngày", kind: "recovery", value: null, state: { kind: "learning", daysCollected: 5 } },
  { id: "mau-vong-hoc-0", caption: "Đang học, ngày đầu 0/14", kind: "recovery", value: null, state: { kind: "learning", daysCollected: 0 } },
  { id: "mau-vong-hoc-13", caption: "Đang học, ngày cuối 13/14", kind: "recovery", value: null, state: { kind: "learning", daysCollected: 13 } },
  { id: "mau-vong-tam-tinh", caption: "Tạm tính, nền 9/14 ngày", kind: "recovery", value: 58.2, state: { kind: "provisional", daysCollected: 9 } },
  {
    id: "mau-vong-thieu-hrv",
    caption: "Không tính được, thiếu HRV đêm qua",
    kind: "recovery",
    value: null,
    state: { kind: "unscored", reasons: ["missing_hrv"] },
  },
  {
    id: "mau-vong-thieu-deo",
    caption: "Độ tin cậy thấp, thiếu dữ liệu đeo",
    kind: "sleep",
    value: 71.6,
    state: { kind: "full", lowConfidence: ["low_wear_coverage"] },
  },
  {
    id: "mau-vong-hai-ly-do",
    caption: "Tạm tính kèm hai lý do",
    kind: "strain",
    value: 9.79,
    state: { kind: "provisional", daysCollected: 9, lowConfidence: ["low_wear_coverage", "activities_only"] },
  },
  { id: "mau-vong-trong", caption: "Chưa có điểm", kind: "sleep", value: null, state: { kind: "full" } },
];

const TILE_SPECIMENS: (MetricTileProps & { id: string })[] = [
  {
    id: "mau-o-du",
    href: "/chi-so",
    label: "HRV đêm",
    value: formatNumber(61),
    unit: "ms",
    delta: `${formatDelta(3, "ms")} so với nền`,
    state: { kind: "full" },
  },
  { id: "mau-o-hoc", label: "HRV đêm", value: formatNumber(61), unit: "ms", state: { kind: "learning", daysCollected: 5 } },
  { id: "mau-o-hoc-diem", label: "Hồi phục", value: null, state: { kind: "learning", daysCollected: 5 } },
  {
    id: "mau-o-tam-tinh",
    label: "Nhịp tim nghỉ",
    value: formatNumber(53),
    unit: "nhịp/phút",
    delta: `${formatDelta(-1, "nhịp/phút")} so với nền`,
    state: { kind: "provisional", daysCollected: 9 },
  },
  { id: "mau-o-thieu-hrv", label: "HRV đêm", value: null, unit: "ms", state: { kind: "unscored", reasons: ["missing_hrv"] } },
  {
    id: "mau-o-thieu-deo",
    label: "Thời lượng ngủ",
    value: formatDuration(432),
    delta: `${formatDelta(-18, "phút")} so với nền`,
    state: { kind: "full", lowConfidence: ["low_wear_coverage"] },
  },
  {
    id: "mau-o-hai-ly-do",
    label: "Strain",
    value: formatNumber(9.79, { fractionDigits: 1 }),
    state: { kind: "provisional", daysCollected: 9, lowConfidence: ["low_wear_coverage", "activities_only"] },
  },
  { id: "mau-o-trong", label: "Số bước", value: null, unit: "bước", state: { kind: "full" } },
];

function RingRow({ id, day, caption }: { id: string; day: ScoreDay; caption: string }) {
  return (
    <figure id={id} className="flex min-w-0 scroll-mt-(--header-total) flex-col gap-3">
      <div className="grid min-w-0 grid-cols-3 gap-3">
        {KINDS.map((kind, order) => (
          <ScoreRing
            key={kind}
            kind={kind}
            size="md"
            order={order}
            value={day[kind].value}
            state={scoreStateFromDetail(day[kind], day.calibration)}
          />
        ))}
      </div>
      <figcaption className="text-caption text-text-subtle">{caption}</figcaption>
    </figure>
  );
}

// Trang trưng bày nội bộ cho trạng thái hiệu chỉnh của điểm; không nằm trong thanh điều hướng đáy.
// Mô tả: docs/design/score-states.md.
export default function ScoreShowcasePage() {
  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · điểm
        </Badge>
        <h1 className="text-title-1 text-text">Trạng thái điểm</h1>
        <p className="text-body text-text-muted">
          Vòng điểm và ô chỉ số khi Kinetiq đang học cơ thể bạn, khi điểm còn tạm tính, khi độ tin cậy thấp và
          khi hôm nay không tính được điểm.
          Thành phần chỉ trình bày, dữ liệu là mẫu cố định.
        </p>
        <nav aria-label="Mục trong trang" className="-mx-1 flex min-w-0 flex-wrap gap-1">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "px-3 text-text-muted")}>
              {label}
            </a>
          ))}
        </nav>
      </header>

      <ShowcaseSection
        id="vong-diem"
        index="01"
        title="Vòng điểm"
        description="Cỡ lớn 160px cho màn giải thích điểm. Tải lại trang để xem cung chạy; bật Giảm chuyển động thì cung hiện ngay giá trị cuối."
      >
        <SpecimenGrid className="gap-y-8">
          {RING_SPECIMENS.map(({ id, caption, ...ring }) => (
            <div key={id} id={id} className="min-w-0 scroll-mt-(--header-total)">
              <Specimen caption={caption}>
                <ScoreRing className="w-full" {...ring} />
              </Specimen>
            </div>
          ))}
        </SpecimenGrid>
      </ShowcaseSection>

      <ShowcaseSection
        id="hang-ba-vong"
        index="02"
        title="Hàng ba vòng điểm"
        description="Cỡ 104px, ba vòng điểm lệch nhau 120ms; màn Hôm nay dùng cỡ 80px và thêm vòng Năng lượng. Dựng từ dữ liệu mẫu của hợp đồng điểm."
      >
        <RingRow id="mau-hang-hoc" day={scoreDayLearningFixture} caption="Đang học 5/14 ngày: chưa có Hồi phục, Giấc ngủ và Strain vẫn tính" />
        <RingRow id="mau-hang-tam-tinh" day={scoreDayLowConfidenceFixture} caption="Nền 9/14 ngày: tạm tính, Strain thiếu dữ liệu đeo nên chỉ tính buổi tập" />
      </ShowcaseSection>

      <ShowcaseSection
        id="o-chi-so"
        index="03"
        title="Ô chỉ số"
        description="Lưới hai cột. Ô đầu tiên là liên kết để thử nhấn và vòng focus; các ô còn lại là khối tĩnh."
      >
        <div className="grid min-w-0 grid-cols-2 gap-3">
          {TILE_SPECIMENS.map(({ id, ...tile }) => (
            <div key={id} id={id} className="grid min-w-0 scroll-mt-(--header-total)">
              <MetricTile {...tile} />
            </div>
          ))}
        </div>
      </ShowcaseSection>

      <BandsSection index="04" />
    </div>
  );
}
