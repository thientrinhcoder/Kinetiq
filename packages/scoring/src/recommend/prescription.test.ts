import { TrainingPrescriptionSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { prescribeTraining, remainingStrain, type PrescribeTrainingInput } from "./prescription.js";

// Kê buổi tập (Spec §10.2, nhịp/phút theo §8, Strain mục tiêu theo §6.5).
const GARMIN_FLOORS = [100, 120, 140, 160, 175] as const;
const base = (over: Partial<PrescribeTrainingInput> = {}): PrescribeTrainingInput => ({
  driver: "recovery_green",
  recoveryZone: "green",
  target: { min: 12.4, max: 15.4 },
  topSport28d: "running",
  hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: [...GARMIN_FLOORS] },
  window: "morning",
  ...over,
});

describe("prescribeTraining: ca thường", () => {
  it("xanh, ACWR 1,1, chạy bộ: vùng 4 theo vùng Garmin, có bpm, Strain mục tiêu giữ khoảng §6.5", () => {
    const p = prescribeTraining(base())!;
    expect(TrainingPrescriptionSchema.parse(p)).toEqual(p);
    expect(p.sport).toBe("running");
    expect(p.intensity).toEqual({ mode: "hr", zone: 4, bpm: { min: 160, max: 175 } });
    expect(p.targetStrain).toEqual({ min: 12.4, max: 15.4 });
    expect(p.label).toBe("Chạy bộ 45–60 phút vùng 4 (160–175 nhịp/phút)");
    expect(p.strainSoFar).toBeNull();
  });

  it("vàng: vùng 2, 30–45 phút", () => {
    const p = prescribeTraining(base({ driver: "recovery_yellow", recoveryZone: "yellow", target: { min: 8.5, max: 11.5 } }))!;
    expect(p.durationMin).toEqual({ min: 30, max: 45 });
    expect(p.intensity.zone).toBe(2);
  });

  it.todo("xanh tải cao: vùng 2 dài 60–75 phút, kèm 'thay vì cường độ cao'");
  it.todo("đỏ: đi bộ 30 phút vùng 1 kèm giãn cơ 15 phút, Strain mục tiêu chỉ có trần 10");
  it.todo("ốm hoặc cảnh báo §9: nghỉ hoàn toàn, đi bộ nhẹ 10–20 phút vùng 1 nếu muốn, trần 8");
  it.todo("chuỗi Strain cao: ngày nhẹ vùng 2, môn sức bền quen hoặc đi bộ");
  it.todo("môn quen là sức mạnh: dải xanh kê sức mạnh nặng, dải vàng kê sức mạnh nhẹ");
  it.todo("môn quen là bóng đá: buổi vùng 2 đổi sang đi bộ");
  it.todo("môn quen không có tên tiếng Việt: dải xanh kê 'buổi chất lượng theo môn quen' và giữ mã môn");
});

describe("prescribeTraining: biên", () => {
  it.todo("ACWR đúng 1,3 (driver recovery_green) vẫn được buổi chất lượng vùng 4");

  it("khung training khi strainSoFar ≥ trần mục tiêu: kê giãn cơ 10 phút vùng 1", () => {
    const p = prescribeTraining(base({ window: "training", strainSoFar: 15.4 }))!;
    expect(p.sport).toBeNull();
    expect(p.durationMin).toEqual({ min: 10, max: 10 });
    expect(p.intensity.zone).toBe(1);
    expect(p.strainSoFar).toBe(15.4);
    expect(p.label.startsWith("Giãn cơ 10 phút vùng 1")).toBe(true);
  });

  it.todo("khung training khi strainSoFar dưới trần: giữ buổi như buổi sáng, có strainSoFar");
  it.todo("khung morning bỏ qua strainSoFar (luôn null)");

  it("không có vùng Garmin: Karvonen với nhịp nghỉ 52, nhịp tối đa 188", () => {
    const p = prescribeTraining(base({ hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: null } }))!;
    // Vùng 4 = 80–90 % dự trữ: 52 + 0,8 × 136 = 160,8 → 161; 52 + 0,9 × 136 = 174,4 → 174.
    expect(p.intensity).toEqual({ mode: "hr", zone: 4, bpm: { min: 161, max: 174 } });
  });

  it.todo("không có vùng Garmin và thiếu nhịp nghỉ: dùng thang gắng sức RPE thay cho bpm");
  it.todo("remainingStrain: mục tiêu 15,4, đã đạt 9,2 thì còn 6,2; đã vượt thì 0");
});

describe("prescribeTraining: lỗi và bản lùi", () => {
  it("không có Hồi phục thì trả null để luồng gọi dùng bản lùi", () => {
    expect(prescribeTraining(base({ recoveryZone: null }))).toBeNull();
    expect(prescribeTraining(base({ driver: "none" }))).toBeNull();
  });

  it.todo("khung evening không kê bài: trả null");
  it.todo("strainSoFar ngoài 0–21 hoặc không hữu hạn: ném RangeError");
  it.todo("HRmax không hợp lệ: ném RangeError từ hrZones");

  it("remainingStrain trừ đúng và không âm", () => {
    expect(remainingStrain({ min: 12.4, max: 15.4 }, 9.2)).toBe(6.2);
    expect(remainingStrain({ min: null, max: 8 }, 9)).toBe(0);
  });
});

describe("prescribeTraining: dải xanh theo vùng của mục tiêu thể lực", () => {
  it("vùng 2: buổi vùng 2 dài 60–75 phút để xây nền", () => {
    const p = prescribeTraining(base({ focusZone: 2 }))!;
    expect(p.intensity).toEqual({ mode: "hr", zone: 2, bpm: { min: 120, max: 140 } });
    expect(p.durationMin).toEqual({ min: 60, max: 75 });
    expect(p.label).toBe("Chạy bộ 60–75 phút vùng 2 (120–140 nhịp/phút) để xây nền hiếu khí");
  });
  it("vùng 3: tempo 30–45 phút", () => {
    const p = prescribeTraining(base({ focusZone: 3 }))!;
    expect(p.intensity.zone).toBe(3);
    expect(p.label).toBe("Chạy bộ 30–45 phút vùng 3 (140–160 nhịp/phút), nhịp đều ở mức tempo");
  });
  it("vùng 4 hoặc chưa có vùng: buổi chất lượng vùng 4 như trước", () => {
    expect(prescribeTraining(base({ focusZone: 4 }))!.label).toBe("Chạy bộ 45–60 phút vùng 4 (160–175 nhịp/phút)");
    expect(prescribeTraining(base({ focusZone: null }))!.label).toBe("Chạy bộ 45–60 phút vùng 4 (160–175 nhịp/phút)");
  });
  it("vùng 5: 4 hiệp × 4 phút; môn quen là sức mạnh thì đạp xe", () => {
    const p = prescribeTraining(base({ focusZone: 5 }))!;
    expect(p.intensity.zone).toBe(5);
    expect(p.label).toBe("Chạy bộ 40–45 phút vùng 5 (175–188 nhịp/phút): khởi động 10 phút, 4 hiệp × 4 phút, nghỉ 3 phút vùng 1–2 giữa hiệp");
    expect(prescribeTraining(base({ focusZone: 5, topSport28d: "strength_training" }))!.sport).toBe("cycling");
  });
  it("Biohacking vùng 2: buổi vùng 2 liên tục 45–60 phút (đủ dài để là buổi vùng 2 dài của bảng kiểm)", () => {
    const p = prescribeTraining(base({ focusZone: 2, zoneGuidance: { goal: "biohack", reason: "base_deficit" } }))!;
    expect(p.durationMin).toEqual({ min: 45, max: 60 });
    expect(p.label).toBe("Chạy bộ 45–60 phút vùng 2 (120–140 nhịp/phút) để xây nền hiếu khí");
  });
  it("Tăng cường, tải thấp (build_load): vùng 2 dài hơn 75–90 phút để kéo tải lên", () => {
    const p = prescribeTraining(base({ focusZone: 2, zoneGuidance: { goal: "improve", reason: "build_load" } }))!;
    expect(p.durationMin).toEqual({ min: 75, max: 90 });
    expect(p.label).toBe("Chạy bộ 75–90 phút vùng 2 (120–140 nhịp/phút) để kéo tải tập lên dần");
  });
  it("Duy trì vùng 2 giữ buổi 60–75 phút như trước", () => {
    const p = prescribeTraining(base({ focusZone: 2, zoneGuidance: { goal: "maintain", reason: "base_deficit" } }))!;
    expect(p.durationMin).toEqual({ min: 60, max: 75 });
  });
  it("vùng của mục tiêu chỉ áp ở dải xanh: dải vàng vẫn vùng 2, 30–45 phút", () => {
    const p = prescribeTraining(base({ driver: "recovery_yellow", recoveryZone: "yellow", focusZone: 5 }))!;
    expect(p.intensity.zone).toBe(2);
    expect(p.durationMin).toEqual({ min: 30, max: 45 });
  });
  it("lỗi: vùng 0 hoặc 6 ném RangeError", () => {
    expect(() => prescribeTraining(base({ focusZone: 0 }))).toThrow(RangeError);
    expect(() => prescribeTraining(base({ focusZone: 6 }))).toThrow(RangeError);
  });
});
