import { DayAdviceSchema, type DayAdvice, type TodayResponse } from "@kinetiq/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdviceCard } from "./advice-card";
import { TrainingPrescription } from "./training-prescription";

// Bộ chọn khung là thành phần client dùng router; render tĩnh chỉ cần một router rỗng.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));
// Khối nhận định AI gắn kết quả với người dùng; render tĩnh không gọi gì nên chưa cần phiên.
vi.mock("@/lib/auth/session-context", () => ({ useSession: () => ({ session: { status: "loading" } }) }));

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const figure = (label: string, value: number, display: string) => ({ label, value, unit: null, display });
const section = (kind: DayAdvice["sections"][number]["kind"], title: string, lines: string[]) => ({
  kind,
  title,
  lines,
  reason: { text: "Hồi phục cao và tải tập đang cân bằng.", figures: [figure("Hồi phục", 85, "85%")] },
});

/** Bản sáng thật ngày 15/12/2026 (DB thử, `advice:run`), rút gọn câu. */
const morning: DayAdvice = DayAdviceSchema.parse({
  date: "2026-12-15",
  window: "morning",
  availableWindows: ["morning"],
  source: "rules",
  generatedAt: "2026-12-15T07:32:00+07:00",
  algoVersion: "1.8.0",
  headline: "Hồi phục tốt: tập vừa đến cao",
  alerts: [],
  safety: [],
  sections: [
    section("training", "Hoạt động", ["Chạy bộ 45–60 phút vùng 4 (151–169 nhịp/phút)", "Còn thiếu 284 phút cường độ"]),
    section("nutrition", "Dinh dưỡng và nước", ["Uống khoảng 2.025 ml nước"]),
    section("sleep", "Giấc ngủ", ["Đi ngủ lúc 22:18 để đủ 7g39p"]),
    section("recovery", "Hồi phục", ["Chưa cần ngày nghỉ"]),
    section("stress", "Căng thẳng", ["Căng thẳng hôm qua thấp"]),
    section("habits", "Thói quen", ["Chưa có thói quen nào đủ dữ liệu"]),
  ],
  prescription: {
    sport: "running",
    label: "Chạy bộ",
    durationMin: { min: 45, max: 60 },
    intensity: { mode: "hr", zone: 4, bpm: { min: 151, max: 169 } },
    targetStrain: { min: 12.7, max: 15.7 },
    strainSoFar: null,
  },
  summary: null,
});

/** Vùng tim theo mục tiêu Tăng cường: tuần này vùng 4–5 mới 6%, cần 15%, nên hôm nay tập vùng 4. */
const improveGuidance = {
  goal: "improve",
  targetPct: { easy: 80, tempo: 5, hard: 15 },
  actualPct: { easy: 79, tempo: 15, hard: 6 },
  focusZone: 4,
  reason: "hard_deficit",
} as const;

const data: Pick<TodayResponse, "scores" | "calibration" | "updatedAt" | "recommendation"> = {
  scores: {
    recovery: { value: 85, zone: "green", flags: [] },
  } as unknown as TodayResponse["scores"],
  calibration: { stage: "ready" } as unknown as TodayResponse["calibration"],
  updatedAt: "2026-12-15T00:20:00.000Z",
  recommendation: { facts: { zoneGuidance: null } } as unknown as TodayResponse["recommendation"],
};

const withGuidance = (zoneGuidance: unknown, checklist?: unknown): typeof data => ({
  ...data,
  recommendation: { facts: { zoneGuidance, checklist } } as unknown as TodayResponse["recommendation"],
});

/** Bảng kiểm Biohacking giữa tuần 07/12–13/12/2026: vùng 2 30/180 phút, chưa có buổi dài hay buổi VO2max. */
const biohackChecklist = {
  goal: "biohack",
  weekStart: "2026-12-14",
  items: [
    { code: "zone2_minutes", done: 30, target: 180, unit: "min", met: false },
    { code: "zone2_long_sessions", done: 0, target: 3, unit: "session", met: false },
    { code: "vo2max_sessions", done: 0, target: 1, unit: "session", met: false },
    { code: "strength_sessions", done: 0, target: 2, unit: "session", met: false },
    { code: "hard_late_sessions", done: 0, target: 0, unit: "session", met: true },
  ],
  vo2max: { value: 54.5, trend: "unknown" },
};

const render = (advice: DayAdvice, viewedDate = "2026-12-15", scores = data) =>
  renderToStaticMarkup(<AdviceCard advice={advice} data={scores} viewedDate={viewedDate} today="2026-12-15" />);

describe("thẻ khuyến nghị theo khung giờ", () => {
  it("07:30: sáu phần, Hoạt động và Dinh dưỡng đứng đầu, Tối khoá có aria-disabled", () => {
    const html = render(morning);
    const kinds = [...html.matchAll(/data-kind="([a-z]+)"/g)].map((m) => m[1]);
    expect(kinds).toEqual(["training", "nutrition", "sleep", "recovery", "stress", "habits"]);
    expect(html).toContain("Khuyến nghị sáng nay");
    expect(html).toMatch(/aria-disabled="true"[^>]*aria-label="Tối, mở lúc 21:00"/);
    expect(html).toMatch(/aria-current="page"[^>]*data-window="morning"/);
  });

  it("mỗi phần có nút Vì sao đóng sẵn, mở ra lý do kèm chip số", () => {
    const html = render(morning);
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(6);
    expect(html).toContain("Vì sao:");
    expect(text(html)).toContain("Hồi phục 85%");
  });

  it("không có số calo nào", () => {
    expect(text(render(morning)).toLowerCase()).not.toMatch(/calo|kcal/);
  });

  it("có buổi tập AI soạn: thay kê bài và dòng của luật, hiện các bước và lưu ý an toàn, cảnh báo hồ sơ vẫn còn", () => {
    const written = DayAdviceSchema.parse({
      ...morning,
      source: "llm",
      insight: {
        text: "Hồi phục 85% là nền tốt.",
        actions: [],
        workout: {
          prescription: { ...morning.prescription, sport: "cycling", label: "Đạp xe", durationMin: { min: 40, max: 45 }, targetStrain: null },
          steps: ["Khởi động 5 phút", "Đạp đều 30 phút"],
          reason: "Buổi bền nhẹ hợp với hôm nay.",
        },
        warnings: ["Dừng tập nếu đau ngực."],
        historyDays: 0,
        provider: "anthropic",
        model: "claude-sonnet-5-6",
      },
    });
    const visible = text(render(written, "2026-12-15", withGuidance(improveGuidance)));
    for (const shown of ["Đạp xe 40–45 phút", "Đạp đều 30 phút", "Lưu ý an toàn từ AI", "Dừng tập nếu đau ngực."]) expect(visible).toContain(shown);
    for (const hidden of ["Chạy bộ 45–60 phút", "Còn thiếu 284 phút cường độ", "hôm nay ưu tiên vùng 4"]) expect(visible).not.toContain(hidden);

    const safety = [{ code: "condition_asthma", note: "Khởi động lâu hơn vì hen" }];
    const adjusted = text(render(DayAdviceSchema.parse({ ...written, safety })));
    expect(adjusted).toContain("Khởi động lâu hơn vì hen");
    expect(adjusted).toContain("Còn thiếu 284 phút cường độ");
  });

  it("câu kê bài không lặp: khối kê bài thay dòng đầu của phần Hoạt động", () => {
    const visible = text(render(morning));
    expect(visible).toContain("Chạy bộ 45–60 phút");
    expect(visible).not.toContain("Chạy bộ 45–60 phút vùng 4 (151–169 nhịp/phút)");
  });

  it("có zoneGuidance thì phần Hoạt động thêm dòng vì sao chọn vùng tim", () => {
    const html = text(render(morning, "2026-12-15", withGuidance(improveGuidance)));
    expect(html).toContain("Mục tiêu Tăng cường: vùng 4–5 tuần này 6%, cần 15%; hôm nay ưu tiên vùng 4");
  });

  it("phần Hoạt động đã có dòng mục tiêu thì không lặp lại", () => {
    const line = "Mục tiêu Tăng cường: vùng 4–5 tuần này 6%, cần 15%; hôm nay ưu tiên vùng 4";
    const withLine = DayAdviceSchema.parse({
      ...morning,
      sections: morning.sections.map((s) => (s.kind === "training" ? { ...s, lines: [...s.lines, line] } : s)),
    });
    const html = text(render(withLine, "2026-12-15", withGuidance(improveGuidance)));
    expect(html.split("Mục tiêu Tăng cường").length - 1).toBe(1);
  });

  it("Biohacking chưa có buổi VO2max: dòng 4 × 4 vùng 5; thiếu nền vùng 2: dòng theo liều tập", () => {
    const vo2 = { ...improveGuidance, goal: "biohack", focusZone: 5, reason: "vo2max_due" };
    expect(text(render(morning, "2026-12-15", withGuidance(vo2, biohackChecklist)))).toContain(
      "Mục tiêu Biohacking: tuần này chưa có buổi VO2max; hôm nay 4 × 4 phút vùng 5",
    );
    const base = { ...vo2, focusZone: 2, reason: "base_deficit" };
    expect(text(render(morning, "2026-12-15", withGuidance(base, biohackChecklist)))).toContain(
      "Mục tiêu Biohacking: vùng 2 tuần này 30/180 phút, buổi vùng 2 dài 0/3; hôm nay ưu tiên vùng 2",
    );
  });

  it("lý do an toàn (hồi phục) hoặc thiếu zoneGuidance thì không có dòng vùng tim", () => {
    expect(text(render(morning, "2026-12-15", withGuidance({ ...improveGuidance, focusZone: 1, reason: "recovery" })))).not.toContain(
      "Mục tiêu Tăng cường",
    );
    expect(text(render(morning))).not.toContain("Mục tiêu");
  });

  it("có safety thì hiện dải Đã điều chỉnh theo hồ sơ kèm liên kết tới hồ sơ", () => {
    const html = render({ ...morning, safety: [{ code: "hr_medication", note: "Dùng mức gắng sức thay cho nhịp/phút." }] });
    expect(text(html)).toContain("Đã điều chỉnh theo hồ sơ: thuốc ảnh hưởng nhịp tim");
    expect(html).toContain('href="/toi#gioi-han"');
  });

  it("cảnh báo khuyên đi khám đứng đầu thẻ, trước h2, có chữ mức", () => {
    const html = render({ ...morning, alerts: [{ code: "spo2_low", series: [89, 88], unit: "pct", baseline: null }] });
    expect(html.indexOf('data-part="alert"')).toBeLessThan(html.indexOf("<h2"));
    expect(text(html)).toContain("Nên kiểm tra với bác sĩ");
    expect(html).toContain('data-level="see-doctor"');
  });

  it("Hồi phục null vì thiếu giấc ngủ chính: bản lùi Chưa có dữ liệu đêm qua", () => {
    const scores = { ...data, scores: { recovery: { value: null, zone: null, flags: ["no_main_sleep"] } } as unknown as TodayResponse["scores"] };
    const html = render(morning, "2026-12-15", scores);
    expect(html).toContain('data-part="fallback"');
    expect(text(html)).toContain("Chưa có dữ liệu đêm qua");
    expect(text(html)).toContain("Chưa có Hồi phục");
  });

  it("06:00: Tổng kết ngày 14/12/2026, không có bộ chọn", () => {
    const evening = DayAdviceSchema.parse({
      ...morning,
      date: "2026-12-14",
      window: "evening",
      availableWindows: ["evening"],
      headline: "Strain 5,8, dưới mục tiêu 9,7",
      sections: [],
      prescription: null,
      summary: {
        strain: { value: 5.8, target: { min: 9.7, max: 12.7 } },
        steps: 8145,
        intensityWeek: { weekStart: "2026-12-14", goalMin: 300, doneMin: 16, remainingMin: 284 },
        stressAvg: 27,
        energyNow: 72,
        activities: [{ label: "Quan 2 Running", sport: "running", startTime: "18:39", durationMin: 29, strain: 3.4 }],
        journal: "missing",
        bedtime: null,
        figures: [],
      },
    });
    const html = render(evening);
    expect(text(html)).toContain("Tổng kết ngày 14/12/2026");
    expect(text(html)).toContain("Khuyến nghị sáng nay mở lúc 07:00");
    expect(html).not.toContain('data-part="windows"');
    expect(text(html)).toContain("8.145");
    expect(text(html)).toContain("18:39 · 29p");
    expect(text(html)).toContain("Phút vùng tim 2+ tuần này");
    // Tổng kết dựng trước khi có `hrZones`: không có thanh vùng tim.
    expect(html).not.toContain('data-part="hr-zones"');
  });

  it("tối có hrZones: thanh vùng tim của ngày và phút vùng 2+ của từng buổi", () => {
    const evening = DayAdviceSchema.parse({
      ...morning,
      date: "2026-12-07",
      window: "evening",
      availableWindows: ["evening"],
      headline: "Strain 14,2, trong mục tiêu",
      sections: [],
      prescription: null,
      summary: {
        strain: { value: 14.2, target: { min: 11.1, max: 14.1 } },
        steps: 9312,
        intensityWeek: {
          weekStart: "2026-12-07",
          goalMin: 150,
          doneMin: 59,
          remainingMin: 91,
          zones: { z1: 8, z2: 21, z3: 17, z4: 14, z5: 7 },
        },
        stressAvg: 31,
        energyNow: 44,
        hrZones: { z1: 8, z2: 21, z3: 17, z4: 14, z5: 7 },
        activities: [
          {
            label: "Boxing",
            sport: "boxing",
            startTime: "18:24",
            durationMin: 67,
            strain: 12.6,
            hrZones: { z1: 8, z2: 21, z3: 17, z4: 14, z5: 7 },
          },
          { label: "Đi bộ", sport: "walking", startTime: "07:10", durationMin: 20, strain: 2.1, hrZones: null },
        ],
        journal: "filled",
        bedtime: null,
        figures: [],
      },
    });
    const html = render(evening, "2026-12-07");
    expect(html).toContain('data-part="hr-zones"');
    expect(text(html)).toContain("Vùng nhịp tim trong ngày");
    expect(text(html)).toContain("Tổng 1g07p trong năm vùng");
    expect(text(html)).toContain("18:24 · 1g07p · 59p vùng 2+");
    expect(text(html)).toContain("07:10 · 20p 2,1 Strain");
  });

  it.todo("16:30: thẻ Chiều chỉ có phần Tập luyện, khối Strain đã đạt 2,9 · mục tiêu 12,7–15,7 và Sáng là liên kết xem lại");
  it.todo("21:30: Tổng kết hôm nay, cả ba khung là liên kết, có giờ nên đi ngủ và khối Ghi ngay khi chưa ghi nhật ký");
  it.todo("bấm Vì sao bằng Enter hoặc Space mở lý do, bấm lại hoặc Esc đóng và tiêu điểm về nút");
  it.todo("?khung=toi lúc 07:30 (API 400) chuyển về / không có khung");
  it.todo("đổi khung: ô vừa bấm thành đang xem ngay, aria-busy trên bộ chọn, Quay lại về khung trước");
  it.todo("advice vắng (API cũ) thì hiện thẻ cũ RecommendationCard");
  it.todo("số trên thẻ trùng từng số trong chữ tin sáng dựng từ cùng bản lưu (advice:run --print)");
  it.todo("không cuộn ngang ở 402×874 và 430×932; mọi phần tử bấm được ≥ 44×44; prefers-reduced-motion không có chuyển động trượt");
});

describe("khối kê bài", () => {
  const base = morning.prescription!;

  it("mode rpe hiện Gắng sức 3–4/10, không có chữ nhịp", () => {
    const html = renderToStaticMarkup(
      <TrainingPrescription
        window="morning"
        prescription={{ ...base, label: "Đạp xe", intensity: { mode: "rpe", zone: 2, rpe: { min: 3, max: 4 }, talkTest: true } }}
      />,
    );
    expect(text(html)).toContain("Gắng sức 3–4/10 · vẫn nói chuyện được thành câu");
    expect(text(html)).not.toMatch(/nhịp/);
  });

  it("targetStrain min bằng max hiện Strain mục tiêu ≤ 12, không hiện 12–12", () => {
    const html = text(renderToStaticMarkup(<TrainingPrescription window="morning" prescription={{ ...base, targetStrain: { min: 12, max: 12 } }} />));
    expect(html).toContain("Strain mục tiêu ≤ 12");
    expect(html).not.toContain("12–12");
  });

  it("targetStrain null (dưới 18 tuổi) thì không có dòng Strain", () => {
    const html = text(renderToStaticMarkup(<TrainingPrescription window="morning" prescription={{ ...base, targetStrain: null }} />));
    expect(html).not.toContain("Strain");
  });
});
