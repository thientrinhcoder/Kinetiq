import { todayLearningFixture, todayProvisionalFixture, todayReadyFixture } from "@kinetiq/contracts/fixtures";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MetricGrid } from "./metric-grid";

const render = (today: typeof todayReadyFixture) =>
  renderToStaticMarkup(createElement(MetricGrid, { metrics: today.metrics, calibration: today.calibration }));

describe("MetricGrid: chín ô", () => {
  it("hiện đủ chín ô theo thứ tự, mỗi ô là liên kết tới /chi-so", () => {
    const html = render(todayReadyFixture);
    const labels = [
      "HRV đêm",
      "Nhịp tim nghỉ",
      "Thời lượng ngủ",
      "Số bước",
      "Căng thẳng",
      "Calo",
      "Nhịp tim trong ngày",
      "VO2 max",
      "Tuổi thể lực",
    ];
    const at = labels.map((label) => html.indexOf(`>${label}<`));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(html.match(/href="\/chi-so"/g)).toHaveLength(9);
  });

  it("lưới hai cột, chỉ ô Nhịp tim trong ngày trải hai cột; hai ô thể lực ở cùng một hàng cuối", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain("grid-cols-2");
    expect(html.match(/col-span-2/g)).toHaveLength(1);
    expect(html.indexOf("col-span-2")).toBeGreaterThan(html.indexOf(">Calo<"));
    expect(html.indexOf("col-span-2")).toBeLessThan(html.indexOf(">VO2 max<"));
  });

  it("ba ô đo trong ngày có số của fixture: Căng thẳng 28 (dải Thấp), calo 2.410 kèm Vận động 640 kcal, nhịp tim 48–156", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain(">28<");
    expect(html).toContain(">Thấp<");
    expect(html).toContain(">2.410<");
    expect(html).toContain("Vận động 640 kcal");
    expect(html).toContain(">48–156<");
  });

  it("VO2 max 52,4 ml/kg/ph kèm ngày đo khi không phải ngày xem; Tuổi thể lực 34 kèm Tuổi thật 39 và ngày tính", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain(">52,4<");
    expect(html).toContain(">ml/kg/ph<");
    expect(html).toContain("Cập nhật 28/11");
    expect(html).toContain(">34<");
    expect(html).toContain(">tuổi<");
    expect(html).toContain("Tuổi thật 39 · cập nhật 29/11");
  });

  it("VO2 max đo đúng ngày xem: không có dòng ngày; chưa có số thì hiện chỗ trống, không phải 0", () => {
    const sameDay = render(todayProvisionalFixture);
    expect(sameDay).toContain(">51,9<");
    expect(sameDay).not.toContain("Cập nhật ");
    const none = render(todayLearningFixture);
    expect(none).not.toContain(">0<");
    expect(none.match(/Chưa có dữ liệu/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("đang học nền: bốn ô cũ có thanh tiến độ, năm ô còn lại vẫn hiện số đo thẳng của Garmin", () => {
    const html = render({
      ...todayLearningFixture,
      calibration: { stage: "learning", daysCollected: 5, daysRequired: 14 },
    });
    expect(html.match(/data-state="learning"/g)).toHaveLength(4);
    expect(html.match(/data-state="full"/g)).toHaveLength(5);
  });
});


describe("MetricGrid", () => {
  it.todo("hiện bốn ô theo thứ tự METRIC_TILE_KEYS, mỗi ô là liên kết tới /chi-so");
  it.todo("bốn ô không bao giờ có chip hiệu chỉnh, kể cả khi đang học (calibrationNote=false)");
  it.todo("stage learning → ô có thanh tiến độ 5/14 thay dòng so với nền; provisional và full → state full");
  it.todo("value null → '—' kèm chữ ẩn 'Chưa có dữ liệu'");
});
