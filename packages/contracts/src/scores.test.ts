import { describe, expect, it } from "vitest";
import {
  scoreDayLearningFixture,
  scoreDayLowConfidenceFixture,
  scoreDayLowRecoveryFixture,
  scoreDayReadyFixture,
} from "./fixtures/scores.js";
import {
  DEFAULT_MORNING_TIME,
  ProfileSchema,
  ScoreDaySchema,
  UpdateProfileRequestSchema,
  WEEKLY_INTENSITY_GOAL_RANGE,
} from "./scores.js";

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

describe("ProfileSchema: chiều cao và hút thuốc", () => {
  const base = {
    birthYear: 1988,
    sex: "male",
    sleepNeedBaseMin: null,
    weightKg: null,
    heightCm: 168,
    weeklyIntensityGoalMin: null,
    trainingGoal: "maintain",
    morningTime: "06:25",
  } as const;

  it("nhận người đã bỏ thuốc năm 2019", () => {
    expect(ProfileSchema.safeParse({ ...base, smokingStatus: "former", smokingQuitYear: 2019 }).success).toBe(true);
  });
  it("từ chối năm bỏ thuốc khi đang hút", () => {
    expect(ProfileSchema.safeParse({ ...base, smokingStatus: "current", smokingQuitYear: 2019 }).success).toBe(false);
  });
  it("từ chối năm bỏ thuốc trước năm sinh", () => {
    expect(ProfileSchema.safeParse({ ...base, smokingStatus: "former", smokingQuitYear: 1980 }).success).toBe(false);
  });
  it("PUT chỉ gửi năm bỏ thuốc thì để API kiểm trên hồ sơ sau khi gộp", () => {
    expect(UpdateProfileRequestSchema.safeParse({ smokingQuitYear: 2019 }).success).toBe(true);
  });
  it.todo("nhận heightCm 168, null và hai biên 100, 230; từ chối 99.9, 230.1 và chuỗi \"168\"");
  it.todo("nhận đủ bốn giá trị never, former, current, unspecified; từ chối \"quit\"");
  it.todo("PUT { smokingStatus: \"never\", smokingQuitYear: 2019 } bị từ chối ở path smokingQuitYear");
  it.todo("biên: năm bỏ thuốc bằng năm sinh được nhận; năm bỏ thuốc ở tương lai theo giờ Việt Nam bị từ chối");
});

describe("ProfileSchema: mục tiêu phút cường độ, mục tiêu thể lực và giờ buổi sáng", () => {
  const base = {
    birthYear: 1988,
    sex: "male",
    sleepNeedBaseMin: null,
    heightCm: 168,
    smokingStatus: "never",
    smokingQuitYear: null,
    weeklyIntensityGoalMin: 180,
    trainingGoal: "improve",
    morningTime: "06:25",
  } as const;

  it("nhận hồ sơ đủ ba trường mới, mục tiêu phút null là chưa đặt", () => {
    expect(ProfileSchema.safeParse(base).success).toBe(true);
    expect(ProfileSchema.safeParse({ ...base, weeklyIntensityGoalMin: null }).success).toBe(true);
  });
  it("mục tiêu phút nhận hai biên 30 và 1.500, từ chối 29, 1.501 và số lẻ", () => {
    expect(UpdateProfileRequestSchema.safeParse({ weeklyIntensityGoalMin: WEEKLY_INTENSITY_GOAL_RANGE.min }).success).toBe(true);
    expect(UpdateProfileRequestSchema.safeParse({ weeklyIntensityGoalMin: WEEKLY_INTENSITY_GOAL_RANGE.max }).success).toBe(true);
    expect(UpdateProfileRequestSchema.safeParse({ weeklyIntensityGoalMin: 29 }).success).toBe(false);
    expect(UpdateProfileRequestSchema.safeParse({ weeklyIntensityGoalMin: 1501 }).success).toBe(false);
    expect(UpdateProfileRequestSchema.safeParse({ weeklyIntensityGoalMin: 150.5 }).success).toBe(false);
  });
  it("mục tiêu thể lực chỉ nhận maintain, improve, biohack", () => {
    for (const goal of ["maintain", "improve", "biohack"]) {
      expect(UpdateProfileRequestSchema.safeParse({ trainingGoal: goal }).success).toBe(true);
    }
    expect(UpdateProfileRequestSchema.safeParse({ trainingGoal: "lose_weight" }).success).toBe(false);
  });
  it("giờ buổi sáng cần dạng HH:MM", () => {
    expect(UpdateProfileRequestSchema.safeParse({ morningTime: DEFAULT_MORNING_TIME }).success).toBe(true);
    expect(UpdateProfileRequestSchema.safeParse({ morningTime: "23:59" }).success).toBe(true);
    for (const bad of ["6:25", "24:00", "06:25:00", "06h25"]) {
      expect(UpdateProfileRequestSchema.safeParse({ morningTime: bad }).success).toBe(false);
    }
  });
});
