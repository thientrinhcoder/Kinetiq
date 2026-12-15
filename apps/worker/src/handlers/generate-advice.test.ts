import { describe, expect, it, vi } from "vitest";
import { generateAdviceKey } from "../queues.js";
import { morningAdviceDate, processGenerateAdviceJob, queueMorningAdvice, RecomputePendingError } from "./generate-advice.js";

const lookup = (state: string | null) => ({ getJobById: vi.fn(async () => (state === null ? null : { state })) }) as never;

describe("handler generate-advice", () => {
  it("lỗi: job thiếu userId hoặc ngày sai thì ném lỗi trước khi chạm DB", async () => {
    const db = {} as never;
    await expect(processGenerateAdviceJob(db, lookup(null), { date: "2026-12-12" }, null)).rejects.toThrow("thiếu userId");
    await expect(processGenerateAdviceJob(db, lookup(null), { userId: "u", date: "2026-02-30" }, null)).rejects.toThrow(TypeError);
    await expect(processGenerateAdviceJob(db, lookup(null), { userId: "u", date: "2026-12-12", afterJobId: " " }, null)).rejects.toThrow(
      "afterJobId",
    );
  });

  it("job tính điểm cùng lượt còn chạy: ném RecomputePendingError để pg-boss thử lại, không đọc DB", async () => {
    for (const state of ["created", "retry", "active"]) {
      await expect(
        processGenerateAdviceJob({} as never, lookup(state), { userId: "u", date: "2026-12-12", afterJobId: "j1" }, null),
      ).rejects.toBeInstanceOf(RecomputePendingError);
    }
  });

  it("khoá chống trùng mỗi người mỗi ngày một job", () => {
    expect(generateAdviceKey("u1", "2026-12-12")).toBe("u1:2026-12-12:morning");
    expect(() => generateAdviceKey("u1", "12/12/2026")).toThrow();
  });

  it.todo("job tính điểm đã completed hoặc failed hoặc bị xoá: vẫn sinh bản sáng từ điểm đang có");
  it.todo("chạy hai lần cùng ngày: một dòng recommendations, một dòng proactive_alerts mỗi mã");
  it.todo("không có ANTHROPIC_API_KEY: source rules, model null, không gọi mạng");
});

describe("morningAdviceDate", () => {
  it("lượt morning: ngày của tin là ngày của mốc + 15 phút", () => {
    expect(morningAdviceDate({ slot: "2026-12-12T06:15+07:00", runTrigger: "morning" }, null)).toBe("2026-12-12");
    // Tin 00:10 ngày 13/12 có mốc 23:55 ngày 12/12.
    expect(morningAdviceDate({ slot: "2026-12-12T23:55+07:00", runTrigger: "morning" }, null)).toBe("2026-12-13");
  });

  it("lượt mốc cố định trùng mốc trước tin sáng (tin 06:15, mốc 06:00): là lượt buổi sáng", () => {
    expect(morningAdviceDate({ slot: "2026-12-12T06:00+07:00", runTrigger: "schedule" }, "06:15:00")).toBe("2026-12-12");
  });

  it("lượt mốc cố định không trùng giờ tin sáng: không sinh lời khuyên", () => {
    expect(morningAdviceDate({ slot: "2026-12-12T06:00+07:00", runTrigger: "schedule" }, "06:30:00")).toBeNull();
    expect(morningAdviceDate({ slot: "2026-12-12T10:00+07:00", runTrigger: "schedule" }, null)).toBeNull();
    expect(morningAdviceDate({ runTrigger: "morning" }, null)).toBeNull();
  });
});

describe("queueMorningAdvice", () => {
  const morningJob = { userId: "u1", source: "garmin", trigger: "scheduled", slot: "2026-12-12T06:15+07:00", runTrigger: "morning" } as const;

  it("lượt morning thành công: xếp job chờ job tính điểm cùng lượt", async () => {
    const send = vi.fn(async () => "job-advice");
    const result = { runId: "r", status: "succeeded", recomputeJobId: "job-scores" } as never;
    await expect(queueMorningAdvice({} as never, { send } as never, morningJob, result)).resolves.toBe("job-advice");
    expect(send).toHaveBeenCalledWith(
      "generate-advice",
      { userId: "u1", date: "2026-12-12", afterJobId: "job-scores" },
      expect.objectContaining({ singletonKey: "u1:2026-12-12:morning" }),
    );
  });

  it("lượt bị 429 đã xếp thử lại, hay lượt thủ công: không xếp", async () => {
    const send = vi.fn();
    const limited = { runId: "r", status: "failed", retryQueued: true } as never;
    await expect(queueMorningAdvice({} as never, { send } as never, morningJob, limited)).resolves.toBeNull();
    const manual = { userId: "u1", source: "garmin", trigger: "manual" } as const;
    await expect(queueMorningAdvice({} as never, { send } as never, manual, { status: "succeeded" } as never)).resolves.toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it("lỗi gửi job: không ném, không làm hỏng lượt đồng bộ", async () => {
    const send = vi.fn(async () => {
      throw new Error("mất kết nối");
    });
    const failed = { runId: "r", status: "failed", errorMessage: "x", cause: null } as never;
    await expect(queueMorningAdvice({} as never, { send } as never, morningJob, failed)).resolves.toBeNull();
  });
});
