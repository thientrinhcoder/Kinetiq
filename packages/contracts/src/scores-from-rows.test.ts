import { describe, expect, it } from "vitest";
import {
  scoreDayCappedFixture,
  scoreDayMissingHrvFixture,
  scoreDayReadyFixture,
  scoreRowsMissingHrvFixture,
  scoreRowsReadyFixture,
} from "./fixtures/scores.js";
import {
  StoredRecoveryComponentsSchema,
  StoredSleepComponentsSchema,
  StoredStrainComponentsSchema,
  scoreDayFromRows,
  type ScoreRow,
} from "./scores.js";

const FULL = { stage: "full", daysCollected: 14, daysRequired: 14 } as const;
const LEARNING = { stage: "learning", daysCollected: 3, daysRequired: 14 } as const;

function rowOf(kind: ScoreRow["kind"]): ScoreRow {
  const row = scoreRowsReadyFixture.find((candidate) => candidate.kind === kind);
  if (!row) throw new Error(`fixture thiếu dòng ${kind}`);
  return row;
}

describe("Stored…ComponentsSchema", () => {
  it("dòng mẫu của cả ba loại đúng schema lưu, không chứa value và confidence", () => {
    expect(StoredRecoveryComponentsSchema.safeParse(rowOf("recovery").components).success).toBe(true);
    expect(StoredSleepComponentsSchema.safeParse(rowOf("sleep").components).success).toBe(true);
    expect(StoredStrainComponentsSchema.safeParse(rowOf("strain").components).success).toBe(true);
    for (const row of scoreRowsReadyFixture) {
      expect(row.components).not.toHaveProperty("value");
      expect(row.components).not.toHaveProperty("confidence");
    }
  });

  it("dòng recovery lưu đúng { band, cap, components, flags }", () => {
    expect(Object.keys(rowOf("recovery").components as object).sort()).toEqual(["band", "cap", "components", "flags"]);
  });
});

describe("scoreDayFromRows", () => {
  it("ghép ba dòng mẫu lại đúng scoreDayReadyFixture (Hồi phục 75,7, Giấc ngủ 86,4, Strain 11,05)", () => {
    expect(scoreDayFromRows("2026-12-01", scoreRowsReadyFixture, FULL)).toEqual(scoreDayReadyFixture);
  });

  it("thứ tự dòng không ảnh hưởng kết quả", () => {
    expect(scoreDayFromRows("2026-12-01", [...scoreRowsReadyFixture].reverse(), FULL)).toEqual(scoreDayReadyFixture);
  });

  it("dòng recovery có trần an toàn giữ value 40, cap 40 và cờ cap_illness_signs", () => {
    const { value, confidence, ...components } = scoreDayCappedFixture.recovery;
    const capped: ScoreRow = { kind: "recovery", value: value ?? 0, confidence: confidence ?? "full", algoVersion: "1.1.0", components };
    const rows = [capped, rowOf("sleep"), { ...rowOf("strain"), components: { ...(rowOf("strain").components as object), target: scoreDayCappedFixture.strain.target } }];
    expect(scoreDayFromRows("2026-12-01", rows, FULL)).toEqual(scoreDayCappedFixture);
  });

  it("thiếu dòng recovery thì Hồi phục null, không thành phần, Giấc ngủ và Strain vẫn có điểm", () => {
    const day = scoreDayFromRows("2026-12-01", [rowOf("sleep"), rowOf("strain")], FULL);
    expect(day.recovery).toEqual({ ...scoreDayMissingHrvFixture.recovery, flags: [] });
    expect(day.sleep.value).toBe(86.4);
    expect(day.strain.value).toBe(11.05);
  });

  it("không có dòng nào: ba điểm null, dùng phiên bản mặc định và calibration truyền vào", () => {
    const day = scoreDayFromRows("2026-12-05", [], LEARNING, "1.1.0");
    expect(day.date).toBe("2026-12-05");
    expect(day.algoVersion).toBe("1.1.0");
    expect(day.calibration).toEqual(LEARNING);
    expect([day.recovery.value, day.sleep.value, day.strain.value]).toEqual([null, null, null]);
    expect(day.sleep.bedtime).toBeNull();
    expect(day.strain.activities).toEqual([]);
  });

  it("phiên bản của kết quả lấy từ dòng, không lấy phiên bản mặc định", () => {
    const rows = scoreRowsReadyFixture.map((row) => ({ ...row, algoVersion: "1.0.0" }));
    expect(scoreDayFromRows("2026-12-01", rows, FULL, "1.1.0").algoVersion).toBe("1.0.0");
  });

  it("lỗi: các dòng lệch phiên bản", () => {
    const rows = [rowOf("recovery"), { ...rowOf("sleep"), algoVersion: "1.0.0" }];
    expect(() => scoreDayFromRows("2026-12-01", rows, FULL)).toThrow(/lệch phiên bản/);
  });

  it("lỗi: trùng hai dòng cùng loại", () => {
    expect(() => scoreDayFromRows("2026-12-01", [rowOf("sleep"), rowOf("sleep")], FULL)).toThrow(/trùng dòng sleep/);
  });

  it("lỗi: không có dòng và không có phiên bản mặc định", () => {
    expect(() => scoreDayFromRows("2026-12-01", [], LEARNING)).toThrow(/phiên bản mặc định/);
  });

  it("lỗi: components sai dạng (thiếu band) hoặc rỗng {}", () => {
    const broken = { ...rowOf("recovery"), components: { cap: null, components: [], flags: [] } };
    expect(() => scoreDayFromRows("2026-12-01", [broken], FULL)).toThrow();
    expect(() => scoreDayFromRows("2026-12-01", [{ ...rowOf("strain"), components: {} }], FULL)).toThrow();
  });

  it("lỗi: value ngoài miền (Strain 22) bị ScoreDaySchema từ chối", () => {
    expect(() => scoreDayFromRows("2026-12-01", [{ ...rowOf("strain"), value: 22 }], FULL)).toThrow();
  });

  it("dòng recovery value null, confidence null, cờ missing_hrv ghép đúng scoreDayMissingHrvFixture", () => {
    expect(scoreRowsMissingHrvFixture.find((row) => row.kind === "recovery")).toMatchObject({
      value: null,
      confidence: null,
    });
    expect(scoreDayFromRows("2026-12-01", scoreRowsMissingHrvFixture, FULL)).toEqual(scoreDayMissingHrvFixture);
  });

  it.todo("bình thường: dòng sleep, strain có confidence null (nền đang học) vẫn ghép được, giữ nguyên value");
  it.todo("biên: dòng recovery null có cờ main_sleep_too_short hoặc no_main_sleep ghép thành Hồi phục null kèm đúng cờ");
  it.todo("lỗi: dòng recovery value null mà components sai dạng vẫn bị từ chối");
});
