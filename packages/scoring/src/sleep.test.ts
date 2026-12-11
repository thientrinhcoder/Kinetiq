import { describe, expect, it } from "vitest";
import { TEST_TOLERANCE } from "./params/v1.js";
import { bedtime, circularMeanMinutes, formatHoursMinutes, scoreSleep, sleepNeed } from "./sleep.js";
import type { NightInput, ProfileInput } from "./types.js";

/** Thời điểm giờ Việt Nam (UTC+7) dạng `YYYY-MM-DDTHH:mm`. */
const vn = (s: string) => new Date(`${s}:00+07:00`);

/** Người dùng mẫu §13: nam, 38 tuổi vào năm 2026. */
const profile: ProfileInput = {
  birthYear: 1988,
  sex: "male",
  sleepNeedBaseMin: null,
  hrMaxBpm: 184,
  hrZoneFloorsBpm: null,
};

/** Ba đêm trước thiếu 55, 20, 0 phút (đêm gần nhất trước). */
const previousNights = [
  { needMin: 450, asleepMin: 395 },
  { needMin: 450, asleepMin: 430 },
  { needMin: 450, asleepMin: 460 },
];

/** Đêm 10→11/12/2026: ngủ 22:30–06:00, ngủ thực 7g12p (432 phút). */
const night: NightInput = {
  date: "2026-12-11",
  sleepStart: vn("2026-12-10T22:30"),
  sleepEnd: vn("2026-12-11T06:00"),
  asleepMin: 432,
  stageMin: { deep: 80, light: 220, rem: 100, awake: 28 },
  awakeCount: 3,
  hrvNightMs: 61,
  restingHrBpm: 53,
  respirationBrpm: 14.5,
  spo2SleepAvgPct: 96,
  napMin: 0,
  vendorSleepScore: 84,
};

describe("test vector Spec §13, Giấc ngủ", () => {
  const need = sleepNeed({ date: "2026-12-11", profile, strainYesterday: 14.2, previousNights, napMin: 0 });

  it("bù strain 4 × 4,2 = 16,8 phút", () => {
    expect(need.parts.strainBonusMin).toBeCloseTo(16.8, 9);
  });

  it("nợ ngủ 0,5·55 + 0,3·20 + 0,2·0 = 33,5 phút", () => {
    expect(need.parts.debtMin).toBeCloseTo(33.5, 9);
  });

  it("nhu cầu 450 + 16,8 + 33,5 = 500,3 phút, hiển thị 8g20p", () => {
    expect(need.parts.baseMin).toBe(450);
    expect(Math.abs(need.needMin - 500.3)).toBeLessThanOrEqual(TEST_TOLERANCE.minutes);
    expect(formatHoursMinutes(need.needMin)).toBe("8g20p");
  });

  it("ngủ thực 432 phút → Giấc ngủ 86,4, hiển thị 86%, dải Tối ưu", () => {
    const r = scoreSleep({ date: "2026-12-11", night, profile, strainYesterday: 14.2, previousNights, previousNightTimes: [] });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeCloseTo(86.35, 1);
    expect(Math.round(r.value!)).toBe(86);
    expect(r.band).toBe("optimal");
    expect(r.needParts).toEqual(need.parts);
    expect(r.flags).toEqual([]);
  });

  it("dậy mục tiêu 06:00 → giờ nên đi ngủ 21:25", () => {
    const t = bedtime({
      date: "2026-12-11",
      profile,
      expectedStrainToday: 14.2,
      previousNights,
      napMin: 0,
      alarm: "06:00",
      recentWakes: [],
    });
    expect(t).toBe("21:25");
  });
});

describe("circularMeanMinutes (Spec §5.3)", () => {
  it("23:50 và 00:10 cho 00:00, không phải 12:00", () => {
    const m = circularMeanMinutes([23 * 60 + 50, 10]);
    expect(m).not.toBeNull();
    // 0 và 1440 là cùng một giờ.
    expect(Math.min(m!, 1440 - m!)).toBeLessThan(1e-6);
  });
});

describe("Giấc ngủ, các ca khác", () => {
  it.todo("nền theo tuổi: 17 tuổi 510 phút, 18 tuổi 450, 64 tuổi 450, 65 tuổi 420");
  it.todo("nền người dùng tự chỉnh (sleepNeedBaseMin) thắng nền theo tuổi");
  it.todo("thiếu năm sinh và nền tự chỉnh: 450 phút kèm cờ default_profile_used");
  it.todo("bù strain tối đa 44 phút khi Strain hôm qua 21; không bù khi Strain ≤ 10 hoặc thiếu");
  it.todo("bù nợ ngủ tối đa 60 phút; đêm thiếu dữ liệu tính t = 0");
  it.todo("trừ ngủ trưa tối đa 90 phút: ngủ trưa 210 phút chỉ trừ 90");
  it.todo("điểm kẹp ở 100 khi ngủ thực vượt nhu cầu");
  it.todo("dải xếp trên số đã làm tròn: 84,6 hiển thị 85% vào Tối ưu; 69,5 hiển thị 70% vào Đủ");
  it.todo("không có giấc ngủ chính: value null, band null, cờ no_main_sleep, vẫn có nhu cầu");
  it.todo("hiệu quả ngủ = ngủ thực / (giờ dậy − giờ bắt đầu ngủ) × 100");
  it.todo("độ đều 100 khi giờ ngủ, giờ dậy trùng trung bình vòng tròn 7 đêm trước; 0 khi lệch ≥ 90 phút");
  it.todo("độ đều null khi chưa có đêm trước nào");
  it.todo("ngủ phục hồi = (sâu + REM) / ngủ thực × 100; null khi thiếu giai đoạn");
  it.todo("giờ nên đi ngủ dùng trung vị giờ dậy 7 ngày khi không đặt báo thức");
  it.todo("giờ nên đi ngủ null khi không có báo thức và không có giờ dậy nào");
  it.todo("components có đủ thành phần nhu cầu và chỉ số phụ cho phần Vì sao");
});
