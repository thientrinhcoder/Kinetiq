import { todayLearningFixture, todayReadyFixture } from "@kinetiq/contracts/fixtures";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MetricGrid } from "./metric-grid";

const render = (today: typeof todayReadyFixture) =>
  renderToStaticMarkup(createElement(MetricGrid, { metrics: today.metrics, calibration: today.calibration }));

describe("MetricGrid: bảy ô", () => {
  it("hiện đủ bảy ô theo thứ tự, mỗi ô là liên kết tới /chi-so", () => {
    const html = render(todayReadyFixture);
    const labels = ["HRV đêm", "Nhịp tim nghỉ", "Thời lượng ngủ", "Số bước", "Căng thẳng", "Calo", "Nhịp tim trong ngày"];
    const at = labels.map((label) => html.indexOf(`>${label}<`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html.match(/href="\/chi-so"/g)).toHaveLength(7);
  });

  it("lưới hai cột, chỉ ô cuối trải hai cột để không để ô trống", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain("grid-cols-2");
    expect(html.match(/col-span-2/g)).toHaveLength(1);
    expect(html.indexOf("col-span-2")).toBeGreaterThan(html.indexOf(">Calo<"));
  });

  it("ba ô mới có số của fixture: stress 28 Cân bằng, calo 2.410 kèm Vận động 640 kcal, nhịp tim 48–156", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain(">28<");
    expect(html).toContain("Cân bằng");
    expect(html).toContain(">2.410<");
    expect(html).toContain("Vận động 640 kcal");
    expect(html).toContain(">48–156<");
  });

  it("đang học nền: bốn ô cũ có thanh tiến độ, ba ô mới vẫn hiện số đo thẳng của Garmin", () => {
    const html = render({
      ...todayLearningFixture,
      calibration: { stage: "learning", daysCollected: 5, daysRequired: 14 },
    });
    expect(html.match(/data-state="learning"/g)).toHaveLength(4);
    expect(html.match(/data-state="full"/g)).toHaveLength(3);
  });
});


describe("MetricGrid", () => {
  it.todo("hiện bốn ô theo thứ tự METRIC_TILE_KEYS, mỗi ô là liên kết tới /chi-so");
  it.todo("bốn ô không bao giờ có chip hiệu chỉnh, kể cả khi đang học (calibrationNote=false)");
  it.todo("stage learning → ô có thanh tiến độ 5/14 thay dòng so với nền; provisional và full → state full");
  it.todo("value null → '—' kèm chữ ẩn 'Chưa có dữ liệu'");
});
