import { todayLearningFixture, todayProvisionalFixture, todayReadyFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it } from "vitest";
import { ringLabel, todayScoreStates } from "./today-score-states";

describe("ringLabel Hồi phục", () => {
  it.each([
    [0, "Cần nghỉ ngơi"],
    [33, "Cần nghỉ ngơi"],
    [34, "Hồi phục vừa"],
    [66, "Hồi phục vừa"],
    [67, "Hồi phục tốt"],
    [100, "Hồi phục tốt"],
    [66.5, "Hồi phục tốt"],
  ])("%s là '%s'", (value, label) => {
    expect(ringLabel("recovery", value)).toBe(label);
  });
});

describe("ringLabel Strain", () => {
  it.each([
    [5.9, "Ít vận động"],
    [6, "Nhẹ"],
    [10, "Vừa"],
    [14, "Cao"],
    [18, "Rất cao"],
  ])("%s là '%s'", (value, label) => {
    expect(ringLabel("strain", value)).toBe(label);
  });

  it("null hoặc undefined trả null, vòng hiện '—'", () => {
    expect(ringLabel("strain", null)).toBeNull();
    expect(ringLabel("recovery", undefined)).toBeNull();
  });
});

describe("todayScoreStates: màn Hôm nay chỉ có có số hoặc chưa có số", () => {
  it("có số thì full và không mang lý do hay trạng thái hiệu chỉnh", () => {
    expect(todayScoreStates(todayReadyFixture)).toEqual({ recovery: { kind: "full" }, strain: { kind: "full" } });
  });

  it("đang học nền: Hồi phục chưa có số là unscored không lý do, không phải learning", () => {
    expect(todayScoreStates(todayLearningFixture).recovery).toEqual({ kind: "unscored", reasons: [] });
  });

  it("nền tạm tính và cờ chất lượng không tạo trạng thái provisional hay độ tin cậy thấp", () => {
    const today = {
      scores: {
        ...todayProvisionalFixture.scores,
        recovery: { value: 58, zone: "yellow" as const, flags: ["low_wear_coverage" as const] },
        strain: { value: 9.5, flags: ["activities_only" as const] },
      },
    };
    expect(todayScoreStates(today)).toEqual({ recovery: { kind: "full" }, strain: { kind: "full" } });
  });

  it("thiếu HRV: chưa có số nhưng không nêu lý do", () => {
    const today = {
      scores: { ...todayReadyFixture.scores, recovery: { value: null, zone: null, flags: ["missing_hrv" as const] } },
    };
    expect(todayScoreStates(today).recovery).toEqual({ kind: "unscored", reasons: [] });
  });
});
