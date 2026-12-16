import { WeeklySummarySchema } from "@kinetiq/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WeeklySummaryCard } from "./weekly-summary-card";

const week = (weekStart: string, weekEnd: string, recovery: number) =>
  WeeklySummarySchema.parse({
    weekStart,
    weekEnd,
    generatedAt: "2026-12-13T14:00:00.000Z",
    averages: {
      recovery: { thisWeek: recovery, lastWeek: 57 },
      sleep: { thisWeek: 81, lastWeek: 81 },
      hrv: { thisWeek: 55, lastWeek: 53 },
    },
    strainTotal: 51.8,
    intensityWeek: null,
    journalDaysFilled: 7,
    habits: [],
    alerts: [],
    messageText: "Tổng kết tuần",
  });

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const noop = () => {};

describe("thẻ Tổng kết tuần", () => {
  it("hiện tuần mới nhất trong danh sách (phần tử đầu)", () => {
    const html = renderToStaticMarkup(
      <WeeklySummaryCard
        state={{ status: "ready", summaries: [week("2026-12-07", "2026-12-13", 68), week("2026-11-30", "2026-12-06", 41)] }}
        onRetry={noop}
      />,
    );
    expect(text(html)).toContain("07/12–13/12/2026 · lưu Chủ Nhật 21:00");
    expect(text(html)).toContain("68%");
    expect(text(html)).not.toContain("41%");
    expect(html).toContain('id="tong-ket-tuan"');
    expect(html).toContain('aria-label="Tuần trước, 30/11–06/12/2026"');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Không có tuần sau"|aria-label="Không có tuần sau"[^>]*disabled=""/);
  });

  it("có phút theo vùng và zoneGuidance: thanh vùng tim và khối Tuần sau nên tập", () => {
    const summary = WeeklySummarySchema.parse({
      ...week("2026-12-07", "2026-12-13", 68),
      intensityWeek: {
        weekStart: "2026-12-07",
        goalMin: 150,
        doneMin: 122,
        remainingMin: 28,
        zones: { z1: 80, z2: 54, z3: 36, z4: 25, z5: 7 },
      },
      zoneGuidance: {
        goal: "maintain",
        targetPct: { easy: 75, tempo: 20, hard: 5 },
        actualPct: { easy: 66, tempo: 18, hard: 16 },
        focusZone: 2,
        reason: "base_deficit",
      },
    });
    const html = renderToStaticMarkup(<WeeklySummaryCard state={{ status: "ready", summaries: [summary] }} onRetry={noop} />);
    expect(html).toContain('data-part="hr-zones"');
    expect(text(html)).toContain("Phút theo vùng tim");
    expect(text(html)).toContain("Tổng 3g22p trong năm vùng");
    expect(text(html)).toContain("Tuần sau nên tập");
    expect(text(html)).toContain("Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%");
    expect(text(html)).toContain("Z1–Z2 · nền hiếu khí · nên bù 66% 75%");
  });

  it("Biohacking có bảng kiểm: khối Liều tập tuần này, bỏ bảng tỷ lệ, giữ thanh vùng", () => {
    const summary = WeeklySummarySchema.parse({
      ...week("2026-12-07", "2026-12-13", 68),
      intensityWeek: {
        weekStart: "2026-12-07",
        goalMin: 150,
        doneMin: 122,
        remainingMin: 28,
        zones: { z1: 80, z2: 54, z3: 36, z4: 25, z5: 7 },
      },
      zoneGuidance: {
        goal: "biohack",
        targetPct: { easy: 80, tempo: 5, hard: 15 },
        actualPct: { easy: 66, tempo: 18, hard: 16 },
        focusZone: 5,
        reason: "vo2max_due",
      },
      checklist: {
        goal: "biohack",
        weekStart: "2026-12-07",
        items: [
          { code: "zone2_minutes", done: 54, target: 180, unit: "min", met: false },
          { code: "zone2_long_sessions", done: 0, target: 3, unit: "session", met: false },
          { code: "vo2max_sessions", done: 0, target: 1, unit: "session", met: false },
          { code: "strength_sessions", done: 1, target: 2, unit: "session", met: false },
          { code: "hard_late_sessions", done: 0, target: 0, unit: "session", met: true },
        ],
        vo2max: { value: 54.5, trend: "up" },
      },
    });
    const html = renderToStaticMarkup(<WeeklySummaryCard state={{ status: "ready", summaries: [summary] }} onRetry={noop} />);
    const body = text(html);
    expect(html).toContain('data-part="hr-zones"');
    expect(html).toContain('data-part="checklist"');
    expect(body).toContain("Liều tập tuần này");
    expect(body).toContain("Vùng 2 54/180 phút · chưa đạt");
    expect(body).toContain("Buổi vùng 2 dài 0/3 · chưa đạt");
    expect(body).toContain("Buổi VO2max 0/1 · chưa đạt");
    expect(body).toContain("Buổi sức mạnh 1/2 · chưa đạt");
    expect(body).toContain("Buổi nặng sát giờ ngủ 0 · đạt");
    expect(body).toContain("VO2max 54,5 · đang tăng");
    expect(body).toContain("Tuần sau (mục tiêu Biohacking): thêm buổi hiệp ngắn Z5, tuần này chưa có buổi VO2max");
    expect(html).not.toContain("<table");
    expect(body.indexOf("Phút theo vùng tim")).toBeLessThan(body.indexOf("Liều tập tuần này"));
    expect(body.indexOf("Liều tập tuần này")).toBeLessThan(body.indexOf("Tuần sau nên tập"));
  });

  it("Duy trì có bảng kiểm: giữ bảng tỷ lệ và thêm Liều tập tuần này", () => {
    const summary = WeeklySummarySchema.parse({
      ...week("2026-12-07", "2026-12-13", 68),
      zoneGuidance: {
        goal: "maintain",
        targetPct: { easy: 75, tempo: 20, hard: 5 },
        actualPct: { easy: 66, tempo: 18, hard: 16 },
        focusZone: 2,
        reason: "base_deficit",
      },
      checklist: {
        goal: "maintain",
        weekStart: "2026-12-07",
        items: [
          { code: "intensity_minutes", done: 122, target: 150, unit: "min", met: false },
          { code: "strength_sessions", done: 2, target: 2, unit: "session", met: true },
        ],
        vo2max: { value: null, trend: "unknown" },
      },
    });
    const html = renderToStaticMarkup(<WeeklySummaryCard state={{ status: "ready", summaries: [summary] }} onRetry={noop} />);
    const body = text(html);
    expect(body).not.toContain("Phút cường độ 122/150 phút · chưa đạt");
    expect(body).toContain("Buổi sức mạnh 2/2 · đạt");
    expect(body).toContain("VO2max —");
    expect(html).toContain("<table");
    expect(body).toContain("Z1–Z2 · nền hiếu khí · nên bù 66% 75%");
  });

  it("tổng kết cũ không có zones và zoneGuidance thì ẩn cả hai phần", () => {
    const html = renderToStaticMarkup(
      <WeeklySummaryCard state={{ status: "ready", summaries: [week("2026-12-07", "2026-12-13", 68)] }} onRetry={noop} />,
    );
    expect(html).not.toContain('data-part="hr-zones"');
    expect(text(html)).not.toContain("Tuần sau nên tập");
    expect(html).not.toContain('data-part="checklist"');
    expect(text(html)).not.toContain("Liều tập tuần này");
  });

  it("chưa có tuần nào thì hiện `Tổng kết đầu tiên vào Chủ Nhật 21:00`", () => {
    const html = renderToStaticMarkup(<WeeklySummaryCard state={{ status: "ready", summaries: [] }} onRetry={noop} />);
    expect(text(html)).toContain("Tổng kết tuần");
    expect(text(html)).toContain("Tổng kết đầu tiên vào Chủ Nhật 21:00");
  });

  it("lỗi hiện `Không tải được tổng kết tuần` với nút Thử lại", () => {
    const html = renderToStaticMarkup(
      <WeeklySummaryCard state={{ status: "error", retrying: false }} onRetry={noop} />,
    );
    expect(html).toContain('role="alert"');
    expect(text(html)).toContain("Không tải được tổng kết tuần");
    expect(text(html)).toContain("Thử lại");
  });

  it("đang tải có aria-busy và chữ cho trình đọc", () => {
    const html = renderToStaticMarkup(<WeeklySummaryCard state={{ status: "loading" }} onRetry={noop} />);
    expect(html).toContain('aria-busy="true"');
    expect(text(html)).toContain("Đang tải tổng kết tuần…");
  });

  it.todo("bấm ‹ chuyển sang tuần trước, vùng aria-live đọc `Tổng kết tuần 30/11–06/12/2026`");
  it.todo("hai nút đổi tuần đủ vùng chạm 44×44");
  it.todo("giảm chuyển động: đổi tuần không có hiệu ứng trượt, chỉ animate-fade-in đã có bản giảm");
});
