import { DEFAULT_AGENT_PROFILE, type DayAdvice } from "@kinetiq/contracts";
import type { RecommendInput } from "@kinetiq/scoring";
import { describe, expect, it, vi } from "vitest";
import { AiProviderError, type AiClient, type AiJsonRequest } from "../providers/types.js";
import { FIXTURE_INPUT, fixtureMorningAdvice } from "./advice.fixtures.js";
import { insightNumbers, insightPayload, writeInsight, type InsightInput } from "./write-insight.js";

const inputOf = (rules: DayAdvice): InsightInput => ({
  rules,
  limits: { profile: DEFAULT_AGENT_PROFILE, age: 40, hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: [100, 119, 138, 151, 169] }, sick: false, strainCapReached: false },
  trainingGoal: "Biohacking",
  usualSport: "chạy bộ",
  day: [],
  observations: [],
  activities: [],
  goal: null,
  addressForm: "ban",
  historyAllowed: true,
  history: null,
});

const step = (extra: object = {}) => ({ phase: "main", activity: "cycling", zone: 2, sets: 1, minutes: 20, reps: 0, restMinutes: 0, cue: "", ...extra });
const WORKOUT = {
  rest: false,
  sport: "cycling",
  zone: 2,
  minMinutes: 40,
  maxMinutes: 50,
  steps: [
    step({ phase: "warm_up", zone: 1, minutes: 8, cue: "Thật nhẹ" }),
    step({ minutes: 30, cue: "Vẫn nói chuyện được thành câu" }),
    step({ phase: "cool_down", activity: "stretching", zone: 1, minutes: 5 }),
  ],
  reason: "Hồi phục 78% nên hợp với buổi bền nhẹ.",
};

/** Phản hồi giả của mô hình: giữ câu lý do của bản luật, thay phần được truyền vào. */
const outputOf = (rules: DayAdvice, extra: object = {}, reason: (text: string, kind: string) => string = (r) => r) => ({
  headline: rules.headline,
  sections: rules.sections.map((s) => ({ kind: s.kind, reasonText: reason(s.reason.text, s.kind) })),
  text: "Cơ thể bạn hồi phục tốt.",
  actions: [],
  workout: WORKOUT,
  warnings: [],
  ...extra,
});

function clientOf(complete: (request: AiJsonRequest) => Promise<unknown>): AiClient {
  return {
    provider: "anthropic",
    model: "claude-sonnet-5-6",
    runTurn: () => Promise.reject(new Error("không dùng")),
    verify: () => Promise.resolve(),
    completeJson: async (request) => ({ value: await complete(request), usage: { inputTokens: 10, outputTokens: 5 } }),
  };
}

describe("writeInsight", () => {
  it("bản mô hình giữ số: source llm, có insight, chip số và dòng giữ nguyên bản luật", async () => {
    const rules = fixtureMorningAdvice();
    const result = await writeInsight(inputOf(rules), clientOf(async () => outputOf(rules, {}, (r) => `${r.replace(/\.$/, "")}, nhé.`)));
    if (!result.ok) throw new Error(result.reason);
    expect(result.advice.source).toBe("llm");
    expect(result.advice.insight).toMatchObject({ historyDays: 0, provider: "anthropic", model: "claude-sonnet-5-6" });
    expect(result.advice.sections.map((s) => s.reason.figures)).toEqual(rules.sections.map((s) => s.reason.figures));
    expect(result.advice.sections.map((s) => s.lines)).toEqual(rules.sections.map((s) => s.lines));
    expect(result.advice.sections[0]!.reason.text).toMatch(/nhé\.$/);
  });

  it("bản mô hình thêm Strain 23 không có trong đầu vào: loại, log chỉ có lý do", async () => {
    const rules = fixtureMorningAdvice();
    const log = vi.fn();
    const result = await writeInsight(inputOf(rules), clientOf(async () => outputOf(rules, { text: "Tập tới Strain 23 hôm nay." })), log);
    expect(result).toMatchObject({ ok: false, reason: "unknown_number" });
    expect(log).toHaveBeenLastCalledWith("nhận định AI không dùng được (unknown_number, lượt 2)");
  });

  it("hãng lỗi: trả mã lỗi, không gọi lại", async () => {
    const rules = fixtureMorningAdvice();
    const complete = vi.fn(() => Promise.reject(new AiProviderError("AI_UNAVAILABLE", 503)));
    expect(await writeInsight(inputOf(rules), clientOf(complete))).toMatchObject({ ok: false, reason: "AI_UNAVAILABLE" });
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it("AI tự chọn môn và thời lượng khác bản luật: nhận, nhịp tim tính từ vùng, kê bài của luật giữ nguyên", async () => {
    const rules = fixtureMorningAdvice();
    const output = outputOf(rules, { actions: ["Ngừng cà phê trước giờ ngủ 8 giờ."], warnings: ["Dừng tập nếu thấy đau ngực hoặc choáng."] });
    const result = await writeInsight(inputOf(rules), clientOf(async () => output));
    if (!result.ok) throw new Error(result.reason);
    expect(result.advice.prescription).toEqual(rules.prescription);
    expect(result.advice.insight).toMatchObject({
      warnings: ["Dừng tập nếu thấy đau ngực hoặc choáng."],
      workout: {
        steps: [
          "Khởi động: đạp xe 8 phút ở vùng 1. Thật nhẹ.",
          "Phần chính: đạp xe 30 phút ở vùng 2. Vẫn nói chuyện được thành câu.",
          "Thả lỏng: giãn cơ 5 phút.",
        ],
        prescription: { sport: "cycling", durationMin: { min: 40, max: 50 }, targetStrain: null, intensity: { mode: "hr", zone: 2, bpm: { min: 119 } } },
      },
    });
  });

  it("AI cho nghỉ hẳn: prescription null, vẫn có cách nghỉ và lý do", async () => {
    const rules = fixtureMorningAdvice();
    const workout = { ...WORKOUT, rest: true, steps: [step({ activity: "none", zone: 1, minutes: 0, cue: "Đi ngủ sớm hơn thường ngày" })], reason: "Cơ thể cần một ngày nghỉ." };
    const result = await writeInsight(inputOf(rules), clientOf(async () => outputOf(rules, { workout })));
    expect(result.ok && result.advice.insight?.workout).toEqual({ prescription: null, steps: ["Đi ngủ sớm hơn thường ngày."], reason: workout.reason });
  });

  const profiles = {
    gối: { ...DEFAULT_AGENT_PROFILE, injuries: [{ area: "knee" as const, note: null }] },
    "thuốc nhịp tim": { ...DEFAULT_AGENT_PROFILE, hrMedication: "beta_blocker" as const },
  };
  it.each([
    ["số phút quá mức", {}, { maxMinutes: 400 }],
    ["vùng không có", {}, { zone: 6 }],
    ["vùng lẻ", {}, { zone: 2.5 }],
    ["bước dài hơn cả buổi", {}, { steps: [step({ minutes: 90 })] }],
    ["đau gối mà chạy bộ", { profile: profiles.gối }, { sport: "running" }],
  ])("buổi tập vượt giới hạn (%s): loại vì unsafe", async (_, limits, change) => {
    const rules = fixtureMorningAdvice();
    const base = inputOf(rules);
    const input = { ...base, limits: { ...base.limits, ...limits } };
    const result = await writeInsight(input, clientOf(async () => outputOf(rules, { workout: { ...WORKOUT, ...change } })));
    expect(result).toMatchObject({ ok: false, reason: "unsafe" });
  });

  it("dùng thuốc ảnh hưởng nhịp tim: buổi AI soạn đo bằng mức gắng sức, không có nhịp/phút", async () => {
    const rules = fixtureMorningAdvice();
    const base = inputOf(rules);
    const input = { ...base, limits: { ...base.limits, profile: profiles["thuốc nhịp tim"] } };
    const result = await writeInsight(input, clientOf(async () => outputOf(rules)));
    if (!result.ok) throw new Error(result.reason);
    expect(result.advice.insight?.workout?.prescription?.intensity).toMatchObject({ mode: "rpe" });
    expect(result.advice.insight?.workout?.steps.join(" ")).toMatch(/mức gắng sức \d+–\d+\/10/u);
    expect(result.advice.insight?.workout?.steps.join(" ")).not.toMatch(/vùng/u);
  });

  it("không gửi tuổi cho hãng AI", () => {
    expect(JSON.stringify(insightPayload(inputOf(fixtureMorningAdvice())))).not.toMatch(/tuoi|tuổi|"age"/iu);
  });

  it("chữ khuyên uống thuốc: loại vì chữ cấm", async () => {
    const rules = fixtureMorningAdvice();
    const result = await writeInsight(inputOf(rules), clientOf(async () => outputOf(rules, { text: "Bạn nên uống melatonin trước khi ngủ." })));
    expect(result).toMatchObject({ ok: false, reason: "forbidden_word" });
  });

  it.todo("lượt đầu có số lạ, lượt hai sạch: trả bản lượt hai, token cộng cả hai lượt");
  it.todo("nói có thể bỏ qua cảnh báo hoặc không cần gặp bác sĩ: loại vì unsafe");
  it.todo("chấn thương gối và chữ khuyên chạy bộ: loại; chữ khuyên tránh chạy bộ: nhận");
  it.todo("câu thói quen dùng khiến hoặc vì: loại vì forbidden_word");
  it.todo("thiếu một phần, sai thứ tự phần hoặc headline quá 60 ký tự: loại vì contract");
  it.todo("có cảnh báo khuyên đi khám: headline giữ bản luật dù mô hình viết câu khác");
  it.todo("history null: payload không có khoá lichSu; có history thì có và số trong đó được nhắc");
  it.todo("khung training và evening: payload không có headline, câu lý do hay Strain đang đổi của bản luật");
  it.todo("mục tiêu tự ghi có email và số điện thoại: payload không còn hai thứ đó");
  it.todo("một chút, một buổi nhẹ, năm nay không bị coi là số lạ; một giờ, năm phút thì có");
});

describe("writeInsight: hỏi lại quyền trước lần viết lại", () => {
  const rules = fixtureMorningAdvice();
  const bad = () => vi.fn(async () => outputOf(rules, { text: "Tập tới Strain 23 hôm nay." }));

  it("quyền đã rút hoặc không kiểm được: không gửi dữ liệu lần hai, trả lý do của lượt đầu, lượt vẫn tính", async () => {
    for (const mayContinue of [() => Promise.resolve(false), () => Promise.reject(new Error("mất kết nối DB"))]) {
      const complete = bad();
      const result = await writeInsight(inputOf(rules), clientOf(complete), undefined, mayContinue);
      expect(result).toMatchObject({ ok: false, reason: "unknown_number", refundable: false });
      expect(complete).toHaveBeenCalledTimes(1);
    }
  });

  it("còn quyền: viết lại đúng một lần", async () => {
    const complete = bad();
    const mayContinue = vi.fn(async () => true);
    await writeInsight(inputOf(rules), clientOf(complete), undefined, mayContinue);
    expect(complete).toHaveBeenCalledTimes(2);
    expect(mayContinue).toHaveBeenCalledTimes(1);
  });
});

describe("writeInsight: chỉ trả lượt khi hãng hỏng mà chưa sinh chữ", () => {
  const rules = fixtureMorningAdvice();
  const used = { inputTokens: 900, outputTokens: 120 };

  it.each([
    ["hãng quá tải", new AiProviderError("AI_UNAVAILABLE", 503), true, 0],
    ["khoá sai", new AiProviderError("AI_KEY_INVALID", 401), true, 0],
    ["câu trả lời bị cụt", new AiProviderError("AI_UNAVAILABLE", undefined, used), false, 120],
    ["mô hình từ chối", new AiProviderError("AI_REFUSED", undefined, { inputTokens: 900, outputTokens: 0 }), false, 0],
    ["quá hạn khi đang viết", new AiProviderError("AI_UNAVAILABLE", undefined, undefined, true), false, 0],
  ])("%s", async (_, error, refundable, outputTokens) => {
    const result = await writeInsight(inputOf(rules), clientOf(() => Promise.reject(error)));
    expect(result).toMatchObject({ ok: false, refundable, usage: { outputTokens } });
  });

  it("lượt đầu có chữ, lượt hai hãng hỏng: không trả lượt", async () => {
    const complete = vi
      .fn<() => Promise<unknown>>()
      .mockResolvedValueOnce(outputOf(rules, { text: "Tập tới Strain 23 hôm nay." }))
      .mockRejectedValueOnce(new AiProviderError("AI_UNAVAILABLE", 503));
    expect(await writeInsight(inputOf(rules), clientOf(complete))).toMatchObject({ reason: "AI_UNAVAILABLE", refundable: false });
  });
});

describe("dữ liệu gửi đi khi chưa cho đọc lịch sử", () => {
  const { lnHrv, restingHr, respiration } = FIXTURE_INPUT.baselines;
  const reading = (date: string, hrvMs: number, restingHrBpm: number, respirationBrpm: number, spo2SleepAvgPct: number) => ({
    date,
    hrvMs,
    restingHrBpm,
    respirationBrpm,
    spo2SleepAvgPct,
  });
  /** Các tình huống làm bản luật dẫn chuỗi ngày, tải, nợ ngủ, tuần. */
  const cases: [string, Partial<RecommendInput>][] = [
    ["ngày xanh", {}],
    ["tải cao", { load: { acwr: 1.62, band: "high" } }],
    ["tải thấp", { load: { acwr: 0.61, band: "decreasing" } }],
    ["chuỗi Strain cao", { strainLast7Days: [16.1, 17.2, 16.3, 17.4, 16.5, 17.6, 16.7] }],
    ["hồi phục vừa", { recovery: { value: 55, zone: "yellow" } }],
    ["hồi phục thấp", { recovery: { value: 21, zone: "red" } }],
    ["sắp ốm", { illnessSigns: true }],
    ["HRV thấp ba đêm", { recentReadings: [reading("2026-12-09", 41, 52, 15, 95), reading("2026-12-10", 39, 52, 15, 95), reading("2026-12-11", 37, 52, 15, 95)] }],
    ["nhịp nghỉ rất cao, SpO2 thấp", { recentReadings: [reading("2026-12-09", 61, 71, 19, 87), reading("2026-12-10", 61, 72, 19, 86), reading("2026-12-11", 61, 73, 19, 85)] }],
    ["chưa có số đêm qua", { recovery: null, sleepScore: null }],
  ];
  const HISTORY_WORDS =
    /hôm qua|(?<!cuối )tuần|→|nợ ngủ|độ đều|các đêm|ngày liền|đêm liền|liên tiếp|thường ngày|chuỗi|(?<!\p{L})tải(?!\p{L})|\d ngày|\d đêm|nền(?! hiếu khí)|thói quen có liên quan|sắp ốm/iu;

  const inputFor = (overrides: Partial<RecommendInput>, historyAllowed: boolean): InsightInput => ({
    ...inputOf(fixtureMorningAdvice({ ...FIXTURE_INPUT, baselines: { lnHrv, restingHr, respiration }, ...overrides })),
    day: [
      { label: "Hồi phục", value: 78, unit: "pct", display: "78%" },
      { label: "Strain hôm qua", value: 18.2, unit: "strain", display: "18,2" },
      { label: "Căng thẳng hôm qua", value: 47, unit: null, display: "47" },
      { label: "Nợ ngủ", value: 93, unit: "min", display: "1g33p" },
      { label: "Nền HRV", value: 55.4, unit: "ms", display: "55,4 ms" },
      { label: "Cường độ tuần", value: 144, unit: "min", display: "144/150 phút" },
    ],
    observations: ["Số bước hôm nay còn dưới mức thường ngày", "Hôm nay chưa có buổi tập nào được ghi"],
    historyAllowed,
  });

  it.each(cases)("%s: không chip, câu hay nhận xét nào dẫn các ngày trước", (_, overrides) => {
    expect(JSON.stringify(insightPayload(inputFor(overrides, true)).thamKhaoTuCongThuc)).toMatch(HISTORY_WORDS);
    const text = JSON.stringify({ ...insightPayload(inputFor(overrides, false)), khung: null });
    expect(text.match(HISTORY_WORDS)).toBeNull();
    for (const figure of ["18,2", "1g33p", "55,4", "144/150", "25/100"]) expect(text).not.toContain(figure);
  });

  it("số lịch sử cũng không nằm trong số được phép; điểm và số của hôm nay vẫn có", () => {
    const allowed = insightNumbers(inputFor({}, false));
    expect(allowed.has(18.2, "strain")).toBe(false);
    expect(allowed.has(55.4, "ms")).toBe(false);
    expect(allowed.has(144, "phút")).toBe(false);
    expect(allowed.has(78, "%")).toBe(true);
    const payload = insightPayload(inputFor({}, false)) as { thamKhaoTuCongThuc: { phan: { kind: string; dong: string[] }[]; so: string[] } };
    expect(payload.thamKhaoTuCongThuc.so).toContain("Hồi phục: 78%");
    expect(payload.thamKhaoTuCongThuc.phan.map((p) => p.kind)).toEqual(fixtureMorningAdvice().sections.map((s) => s.kind));
    expect(payload.thamKhaoTuCongThuc.phan.find((p) => p.kind === "training")!.dong.length).toBeGreaterThan(0);
  });

  it("cho đọc lịch sử: các số đó được gửi", () => {
    const text = JSON.stringify(insightPayload(inputFor({}, true)));
    for (const figure of ["18,2", "1g33p", "55,4", "144/150", "thường ngày"]) expect(text).toContain(figure);
  });
});

describe("giới hạn của riêng hôm nay", () => {
  const written = async (input: InsightInput, extra: object = {}) => {
    const result = await writeInsight(input, clientOf(async () => outputOf(input.rules, extra)));
    return result.ok ? "ok" : result.reason;
  };
  const withLimits = (limits: Partial<InsightInput["limits"]>, rules = fixtureMorningAdvice()): InsightInput => {
    const input = inputOf(rules);
    return { ...input, limits: { ...input.limits, ...limits } };
  };
  const walk = { ...WORKOUT, sport: "walking", zone: 1, minMinutes: 10, maxMinutes: 15, steps: [step({ activity: "walking", zone: 1, minutes: 15 })], reason: "Cơ thể cần nghỉ." };

  it("nhật ký ghi ốm: chỉ nhận đi bộ nhẹ hoặc nghỉ, báo cho mô hình, giữ câu mở đầu của luật", async () => {
    const input = withLimits({ sick: true });
    expect(insightPayload(input)).toMatchObject({ coDauHieuOm: true, gioiHanBuoiTap: { vungTimToiDa: 1 } });
    expect(await written(input)).toBe("unsafe");
    expect(await written(input, { workout: walk })).toBe("ok");
    expect(await written(input, { workout: { ...walk, rest: true, steps: [step({ activity: "running", zone: 1, minutes: 10 })] } })).toBe("unsafe");
  });

  it("Strain đã chạm trần của hồ sơ: chỉ còn giãn cơ hoặc nghỉ", async () => {
    const input = withLimits({ strainCapReached: true });
    expect(await written(input, { workout: walk })).toBe("unsafe");
    expect(await written(input, { workout: { ...walk, sport: "stretching", steps: [step({ activity: "stretching", zone: 1, minutes: 10 })] } })).toBe("ok");
  });

  it("khung tối không mang ghi chú nhưng hồ sơ vẫn được gửi và kiểm", async () => {
    const evening: DayAdvice = { ...fixtureMorningAdvice(), window: "evening", sections: [], safety: [], prescription: null };
    const input = withLimits({ profile: { ...DEFAULT_AGENT_PROFILE, pregnant: true } }, evening);
    expect((insightPayload(input).thamKhaoTuCongThuc as { anToan: string[] }).anToan).not.toHaveLength(0);
    expect(await written(input, { text: "Tối nay xông hơi cho dễ ngủ." })).toBe("unsafe");
  });

  it("lý do buổi tập nêu số đo bịa thì loại", async () => {
    expect(await written(inputOf(fixtureMorningAdvice()), { workout: { ...WORKOUT, reason: "Hồi phục 31% nên tập nhẹ." } })).toBe("unknown_number");
  });
});

describe("các bước của buổi tập", () => {
  const input = inputOf(fixtureMorningAdvice());
  const run = async (steps: object[], profile: Partial<typeof DEFAULT_AGENT_PROFILE> = {}, extra: object = {}) => {
    const limited = { ...input, limits: { ...input.limits, profile: { ...DEFAULT_AGENT_PROFILE, ...profile } } };
    const result = await writeInsight(limited, clientOf(async () => outputOf(input.rules, { workout: { ...WORKOUT, reason: "Buổi bền nhẹ.", ...extra, steps } })));
    return result.ok ? result.advice.insight!.workout!.steps : result.reason;
  };

  it("mã ghép câu từ số hiệp, số phút và nghỉ", async () => {
    expect(await run([step({ zone: 4, sets: 4, minutes: 4, restMinutes: 3 })], {}, { zone: 4 })).toEqual([
      "Phần chính: đạp xe 4 hiệp, mỗi hiệp 4 phút ở vùng 4, nghỉ 3 phút giữa các hiệp.",
    ]);
  });

  it.each<[string, object[], object]>([
    ["tổng các hiệp dài hơn buổi", [step({ sets: 5, minutes: 40 })], {}],
    ["nhiều bước cộng lại dài hơn buổi", [step({ minutes: 45 }), step({ minutes: 45 })], {}],
    ["vùng cao hơn vùng của buổi", [step({ zone: 5 })], {}],
    ["môn hồ sơ phải tránh", [step({ activity: "running" })], { injuries: [{ area: "knee", note: null }] }],
    ["tạ nặng khi mang thai", [step({ activity: "strength_training", minutes: 0, reps: 3, sets: 5 })], { pregnant: true }],
    ["không có bước nào", [], {}],
  ])("%s: loại", async (_name, steps, profile) => {
    expect(await run(steps, profile)).toBe("unsafe");
  });

  it.each(["Giữ nhịp tim 165 nhịp/phút", "HRV của bạn là 82 ms", "Đạp tới Strain 18", "Đạp tới khi kiệt sức", "Uống melatonin trước"])(
    "cách làm không đạt thì chỉ bỏ chữ đó: %s",
    async (cue) => {
      expect(await run([step({ cue })])).toEqual(["Phần chính: đạp xe 20 phút ở vùng 2."]);
    },
  );

  it("nghỉ 90 giây, hiệp 30 giây và vùng 0 của bài sức mạnh đều dùng được", async () => {
    expect(
      await run([
        step({ sets: 6, minutes: 0.5, restMinutes: 1.5 }),
        step({ activity: "strength_training", zone: 0, minutes: 0, reps: 10, sets: 3, restMinutes: 1.5, cue: "Hít đất" }),
      ]),
    ).toEqual([
      "Phần chính: đạp xe 6 hiệp, mỗi hiệp 30 giây ở vùng 2, nghỉ 90 giây giữa các hiệp.",
      expect.stringMatching(/3 hiệp, mỗi hiệp 10 lần, nghỉ 90 giây giữa các hiệp\. Hít đất\.$/u),
    ]);
  });

  it("AI cho nghỉ: đi bộ 30 phút và giãn cơ 10 phút được nhận, đi bộ 90 phút thì không", async () => {
    const walk = step({ activity: "walking", zone: 1, minutes: 30 });
    expect(await run([walk, step({ activity: "stretching", zone: 0, minutes: 10 })], {}, { rest: true })).toEqual(["Đi bộ 30 phút ở vùng 1.", "Giãn cơ 10 phút."]);
    expect(await run([{ ...walk, minutes: 90 }], {}, { rest: true })).toBe("unsafe");
  });

  it("thừa việc nên làm hay lưu ý thì giữ phần đầu, không mất cả bản", async () => {
    const output = outputOf(input.rules, { actions: Array.from({ length: 6 }, () => "Ra nắng buổi sáng."), warnings: Array.from({ length: 5 }, () => "Dừng nếu đau ngực.") });
    const result = await writeInsight(input, clientOf(async () => output));
    expect(result.ok && [result.advice.insight?.actions.length, result.advice.insight?.warnings?.length]).toEqual([4, 3]);
  });

  it("việc nên làm và lưu ý không đạt thì bỏ riêng dòng đó", async () => {
    const output = outputOf(input.rules, { actions: ["Uống melatonin trước khi ngủ.", "Ra nắng 10 phút buổi sáng."], warnings: ["Cứ tập dù đau.", "Dừng nếu đau ngực."] });
    const result = await writeInsight(input, clientOf(async () => output));
    if (!result.ok) throw new Error(result.reason);
    expect(result.advice.insight).toMatchObject({ actions: ["Ra nắng 10 phút buổi sáng."], warnings: ["Dừng nếu đau ngực."] });
  });
});
