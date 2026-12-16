import type { Profile } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import {
  buildProfileRows,
  defaultSleepNeedMin,
  describeSleepNeed,
  formatMeasure,
  formatSmoking,
  needsBirthYearOrSex,
  savedProfileMessage,
} from "./health-profile-copy";

const YEAR = 2026;

const empty: Profile = {
  birthYear: null,
  sex: "unspecified",
  sleepNeedBaseMin: null,
  heightCm: null,
  smokingStatus: "unspecified",
  smokingQuitYear: null,
  weeklyIntensityGoalMin: null,
  trainingGoal: "maintain",
  morningTime: "06:25",
};

describe("defaultSleepNeedMin", () => {
  it("14–17 tuổi 8g30p, 18–64 tuổi 7g30p, từ 65 tuổi 7g, theo năm hiện tại", () => {
    expect(defaultSleepNeedMin(2012, YEAR)).toBe(510);
    expect(defaultSleepNeedMin(2009, YEAR)).toBe(510);
    expect(defaultSleepNeedMin(2008, YEAR)).toBe(450);
    expect(defaultSleepNeedMin(1988, YEAR)).toBe(450);
    expect(defaultSleepNeedMin(1962, YEAR)).toBe(450);
    expect(defaultSleepNeedMin(1961, YEAR)).toBe(420);
  });

  it("chưa có năm sinh dùng 7g30p", () => {
    expect(defaultSleepNeedMin(null, YEAR)).toBe(450);
  });
});

describe("describeSleepNeed", () => {
  it("bốn trường hợp của đặc tả", () => {
    expect(describeSleepNeed({ birthYear: 1988, sleepNeedBaseMin: 480 }, YEAR)).toEqual({
      value: "8g00p",
      origin: "Bạn tự chỉnh.",
    });
    expect(describeSleepNeed({ birthYear: 1988, sleepNeedBaseMin: null }, YEAR)).toEqual({
      value: "7g30p",
      origin: "Mặc định theo tuổi.",
    });
    expect(describeSleepNeed({ birthYear: 1950, sleepNeedBaseMin: null }, YEAR)).toEqual({
      value: "7g00p",
      origin: "Mặc định theo tuổi.",
    });
    expect(describeSleepNeed({ birthYear: null, sleepNeedBaseMin: null }, YEAR)).toEqual({
      value: "7g30p",
      origin: "Mặc định vì chưa có năm sinh.",
    });
  });
});

describe("formatMeasure", () => {
  it("bỏ ',0' và giữ tối đa một chữ số thập phân", () => {
    expect(formatMeasure(68, "kg")).toBe("68 kg");
    expect(formatMeasure(68.5, "kg")).toBe("68,5 kg");
    expect(formatMeasure(68.04, "kg")).toBe("68 kg");
    expect(formatMeasure(172, "cm")).toBe("172 cm");
  });
});

describe("formatSmoking", () => {
  it("bốn trạng thái và năm bỏ thuốc", () => {
    expect(formatSmoking("never", null)).toBe("Chưa từng hút");
    expect(formatSmoking("current", null)).toBe("Đang hút");
    expect(formatSmoking("former", 2019)).toBe("Đã bỏ từ 2019");
    expect(formatSmoking("former", null)).toBe("Đã bỏ");
    expect(formatSmoking("unspecified", null)).toBeNull();
  });
});

describe("buildProfileRows", () => {
  it("hồ sơ trống: tám dòng đúng thứ tự, giá trị trống là null, nhu cầu ngủ và ba mục tiêu vẫn có số", () => {
    const rows = buildProfileRows(empty, YEAR);
    expect(rows.map((row) => row.label)).toEqual([
      "Năm sinh",
      "Giới tính",
      "Chiều cao",
      "Nhu cầu ngủ",
      "Hút thuốc",
      "Mục tiêu phút vận động mỗi tuần",
      "Mục tiêu thể lực",
      "Giờ đồng bộ và khuyến nghị buổi sáng",
    ]);
    expect(rows.map((row) => row.value)).toEqual([null, null, null, "7g30p", null, "150 phút", "Duy trì", "06:25"]);
    expect(rows[3]?.explanation).toBe(
      "Mặc định vì chưa có năm sinh. Dùng để chấm điểm Giấc ngủ và gợi ý giờ đi ngủ.",
    );
  });

  it("hồ sơ đầy đủ hiện giá trị theo đặc tả", () => {
    const rows = buildProfileRows(
      {
        birthYear: 1988,
        sex: "female",
        sleepNeedBaseMin: null,
        heightCm: 172,
        smokingStatus: "former",
        smokingQuitYear: 2019,
        weeklyIntensityGoalMin: null,
        trainingGoal: "maintain",
        morningTime: "06:25",
      },
      YEAR,
    );
    expect(rows.map((row) => row.value)).toEqual([
      "1988",
      "Nữ",
      "172 cm",
      "7g30p",
      "Đã bỏ từ 2019",
      "150 phút",
      "Duy trì",
      "06:25",
    ]);
    expect(rows[3]?.explanation.startsWith("Mặc định theo tuổi. ")).toBe(true);
    expect(rows[5]?.label).toBe("Mục tiêu phút vận động mỗi tuần");
    expect(rows[5]?.explanation.startsWith("Mặc định theo mức tối thiểu của WHO. ")).toBe(true);
    expect(rows[6]?.explanation).toBe("Đủ phút vùng tim 2+ và 2 buổi sức mạnh mỗi tuần (chuẩn WHO).");
    expect(rows[7]?.label).toBe("Giờ đồng bộ và khuyến nghị buổi sáng");
  });

  it("mục tiêu tự đặt 1.200 phút, Biohacking, 06:40", () => {
    const rows = buildProfileRows({ ...empty, weeklyIntensityGoalMin: 1200, trainingGoal: "biohack", morningTime: "06:40" }, YEAR);
    expect(rows.slice(5).map((row) => row.value)).toEqual(["1.200 phút", "Biohacking", "06:40"]);
    expect(rows[5]?.explanation.startsWith("Bạn tự đặt. ")).toBe(true);
    expect(rows[6]?.explanation).toBe(
      "Liều tập vì tuổi thọ: 180 phút vùng 2, 1 buổi VO2max 4 × 4, 2 buổi sức mạnh, không tập nặng sát giờ ngủ.",
    );
  });

  it("Tăng cường nói phân cực 80/20 và tăng tải dần", () => {
    const rows = buildProfileRows({ ...empty, trainingGoal: "improve" }, YEAR);
    expect(rows[6]?.explanation).toBe("Phân cực 80/20: nền vùng 2, buổi vùng 4–5, tăng tải dần.");
  });
});

describe("needsBirthYearOrSex", () => {
  it("nhắc khi thiếu năm sinh hoặc giới tính, đủ cả hai thì không", () => {
    expect(needsBirthYearOrSex({ birthYear: null, sex: "male" })).toBe(true);
    expect(needsBirthYearOrSex({ birthYear: 1988, sex: "unspecified" })).toBe(true);
    expect(needsBirthYearOrSex({ birthYear: 1988, sex: "female" })).toBe(false);
  });
});

describe("savedProfileMessage", () => {
  it("nhắc tính lại điểm chỉ khi trường ảnh hưởng điểm đã đổi", () => {
    expect(savedProfileMessage(true)).toBe(
      "Đã lưu hồ sơ sức khoẻ. Kinetiq đang tính lại điểm 28 ngày gần nhất, có thể mất vài phút.",
    );
    expect(savedProfileMessage(false)).toBe("Đã lưu hồ sơ sức khoẻ.");
  });
});
