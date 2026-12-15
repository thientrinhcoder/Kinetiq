import { DEFAULT_AGENT_PROFILE, TrainingPrescriptionSchema, type AgentProfile } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { prescribeTraining, type PrescribeTrainingInput } from "./prescription.js";
import { applySafety, type SafetyProfile } from "./safety.js";

// Lớp lọc an toàn theo hồ sơ (Spec §10.9): nhiều quy tắc cùng áp thì lấy giới hạn chặt nhất.
const input = (over: Partial<PrescribeTrainingInput> = {}): PrescribeTrainingInput => ({
  driver: "recovery_green",
  recoveryZone: "green",
  target: { min: 12.4, max: 15.4 },
  topSport28d: "running",
  hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: [100, 120, 140, 160, 175] },
  window: "morning",
  ...over,
});
const ZONES = input().hrZones;
const profile = (over: Partial<AgentProfile> = {}): SafetyProfile => ({ ...DEFAULT_AGENT_PROFILE, ...over });
const green = prescribeTraining(input())!;
const yellow = prescribeTraining(input({ driver: "recovery_yellow", recoveryZone: "yellow", target: { min: 8.5, max: 11.5 }, topSport28d: "cycling" }))!;

describe("applySafety: hồ sơ trống", () => {
  it("không đổi gì, không quy tắc, không dòng thêm", () => {
    expect(applySafety(green, profile(), 35, ZONES)).toEqual({ prescription: green, applied: [], extraLines: [], skipped: [] });
  });
});

describe("applySafety: từng quy tắc", () => {
  it("beta_blocker: không còn bpm, vùng 2 thành RPE 3–4 và nói chuyện được", () => {
    const r = applySafety(yellow, profile({ hrMedication: "beta_blocker" }), 50, ZONES);
    expect(r.prescription.intensity).toEqual({ mode: "rpe", zone: 2, rpe: { min: 3, max: 4 }, talkTest: true });
    expect(JSON.stringify(r.prescription)).not.toContain("bpm");
    expect(r.prescription.label).toBe("Đạp xe 30–45 phút ở mức gắng sức 3–4/10 (vẫn nói chuyện được thành câu)");
    expect(r.applied.map((a) => a.code)).toEqual(["hr_medication"]);
  });

  it("hypertension: vùng 4 thành vùng 3, trần Strain 12, thêm dòng hỏi bác sĩ", () => {
    const r = applySafety(green, profile({ conditions: ["hypertension"] }), 50, ZONES);
    expect(r.prescription.intensity).toEqual({ mode: "hr", zone: 3, bpm: { min: 140, max: 160 } });
    expect(r.prescription.targetStrain).toEqual({ min: null, max: 12 });
    expect(r.applied.map((a) => a.code)).toEqual(["condition_cardio"]);
    expect(r.extraLines.some((l) => l.text.includes("hỏi bác sĩ trước khi tăng cường độ"))).toBe(true);
  });

  it("thai kỳ: trần Strain 10, không sức mạnh nặng (đổi sang đi bộ nhanh vùng 3)", () => {
    const strength = prescribeTraining(input({ topSport28d: "strength_training" }))!;
    const r = applySafety(strength, profile({ pregnant: true }), 30, ZONES);
    expect(r.prescription.targetStrain).toEqual({ min: null, max: 10 });
    expect(r.prescription.sport).toBe("walking");
    expect(r.prescription.intensity.zone).toBe(3);
    expect(r.prescription.label.startsWith("Đi bộ nhanh")).toBe(true);
  });

  it("dưới 18 tuổi: targetStrain = null", () => {
    const r = applySafety(green, profile(), 16, ZONES);
    expect(r.prescription.targetStrain).toBeNull();
    expect(r.applied.map((a) => a.code)).toEqual(["under_18"]);
  });

  it("chấn thương đầu gối khi môn là chạy bộ: đổi sang đạp xe, kèm 'dừng nếu đau tăng'", () => {
    const r = applySafety(green, profile({ injuries: [{ area: "knee", note: "đầu gối phải" }] }), 40, ZONES);
    expect(r.prescription.sport).toBe("cycling");
    expect(r.prescription.label.startsWith("Đạp xe 45–60 phút vùng 4")).toBe(true);
    expect(r.applied.map((a) => a.code)).toEqual(["injury_knee"]);
    expect(r.extraLines).toContainEqual({ kind: "training", text: "Đầu gối đang đau: đổi chạy bộ thành đạp xe; dừng nếu đau tăng" });
  });

  it.todo("cổ chân khi môn là bóng đá: đổi sang đạp xe");
  it.todo("lưng dưới: sức mạnh nặng đổi sang đi bộ nhanh; sức mạnh nhẹ (dải vàng) giữ nguyên");
  it.todo("vai hoặc cổ tay: bơi đổi sang đạp xe, sức mạnh (kể cả nhẹ) đổi sang đi bộ");
  it.todo("chấn thương vùng khác: không đổi môn, chỉ thêm 'dừng nếu đau tăng'");
  it.todo("tiểu đường: giữ buổi tập, thêm dòng dinh dưỡng mang đồ ăn có đường nhanh");
  it.todo("hen: vùng 5 hạ xuống vùng 4, thêm dòng khởi động 10–15 phút");
  it.todo("other_rate_control và unspecified cũng đổi sang RPE");
});

describe("applySafety: nhiều quy tắc cùng áp", () => {
  it("tăng huyết áp và thai kỳ: lấy trần Strain thấp hơn (10)", () => {
    const r = applySafety(green, profile({ conditions: ["hypertension"], pregnant: true }), 30, ZONES);
    expect(r.prescription.targetStrain?.max).toBe(10);
    expect(r.applied.map((a) => a.code)).toEqual(["condition_cardio", "pregnancy"]);
  });

  it("thuốc nhịp tim và tăng huyết áp: vùng 3 theo RPE 5–6, không nói chuyện được", () => {
    const r = applySafety(green, profile({ hrMedication: "beta_blocker", conditions: ["cardiovascular"] }), 60, ZONES);
    expect(r.prescription.intensity).toEqual({ mode: "rpe", zone: 3, rpe: { min: 5, max: 6 }, talkTest: false });
    expect(TrainingPrescriptionSchema.safeParse(r.prescription).success).toBe(true);
  });

  it.todo("hen và tăng huyết áp: trần vùng 3 (chặt hơn trần vùng 4 của hen)");
  it.todo("khung training: trần Strain mới thấp hơn strainSoFar thì đổi sang giãn cơ 10 phút");
  it.todo("hai chấn thương cùng vùng chỉ ghi một mã và một dòng");
});

describe("applySafety: lỗi", () => {
  it("injuries có vùng lạ thì bỏ qua và ghi skipped", () => {
    const bad = { ...profile(), injuries: [{ area: "elbow", note: null }] } as unknown as SafetyProfile;
    const r = applySafety(green, bad, 30, ZONES);
    expect(r.prescription).toEqual(green);
    expect(r.applied).toEqual([]);
    expect(r.skipped).toEqual([{ rule: "injury_elbow", reason: "Vùng chấn thương không có trong danh mục" }]);
  });

  it.todo("bệnh nền lạ thì bỏ qua và ghi skipped");
  it.todo("hrMedication lạ thì coi như có thuốc (an toàn hơn) và đổi sang RPE");
  it.todo("tuổi null: không áp quy tắc dưới 18");
  it.todo("tuổi âm hoặc không hữu hạn: ném RangeError");
});

describe("capStrainTarget", () => {
  it.todo("không bệnh tim mạch, không thai kỳ: giữ nguyên mục tiêu, làm tròn một chữ số");
  it.todo("cận dưới vượt trần: bỏ cận dưới, chỉ còn tối đa bằng trần (không có khoảng 10,0–10,0)");
  it.todo("cận dưới bằng trần sau làm tròn: cũng chỉ còn một giá trị");
  it.todo("tim mạch và thai kỳ cùng áp: lấy trần chặt nhất 10");
  it.todo("mục tiêu null: trả null");
});
