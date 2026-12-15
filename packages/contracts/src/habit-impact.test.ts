import { describe, expect, it } from "vitest";
import { HabitMetricImpactSchema } from "./habit-impact.js";

describe("habit-impact: kết quả một chỉ số", () => {
  it("insufficient không được mang delta", () => {
    const base = { status: "insufficient", withCount: 4, withoutCount: 21, unit: "ms" };
    expect(HabitMetricImpactSchema.safeParse(base).success).toBe(true);
    expect(HabitMetricImpactSchema.safeParse({ ...base, delta: -9 }).success).toBe(false);
  });
  it.todo("clear với delta −9 ms, ci95 [−13,2; −4,8], 7 lần có và 21 lần không được nhận");
  it.todo("clear có ci95 chứa 0 bị từ chối");
  it.todo("clear có cận dưới lớn hơn cận trên bị từ chối");
  it.todo("unclear không được mang delta hay ci95");
  it.todo("biên: đúng 5/5 mẫu thì không được là insufficient");
  it.todo("4 mẫu nhóm có mà status unclear hoặc clear thì bị từ chối");
});

describe("habit-impact: một thói quen", () => {
  it.todo("HRV đơn vị point thay vì ms bị từ chối");
  it.todo("clear Hồi phục |delta| 2 (dưới ngưỡng 5) bị từ chối");
  it.todo("có sentence mà không chỉ số nào clear thì bị từ chối; có clear mà sentence null cũng bị từ chối");
  it.todo("số mẫu của chỉ số lớn hơn số ngày của nhóm bị từ chối");
  it.todo("kind scale hoặc note bị từ chối");
});

describe("habit-impact: phản hồi danh sách", () => {
  it.todo("windowDays khác 90 bị từ chối");
  it.todo("from sau to bị từ chối");
  it.todo("danh sách rỗng khi chưa có nhật ký vẫn hợp lệ");
});
