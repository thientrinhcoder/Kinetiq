import type { IntradaySeries, MetricSeries, TrendResponse } from "@kinetiq/contracts";
import {
  activityCirqaWalkFixture,
  activityRunFixture,
  emptyTrend,
  energyDayCalibratingFixture,
  energyDayTestVectorFixture,
  fitnessScreenFullFixture,
  metricScreenLearningFixtures,
  sleepScreenFullFixture,
  sleepScreenNoDataFixture,
  strainScreenFullFixture,
  stressDayFullFixture,
  stressDayLearningFixture,
  stressDayLowWearFixture,
  stressDayNoDataFixture,
  stressScreenFullFixture,
  trendFixtures,
  trendHrv30Fixture,
  trendHrvCycleFixture,
  trendRecoveryLearning90Fixture,
  trendRestingHr7Fixture,
  trendSteps90Fixture,
  trendWeightNoDataFixture,
} from "@kinetiq/contracts/fixtures";
import type { Metadata } from "next";
import { DayCurve } from "@/components/charts/day-curve";
import { HrZoneBars } from "@/components/charts/hr-zone-bars";
import { MiniRing } from "@/components/charts/mini-ring";
import { RangeScope, RangeSwitch } from "@/components/charts/range-switch";
import { RouteUnsupported } from "@/components/charts/route-unsupported";
import { StageBars } from "@/components/charts/stage-bars";
import { TrendChart } from "@/components/charts/trend-chart";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { activityMinuteRanges, minutesFromVnMidnight, parseTrendRange, sleepMinuteRange, TREND_RANGE_PARAM } from "@/lib/metrics";
import { cn } from "@/lib/utils";
import { ShowcaseSection, Specimen } from "../thu-thanh-phan/specimen";

export const metadata: Metadata = {
  title: "Thử biểu đồ",
  robots: { index: false, follow: false },
};

/*
 * Trang mẫu thư viện biểu đồ (docs/design/charts.md §11): mọi thành phần ở mọi trạng thái, dữ liệu lấy từ
 * fixture của contracts. Fixture là ngày 01/12/2026 nên trang coi ngày đó là "hôm nay" (`today`) để có nhãn
 * `Hôm nay` và đường `Bây giờ` đúng như màn thật vào ngày đó. `demoSelected` chọn sẵn để ảnh chụp tĩnh.
 */

const NAV = [
  ["muc-vong-diem-nho", "Vòng điểm nhỏ"],
  ["muc-bo-chon-khoang", "Bộ chọn khoảng"],
  ["muc-xu-huong", "Xu hướng"],
  ["muc-trong-ngay", "Trong ngày"],
  ["muc-giai-doan-ngu", "Giai đoạn ngủ"],
  ["muc-vung-nhip-tim", "Vùng nhịp tim"],
  ["muc-ban-do", "Bản đồ"],
] as const;

// Neo mục có tiền tố `muc-` để không trùng id mặc định của biểu đồ (`giai-doan-ngu-tieu-de`).

/** Ngày của mọi fixture Chỉ số. */
const DATE = trendHrv30Fixture.end;

const SLEEP = sleepMinuteRange(sleepScreenFullFixture.metrics);

function seriesOf(list: ReadonlyArray<MetricSeries>, code: MetricSeries["code"]): MetricSeries | null {
  return list.find((s) => s.code === code) ?? null;
}

const HR_SERIES = seriesOf(strainScreenFullFixture.series, "hr.series");
const BODY_BATTERY: IntradaySeries = seriesOf(stressScreenFullFixture.series, "energy.vendor_series")?.points ?? [];

/** Giờ cố định của ảnh chụp trang mẫu, 14:20: đường `Bây giờ` của mọi đường trong ngày đặt ở đây. */
const DEMO_NOW = 14 * 60 + 20;

/**
 * Test vector Năng lượng là một ngày trọn (cập nhật 23:05, `current` 29 là số cuối ngày): "bây giờ" lấy đúng
 * mốc cập nhật để đường và dòng đọc số cùng một thời điểm.
 */
const ENERGY_FULL_DAY_NOW = minutesFromVnMidnight(energyDayTestVectorFixture.updatedAt, DATE) ?? DEMO_NOW;

/** Xu hướng HRV theo khoảng đang chọn; không có fixture cho khoảng đó thì trả `no_data`, không bịa số. */
function hrvTrendFor(range: TrendResponse["range"]): TrendResponse {
  return trendFixtures.find((t) => t.metric === "hrv.night_avg" && t.range === range && !t.cycle) ?? emptyTrend("hrv.night_avg", range, DATE);
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ChartShowcasePage({ searchParams }: { searchParams: SearchParams }) {
  const range = parseTrendRange((await searchParams)[TREND_RANGE_PARAM]);

  return (
    <div className="flex min-w-0 flex-col gap-10 pb-6">
      <header className="flex min-w-0 flex-col gap-3 pt-2">
        <Badge tone="neutral" size="sm" className="self-start">
          Hệ thống thiết kế · biểu đồ
        </Badge>
        <h1 className="text-title-1 text-text">Thư viện biểu đồ</h1>
        <p className="text-body text-text-muted">
          Vòng điểm nhỏ, bộ chọn khoảng, xu hướng, đường trong ngày, giai đoạn ngủ, vùng nhịp tim và ô bản đồ ở mọi
          trạng thái. Dữ liệu là fixture ngày 01/12/2026, coi như hôm nay lúc 14:20.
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
        id="muc-vong-diem-nho"
        index="01"
        title="Vòng điểm nhỏ"
        description="Cỡ sm 56px cho thẻ tóm tắt; biến thể mức cho Năng lượng và Căng thẳng."
      >
        <Specimen caption="Hồi phục 72, đủ tin cậy, là liên kết">
          <MiniRing kind="recovery" value={72} state={{ kind: "full" }} href="/chi-so" className="w-full" />
        </Specimen>
        <Specimen caption="Giấc ngủ 84, tạm tính 9/14 ngày">
          <MiniRing kind="sleep" value={84} state={{ kind: "provisional", daysCollected: 9 }} order={1} className="w-full" />
        </Specimen>
        <Specimen caption="Strain đang học 5/14 ngày">
          <MiniRing kind="strain" value={null} state={{ kind: "learning", daysCollected: 5 }} order={2} className="w-full" />
        </Specimen>
        <Specimen caption="Hồi phục không tính được, thiếu HRV đêm qua">
          <MiniRing kind="recovery" value={null} state={{ kind: "unscored", reasons: ["missing_hrv"] }} order={3} className="w-full" />
        </Specimen>
        <Specimen caption="Năng lượng cuối ngày, energyDayTestVectorFixture">
          <MiniRing kind="energy" value={energyDayTestVectorFixture.current} calibration={energyDayTestVectorFixture.calibration} className="w-full" />
        </Specimen>
        <Specimen caption="Năng lượng đang hiệu chỉnh, energyDayCalibratingFixture">
          <MiniRing kind="energy" value={energyDayCalibratingFixture.current} calibration={energyDayCalibratingFixture.calibration} className="w-full" />
        </Specimen>
        <Specimen caption="Căng thẳng trung bình, stressDayFullFixture">
          <MiniRing kind="stress" value={stressDayFullFixture.avg} calibration={stressDayFullFixture.calibration} className="w-full" />
        </Specimen>
      </ShowcaseSection>

      <ShowcaseSection
        id="muc-bo-chon-khoang"
        index="02"
        title="Bộ chọn khoảng"
        description="Chọn khoảng ghi ?khoang= lên URL; thẻ HRV bên dưới đọc lại tham số. Khoảng không có fixture hiện trạng thái trống."
      >
        <RangeScope>
          <div className="flex min-w-0 flex-col gap-4">
            <RangeSwitch value={range} />
            <TrendChart metric="hrv.night_avg" trend={hrvTrendFor(range)} name="HRV" today={DATE} id="hrv-theo-khoang" />
          </div>
        </RangeScope>
        <Specimen caption="Vòng tiêu điểm trên đoạn đang chọn (demoState focus)">
          <RangeSwitch value={30} demoState="focus" className="w-full" />
        </Specimen>
      </ShowcaseSection>

      <ShowcaseSection
        id="muc-xu-huong"
        index="03"
        title="Xu hướng"
        description="Đường hoặc cột theo khoảng, dải nền cá nhân, ngày thiếu cắt đường; chạm, kéo hoặc dùng phím mũi tên để chọn ngày."
      >
        <Specimen caption="trendHrv30Fixture: đường 30 ngày, dải nền, 3 ngày thiếu">
          <TrendChart metric="hrv.night_avg" trend={trendHrv30Fixture} name="HRV" today={DATE} />
        </Specimen>
        <Specimen caption="trendRestingHr7Fixture: 7 ngày, ngày 26/11 đang chọn">
          <TrendChart metric="hr.resting" trend={trendRestingHr7Fixture} today={DATE} demoSelected="2026-11-26" />
        </Specimen>
        <Specimen caption="trendSteps90Fixture: cột 90 ngày">
          <TrendChart metric="activity_day.steps" trend={trendSteps90Fixture} today={DATE} />
        </Specimen>
        <Specimen caption="trendRecoveryLearning90Fixture: đang học 5/14 ngày">
          <TrendChart
            metric="recovery.score"
            trend={trendRecoveryLearning90Fixture}
            calibration={metricScreenLearningFixtures.recovery.calibration}
            today={DATE}
          />
        </Specimen>
        <Specimen caption="trendWeightNoDataFixture: trống 7 ngày">
          <TrendChart metric="body.weight" trend={trendWeightNoDataFixture} today={DATE} />
        </Specimen>
        <Specimen caption="fitness.training_readiness: thiết bị không hỗ trợ">
          <TrendChart metric="fitness.training_readiness" trend={null} today={DATE} />
        </Specimen>
        <Specimen caption="trendHrvCycleFixture: lớp giai đoạn chu kỳ">
          <TrendChart metric="hrv.night_avg" trend={trendHrvCycleFixture} name="HRV" today={DATE} id="hrv-chu-ky" />
        </Specimen>
        <Specimen caption="Đang tải">
          <TrendChart metric="sleep.asleep" trend={null} today={DATE} id="ngu-dang-tai" />
        </Specimen>
      </ShowcaseSection>

      <ShowcaseSection
        id="muc-trong-ngay"
        index="04"
        title="Trong ngày"
        description="Trục 24 giờ có dải Ngủ, Vận động, Không đo; đường dừng ở mép khoảng trống, không nối qua."
      >
        <Specimen caption="stressDayFullFixture">
          <DayCurve kind="stress" day={stressDayFullFixture} date={DATE} today={DATE} nowMinute={DEMO_NOW} sleep={SLEEP} />
        </Specimen>
        <Specimen caption="stressDayLowWearFixture: thiếu dữ liệu đeo">
          <DayCurve
            kind="stress"
            day={stressDayLowWearFixture}
            date={DATE}
            today={DATE}
            nowMinute={DEMO_NOW}
            sleep={SLEEP}
            id="cang-thang-thieu-deo"
          />
        </Specimen>
        <Specimen caption="stressDayLearningFixture: đang học">
          <DayCurve
            kind="stress"
            day={stressDayLearningFixture}
            date={DATE}
            today={DATE}
            nowMinute={DEMO_NOW}
            sleep={SLEEP}
            id="cang-thang-dang-hoc"
          />
        </Specimen>
        <Specimen caption="stressDayNoDataFixture: chưa có dữ liệu">
          <DayCurve kind="stress" day={stressDayNoDataFixture} date={DATE} today={DATE} nowMinute={DEMO_NOW} id="cang-thang-trong" />
        </Specimen>
        <Specimen caption="energyDayTestVectorFixture: cả ngày tới 23:05, Body Battery đối chiếu">
          <DayCurve
            kind="energy"
            day={energyDayTestVectorFixture}
            vendorSeries={BODY_BATTERY}
            date={DATE}
            today={DATE}
            nowMinute={ENERGY_FULL_DAY_NOW}
            sleep={SLEEP}
          />
        </Specimen>
        <Specimen caption="energyDayCalibratingFixture: đang hiệu chỉnh">
          <DayCurve
            kind="energy"
            day={energyDayCalibratingFixture}
            date={DATE}
            today={DATE}
            nowMinute={DEMO_NOW}
            sleep={SLEEP}
            id="nang-luong-hieu-chinh"
          />
        </Specimen>
        <Specimen caption="hr.series của strainScreenFullFixture">
          <DayCurve
            kind="series"
            code="hr.series"
            series={HR_SERIES}
            date={DATE}
            today={DATE}
            nowMinute={DEMO_NOW}
            sleep={SLEEP}
            activities={activityMinuteRanges(strainScreenFullFixture.activities, DATE)}
          />
        </Specimen>
        <Specimen caption="Đang tải">
          <DayCurve kind="stress" day={null} date={DATE} today={DATE} id="cang-thang-dang-tai" />
        </Specimen>
      </ShowcaseSection>

      <ShowcaseSection
        id="muc-giai-doan-ngu"
        index="05"
        title="Giai đoạn ngủ"
        description="Bốn cột tổng Sâu, Nông, REM, Thức; chạm một cột để xem thời lượng."
      >
        <Specimen caption="sleepScreenFullFixture">
          <StageBars date={DATE} metrics={sleepScreenFullFixture.metrics} />
        </Specimen>
        <Specimen caption="Cột Sâu đang chọn">
          <StageBars date={DATE} metrics={sleepScreenFullFixture.metrics} id="giai-doan-ngu-chon" demoSelected="deep" />
        </Specimen>
        <Specimen caption="sleepScreenNoDataFixture: chưa có giấc ngủ">
          <StageBars date={DATE} metrics={sleepScreenNoDataFixture.metrics} id="giai-doan-ngu-trong" />
        </Specimen>
        <Specimen caption="Đang tải">
          <StageBars date={DATE} metrics={null} id="giai-doan-ngu-dang-tai" />
        </Specimen>
      </ShowcaseSection>

      <ShowcaseSection
        id="muc-vung-nhip-tim"
        index="06"
        title="Vùng nhịp tim"
        description="Năm hàng, mọi thanh cùng màu, nhãn Vùng n phân biệt vùng; chạm một hàng để xem khoảng nhịp."
      >
        <Specimen caption="strainScreenFullFixture.hrZones, Vùng 2 đang chọn">
          <HrZoneBars zones={strainScreenFullFixture.hrZones} floors={fitnessScreenFullFixture.hrZoneFloors} demoSelected={2} />
        </Specimen>
        <Specimen caption="activityRunFixture.powerZones">
          <HrZoneBars kind="power" zones={activityRunFixture.powerZones} />
        </Specimen>
        <Specimen caption="activityCirqaWalkFixture: công suất không có dữ liệu">
          <HrZoneBars kind="power" zones={activityCirqaWalkFixture.powerZones} id="vung-cong-suat-trong" />
        </Specimen>
        <Specimen caption="Công suất, thiết bị không hỗ trợ">
          <HrZoneBars kind="power" zones={null} unsupported id="vung-cong-suat-khong-ho-tro" />
        </Specimen>
        <Specimen caption="Đang tải">
          <HrZoneBars zones={null} loading id="vung-nhip-tim-dang-tai" />
        </Specimen>
      </ShowcaseSection>

      <ShowcaseSection id="muc-ban-do" index="07" title="Bản đồ" description="Gói Garmin Personal không trả toạ độ GPS.">
        <Specimen caption="Ô Chưa hỗ trợ bản đồ">
          <RouteUnsupported className="w-full" />
        </Specimen>
      </ShowcaseSection>
    </div>
  );
}
