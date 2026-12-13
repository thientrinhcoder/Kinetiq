import { todayLearningFixture, todayProvisionalFixture, todayReadyFixture } from "@kinetiq/contracts/fixtures";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScoreRow } from "./score-row";

const render = (today: Parameters<typeof ScoreRow>[0]["today"]) =>
  renderToStaticMarkup(createElement(ScoreRow, { date: today.date, today }));

describe("hàng bốn vòng", () => {
  it("một hàng bốn cột: Giấc ngủ, Hồi phục, Năng lượng, Strain", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain("grid-cols-4");
    const order = ["sleep", "recovery", "energy", "strain"].map((kind) => html.indexOf(`data-score="${kind}"`));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("chỉ Hồi phục và Strain là liên kết; Giấc ngủ (Garmin) và Năng lượng không phải liên kết", () => {
    const html = render(todayReadyFixture);
    expect(html.match(/<a /g)).toHaveLength(2);
    expect(html).toContain("/diem/2026-12-01/hoi-phuc");
    expect(html).toContain("/diem/2026-12-01/strain");
    expect(html).not.toContain("/diem/2026-12-01/giac-ngu");
    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*data-score="(?:energy|sleep)"/s);
  });

  it("vòng Giấc ngủ hiện Sleep Score Garmin của fixture (Tốt), không phải điểm Kinetiq", () => {
    const html = render({
      ...todayReadyFixture,
      scores: { ...todayReadyFixture.scores, sleep: { value: 71, flags: [] } },
      sleepScore: { value: 92, band: "excellent", source: "garmin" },
    });
    expect(html).toContain("Giấc ngủ 92 phần trăm, mức Rất tốt, Garmin");
    expect(html).not.toContain("Giấc ngủ 71");
  });

  it("không còn chip hay dòng trạng thái phụ ở cả bốn vòng, kể cả khi API trả cờ chất lượng và nền tạm tính", () => {
    const html = render({
      ...todayProvisionalFixture,
      scores: {
        recovery: { value: 58, zone: "yellow", flags: ["low_wear_coverage"] },
        sleep: { value: 70, flags: ["low_wear_coverage"] },
        strain: { value: 9.5, flags: ["activities_only"] },
      },
    });
    expect(html).not.toMatch(/Độ tin cậy thấp|Tạm tính|Đang học|Thiếu dữ liệu đeo|Chỉ tính buổi tập|data-calibration/);
  });

  it("đang học nền: Hồi phục hiện — không kèm 'Đang học x/14' hay lý do", () => {
    const html = render(todayLearningFixture);
    expect(html).not.toMatch(/Đang học|Thiếu HRV|Chưa có giấc ngủ chính|data-calibration/);
    expect(html).toContain("Hồi phục: chưa có điểm");
    expect(html).toContain(">—<");
  });

  it("ngày thiếu HRV: Hồi phục hiện — không nêu lý do", () => {
    const html = render({
      ...todayReadyFixture,
      scores: { ...todayReadyFixture.scores, recovery: { value: null, zone: null, flags: ["missing_hrv"] } },
    });
    expect(html).not.toContain("Thiếu HRV");
    expect(html).toContain("Hồi phục: chưa có điểm");
  });

  it("hiện Năng lượng 68, mức Ổn; giờ lấy số chỉ nằm trong lời đọc", () => {
    const html = render(todayReadyFixture);
    expect(html).toContain("Ổn");
    expect(html).toContain("Năng lượng 68 phần trăm, mức Ổn, Garmin lúc 14:02");
  });

  it("mỗi khung chỉ còn vòng, tên vòng và nhãn dải: không có dòng phụ text-caption text-text-muted nào", () => {
    for (const today of [todayReadyFixture, todayProvisionalFixture, { ...todayReadyFixture, energy: { ...todayReadyFixture.energy, final: true } }]) {
      const html = render(today);
      expect(html).not.toContain("text-caption text-text-muted");
      expect(html).not.toMatch(/>Garmin</);
      expect(html).not.toContain("Cuối ngày");
      expect(html).not.toContain("Garmin ·");
    }
  });

  it("ngày đã đóng: lời đọc của Năng lượng nói mức cuối ngày", () => {
    const html = render({ ...todayReadyFixture, energy: { ...todayReadyFixture.energy, final: true } });
    expect(html).toContain("mức cuối ngày");
  });

  it("ngày Garmin chưa chấm điểm ngủ: vòng Giấc ngủ hiện — còn ba vòng kia giữ nguyên", () => {
    const html = render({ ...todayReadyFixture, sleepScore: todayLearningFixture.sleepScore });
    expect(html).toContain("Giấc ngủ: chưa có dữ liệu");
    expect(html).toContain("Hồi phục");
    expect(html).toContain("Năng lượng");
  });

  it("ngày không có Body Battery: vòng Năng lượng hiện — còn ba vòng kia giữ nguyên", () => {
    const html = render({ ...todayReadyFixture, energy: todayLearningFixture.energy });
    expect(html).toContain("Năng lượng: chưa có dữ liệu");
    expect(html).toContain("Hồi phục");
  });
});
