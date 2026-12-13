import type { KinetiqReadiness, ReadinessDay } from "@kinetiq/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReadinessCard } from "./readiness-card";
import { formatHours, partDetail, recoveryHoursNote } from "./readiness-copy";

const kinetiq: KinetiqReadiness = {
  value: 65.631,
  confidence: "full",
  provisional: true,
  band: "ready",
  parts: [
    { key: "recovery", value: 76, score: 76, weight: 0.3, share: 0.3, contribution: 22.8 },
    { key: "sleep_score", value: 85, score: 85, weight: 0.1, share: 0.1, contribution: 8.5 },
    { key: "sleep_debt", value: 33.5, score: 44.167, weight: 0.1, share: 0.1, contribution: 4.4167 },
    { key: "load", value: 1.42, score: 70, weight: 0.15, share: 0.15, contribution: 10.5 },
    { key: "recovery_time", value: 24, score: 50, weight: 0.25, share: 0.25, contribution: 12.5 },
    { key: "stress", value: -0.5, score: 69.146, weight: 0.1, share: 0.1, contribution: 6.9146 },
  ],
  missing: [],
  recoveryHours: 24,
  recoverySessions: [
    {
      id: "a1",
      type: "boxing",
      name: "Võ thuật",
      endAt: "2026-12-07T16:10:00.000Z",
      load: 90,
      source: "garmin",
      needHours: 36,
      hoursSinceEnd: 14,
      remainingHours: 22,
    },
  ],
  wakeAt: "2026-12-07T23:00:00.000Z",
  flags: ["readiness_uncalibrated"],
};

const day = (over: Partial<KinetiqReadiness> | null): ReadinessDay => ({
  date: "2026-12-08",
  algoVersion: "1.6.0",
  kinetiq: over === null ? null : { ...kinetiq, ...over },
});

const render = (value: ReadinessDay) => renderToStaticMarkup(createElement(ReadinessCard, { day: value }));

describe("ReadinessCard", () => {
  it("điểm làm tròn, dải, lời khuyên, nhãn Tạm tính và lời ghi chú ước tính", () => {
    const html = render(day({}));
    expect(html).toMatch(/data-slot="readiness-score" data-band="ready">66</);
    expect(html).toContain("Sẵn sàng");
    expect(html).toContain("Tập vừa sức");
    expect(html).toContain('data-slot="readiness-provisional"');
    expect(html).toContain("Tạm tính");
    expect(html).toContain("không phải số của Garmin");
    expect(html).toContain("chưa có đủ 30 ngày cảm nhận năng lượng 1–5");
  });

  it("đủ sáu thành phần đóng góp theo thứ tự, mỗi dòng có điểm, trọng số đã chia lại và phần góp", () => {
    const html = render(day({}));
    const keys = [...html.matchAll(/data-slot="readiness-part" data-key="([a-z_]+)"/g)].map((m) => m[1]);
    expect(keys).toEqual(["recovery", "sleep_score", "sleep_debt", "load", "recovery_time", "stress"]);
    expect(html).toContain("Sleep Score Garmin");
    expect(html).toContain("nợ 34p");
    expect(html).toContain("ACWR 1,42 lúc thức dậy");
    expect(html).toContain("còn 24 giờ");
    expect(html).toContain("thấp hơn nền");
    expect(html).toContain("chiếm 30% điểm · góp 22,8");
  });

  it("giờ hồi phục còn lại lúc thức dậy và buổi tập còn hồi phục", () => {
    const html = render(day({}));
    expect(html).toMatch(/data-slot="readiness-hours">Còn khoảng 24 giờ hồi phục/);
    expect(html).toContain("Buổi tập còn đang hồi phục");
    expect(html).toContain("Võ thuật");
    expect(html).toContain("còn 22 giờ");
  });

  it("không còn giờ hồi phục thì nói rõ và không có danh sách buổi", () => {
    const html = render(day({ recoveryHours: 0, recoverySessions: [] }));
    expect(html).toContain("Không còn giờ hồi phục từ các buổi tập gần đây.");
    expect(html).not.toContain("Buổi tập còn đang hồi phục");
  });

  it("thiếu thành phần: nêu thành phần nào thiếu và trọng số được chia lại", () => {
    const html = render(day({ parts: kinetiq.parts.slice(0, 5), missing: ["stress"] }));
    expect(html).toContain("Chưa có căng thẳng hôm qua");
    expect(html).toContain("Trọng số được chia lại");
    expect(render(day({}))).not.toContain("readiness-missing");
  });

  it("bốn dải: tên và lời khuyên theo điểm đã làm tròn", () => {
    const cases: [KinetiqReadiness["band"], string, string][] = [
      ["very_ready", "Rất sẵn sàng", "Có thể tập nặng"],
      ["ready", "Sẵn sàng", "Tập vừa sức"],
      ["moderate", "Vừa phải", "Tập nhẹ"],
      ["low", "Nên nhẹ tay", "Nên nghỉ hoặc vận động rất nhẹ"],
    ];
    for (const [band, label, advice] of cases) {
      const html = render(day({ band }));
      expect(html).toContain(label);
      expect(html).toContain(advice);
    }
  });

  it("đã hiệu chỉnh và Hồi phục đủ nền thì không có nhãn Tạm tính", () => {
    const html = render(day({ provisional: false, flags: [] }));
    expect(html).not.toContain("readiness-provisional");
    expect(html).not.toContain("Tạm tính");
  });

  it("Hồi phục nền ngắn: Tạm tính nhưng lý do là nền dưới 14 ngày", () => {
    const html = render(day({ provisional: true, flags: [] }));
    expect(html).toContain("Hồi phục mới có nền dưới 14 ngày");
  });

  it("cờ buổi dùng TRIMP hoặc thiếu tải được giải thích", () => {
    const html = render(day({ flags: ["readiness_uncalibrated", "trimp_fallback_used", "session_load_missing"] }));
    expect(html).toContain("dùng tải tính từ nhịp tim");
    expect(html).toContain("thiếu cả Training Load lẫn nhịp tim");
  });

  it("ngày chưa có điểm: thẻ giải thích điều kiện, không có số bịa", () => {
    const html = render(day(null));
    expect(html).toContain('data-slot="readiness-empty"');
    expect(html).toContain("ít nhất 4 trong 6 thành phần");
    expect(html).not.toContain("readiness-score");
  });
});

describe("câu chữ Sẵn sàng tập", () => {
  it("giờ làm tròn; dưới nửa giờ nhưng còn dương là dưới 1 giờ", () => {
    expect(formatHours(24.4)).toBe("24 giờ");
    expect(formatHours(0.3)).toBe("dưới 1 giờ");
    expect(formatHours(0)).toBe("0 giờ");
    expect(recoveryHoursNote(0.3)).toContain("dưới 1 giờ");
  });

  it("giá trị gốc của từng thành phần theo định dạng Việt Nam", () => {
    expect(partDetail({ key: "recovery", value: 76 })).toBe("76%");
    expect(partDetail({ key: "sleep_score", value: 85 })).toBe("85 điểm");
    expect(partDetail({ key: "sleep_debt", value: 0 })).toBe("không nợ");
    expect(partDetail({ key: "sleep_debt", value: 0.4 })).toBe("không nợ");
    expect(partDetail({ key: "sleep_debt", value: 21.3 })).toBe("nợ 21p");
    expect(partDetail({ key: "sleep_debt", value: 123 })).toBe("nợ 2g03p");
    expect(partDetail({ key: "load", value: 1.59 })).toBe("ACWR 1,59 lúc thức dậy");
    expect(partDetail({ key: "recovery_time", value: 0 })).toBe("không còn giờ hồi phục");
    expect(partDetail({ key: "stress", value: 0.9 })).toBe("cao hơn nền");
    expect(partDetail({ key: "stress", value: 0.1 })).toBe("gần nền");
  });
});
