import { describe, expect, it } from "vitest";
import {
  scoreDayLearningFixture,
  scoreDayLowConfidenceFixture,
  scoreDayLowRecoveryFixture,
  scoreDayReadyFixture,
} from "./fixtures/scores.js";
import { ProfileSchema, ScoreDaySchema, UpdateProfileRequestSchema } from "./scores.js";

describe("ScoreDaySchema", () => {
  it("nhận đủ bốn fixture theo test vector", () => {
    for (const f of [scoreDayReadyFixture, scoreDayLowRecoveryFixture, scoreDayLearningFixture, scoreDayLowConfidenceFixture]) {
      expect(ScoreDaySchema.safeParse(f).success).toBe(true);
    }
  });
  it.todo("từ chối algoVersion không theo semver");
  it.todo("từ chối Strain lớn hơn 21 và Hồi phục lớn hơn 100");
});

describe("ProfileSchema", () => {
  it("từ chối nền nhu cầu ngủ ngoài 390–570 phút", () => {
    expect(ProfileSchema.safeParse({ birthYear: 1988, sex: "male", sleepNeedBaseMin: 600 }).success).toBe(false);
  });
  it("PUT hồ sơ cần ít nhất một trường", () => {
    expect(UpdateProfileRequestSchema.safeParse({}).success).toBe(false);
  });
  it("từ chối năm sinh trong tương lai theo giờ Việt Nam", () => {
    const nextYear = new Date().getUTCFullYear() + 2;
    expect(ProfileSchema.safeParse({ birthYear: nextYear, sex: "male", sleepNeedBaseMin: null }).success).toBe(false);
  });
});

describe("ProfileSchema: cân nặng", () => {
  it.todo("nhận weightKg 68.5, null, và hai biên 30 và 250");
  it.todo("từ chối weightKg 29.9, 250.1 và chuỗi \"68\"");
  it.todo("UpdateProfileRequestSchema nhận thân chỉ có { weightKg: 70 } và coi { weightKg: undefined } là thân rỗng");
});
