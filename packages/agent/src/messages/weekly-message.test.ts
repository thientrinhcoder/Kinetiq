import { describe, expect, it } from "vitest";
import { formatWeekRange, renderWeeklySummary, WEEKLY_MESSAGE_FOOTER, type WeeklyMessageInput } from "./weekly-message.js";

const summary: WeeklyMessageInput = {
  weekStart: "2026-12-07",
  weekEnd: "2026-12-13",
  generatedAt: "2026-12-13T21:00:00+07:00",
  averages: {
    recovery: { thisWeek: 72, lastWeek: 68 },
    sleep: { thisWeek: 81, lastWeek: null },
    hrv: { thisWeek: 58, lastWeek: 61 },
  },
  strainTotal: 12.4,
  intensityWeek: {
    weekStart: "2026-12-07",
    goalMin: 150,
    doneMin: 120,
    remainingMin: 30,
    zones: { z1: 42, z2: 70, z3: 30, z4: 15, z5: 5 },
  },
  zoneGuidance: {
    goal: "improve",
    targetPct: { easy: 80, tempo: 5, hard: 15 },
    actualPct: { easy: 69, tempo: 19, hard: 12 },
    focusZone: 2,
    reason: "base_deficit",
  },
  journalDaysFilled: 5,
  habits: [],
  alerts: [{ code: "hrv_low_streak", dates: ["2026-12-09", "2026-12-10"] }],
};

describe("renderWeeklySummary", () => {
  it("dựng tin theo mẫu thiết kế, số kiểu Việt Nam: 72%, 81 điểm, 58 ms, 12,4, 07/12–13/12/2026, dấu trừ U+2212", () => {
    expect(renderWeeklySummary(summary)).toBe(
      [
        "Tổng kết tuần 07/12–13/12/2026",
        "",
        "Hồi phục trung bình 72% (tuần trước 68%, +4)",
        "Giấc ngủ trung bình 81 điểm",
        "HRV trung bình 58 ms (tuần trước 61 ms, \u22123 ms)",
        "Tổng Strain 12,4",
        "Phút cường độ 120/150 (còn 30)",
        "Theo vùng tim: Z1 42 · Z2 70 · Z3 30 · Z4 15 · Z5 5 phút",
        "Tuần sau (mục tiêu Tăng cường): thêm buổi Z2; Z1–Z2 tuần này 69%, cần 80%",
        "Ngày đã ghi nhật ký: 5/7",
        "Thói quen: chưa có thói quen nào liên quan rõ",
        "Cảnh báo: Lưu ý HRV thấp hơn mức nền (09/12, 10/12)",
        "",
        WEEKLY_MESSAGE_FOOTER,
      ].join("\n"),
    );
  });

  it("tổng kết cũ không có phút cường độ, vùng tim hay lời khuyên vùng: ghi 'chưa có số', không có dòng vùng tim", () => {
    const { zoneGuidance: _drop, ...old } = summary;
    const text = renderWeeklySummary({ ...old, intensityWeek: null, alerts: [] });
    expect(text).toContain("Phút cường độ: tuần này chưa có số");
    expect(text).not.toContain("Theo vùng tim");
    expect(text).not.toContain("Tuần sau");
    expect(text).toContain("Cảnh báo: không có");
  });

  it("biên: tuần vắt qua năm ghi năm ở cả hai đầu", () => {
    expect(formatWeekRange("2026-12-28", "2027-01-03")).toBe("28/12/2026–03/01/2027");
  });

  it.todo("tuần chưa có số: 'Hồi phục trung bình: tuần này chưa có điểm', 'Tổng Strain: tuần này chưa có số'");
  it.todo("biên: hai tuần bằng nhau thì ghi 'bằng', không có +0");
  it.todo("phút cường độ đã đạt (remainingMin 0) thì ghi 'đã đạt mục tiêu tuần', không có số phút còn thiếu");
  it.todo("journalDaysFilled 0 thì ghi 'Ngày đã ghi nhật ký: 0/7'");
  it.todo("Strain nguyên vẫn ghi một chữ số thập phân: 64,0");
  it.todo("mã spo2_low, rhr_very_high mở đầu bằng 'Nên kiểm tra với bác sĩ:', không nêu tên bệnh");
  it.todo("hai thói quen nối trên cùng dòng 'Thói quen:', câu không chứa từ cấm nhân quả");
  it.todo("tin không có Markdown hay emoji");
});
