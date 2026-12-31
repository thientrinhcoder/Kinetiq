import { describe, expect, it, vi } from "vitest";
import { generateAdviceKey } from "../queues.js";
import { morningAdviceDate, processGenerateAdviceJob, queueMorningAdvice, RecomputePendingError } from "./generate-advice.js";

const ai = { encryptionKey: Buffer.alloc(32) };
const lookup = (state: string | null) => ({ getJobById: vi.fn(async () => (state === null ? null : { state })) }) as never;

describe("handler generate-advice", () => {
  it("lỗi: job thiếu userId hoặc ngày sai thì ném lỗi trước khi chạm DB", async () => {
    const db = {} as never;
    await expect(processGenerateAdviceJob(db, lookup(null), { date: "2026-12-12" }, ai)).rejects.toThrow("thiếu userId");
    await expect(processGenerateAdviceJob(db, lookup(null), { userId: "u", date: "2026-02-30" }, ai)).rejects.toThrow(TypeError);
    await expect(processGenerateAdviceJob(db, lookup(null), { userId: "u", date: "2026-12-12", afterJobId: " " }, ai)).rejects.toThrow(
      "afterJobId",
    );
  });

  it("job tính điểm cùng lượt còn chạy: ném RecomputePendingError để pg-boss thử lại, không đọc DB", async () => {
    for (const state of ["created", "retry", "active"]) {
      await expect(
        processGenerateAdviceJob({} as never, lookup(state), { userId: "u", date: "2026-12-12", afterJobId: "j1" }, ai),
      ).rejects.toBeInstanceOf(RecomputePendingError);
    }
  });

  it("khoá chống trùng mỗi người mỗi ngày một job", () => {
    expect(generateAdviceKey("u1", "2026-12-12")).toBe("u1:2026-12-12:morning");
    expect(() => generateAdviceKey("u1", "12/12/2026")).toThrow();
  });

  it.todo("lỗi: regenerate khác true hoặc thiếu afterJobId thì ném TypeError");

  it.todo("job tính điểm đã completed hoặc failed hoặc bị xoá: vẫn sinh bản sáng từ điểm đang có");
  it.todo("job tính điểm xong nhưng recompute-derived cùng lượt còn chạy: ném RecomputePendingError");
  it.todo("lần thử cuối (retryCount bằng retryLimit) khi job tính lại còn chạy: không ném, sinh từ dữ liệu đang có và ghi cảnh báo chủ động");
  it.todo("lượt sinh lại khi bản đã lưu là ready: không dựng, không ghi, skipped already_ready");
  it.todo("lượt sinh lại khi bản đã lưu thiếu dữ liệu và dữ liệu nay đã đủ: ghi đè thành ready");
  it.todo("lượt trước tin sáng thiếu dữ liệu không ghi đè bản ready đã có");
  it.todo("hồ sơ an toàn đổi (updated_at khác) trong lúc chờ hãng AI: không ghi bản sáng, vẫn ghi proactive_alerts, skipped profile_changed");
  it.todo("chạy hai lần cùng ngày: một dòng recommendations, một dòng proactive_alerts mỗi mã");
  it.todo("chưa đồng ý dùng AI: source rules, fallback consent_required, không tạo bộ nối");
  it.todo("đồng ý nhưng không có khoá riêng và khoá máy chủ: source rules, fallback not_configured");
  it.todo("hết lượt nhận định trong ngày: source rules, fallback quota, bộ đếm không tăng");
  it.todo("hãng AI lỗi: source rules, lượt được trả lại; khoá riêng bị từ chối thì trạng thái khoá thành invalid");
  it.todo("người dùng rút đồng ý trong lúc chờ hãng AI: lưu bản luật, không lưu chữ AI");
  it.todo("người dùng đổi khoá, hãng hoặc mô hình trong lúc chờ hãng AI: lưu bản luật, trạng thái khoá mới không đổi");
});

describe("morningAdviceDate", () => {
  it("lượt morning: ngày khuyến nghị là ngày của mốc (đồng bộ đúng giờ buổi sáng, 06:25 mặc định)", () => {
    expect(morningAdviceDate({ slot: "2026-12-12T06:25+07:00", runTrigger: "morning" }, null)).toBe("2026-12-12");
    // Giờ buổi sáng 23:55 cho khuyến nghị của chính ngày 12/12, không lùi sang ngày sau.
    expect(morningAdviceDate({ slot: "2026-12-12T23:55+07:00", runTrigger: "morning" }, null)).toBe("2026-12-12");
    expect(morningAdviceDate({ slot: "2026-12-13T00:10+07:00", runTrigger: "morning" }, null)).toBe("2026-12-13");
  });

  it("lượt mốc cố định trùng giờ buổi sáng (06:00): là lượt buổi sáng", () => {
    expect(morningAdviceDate({ slot: "2026-12-12T06:00+07:00", runTrigger: "schedule" }, "06:00:00")).toBe("2026-12-12");
  });

  it("lượt mốc cố định không trùng giờ buổi sáng: không sinh lời khuyên", () => {
    expect(morningAdviceDate({ slot: "2026-12-12T06:00+07:00", runTrigger: "schedule" }, "06:25:00")).toBeNull();
    expect(morningAdviceDate({ slot: "2026-12-12T06:00+07:00", runTrigger: "schedule" }, "06:15:00")).toBeNull();
    expect(morningAdviceDate({ slot: "2026-12-12T10:00+07:00", runTrigger: "schedule" }, null)).toBeNull();
    expect(morningAdviceDate({ runTrigger: "morning" }, null)).toBeNull();
  });
});

describe("queueMorningAdvice", () => {
  const morningJob = { userId: "u1", source: "garmin", trigger: "scheduled", slot: "2026-12-12T06:25+07:00", runTrigger: "morning" } as const;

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

  it.todo("lượt thủ công hay mốc 09:00 có dữ liệu mới, bản sáng hôm nay đã lưu thiếu dữ liệu: xếp lượt sinh lại khoá <user>:<ngày>:morning:<id job tính điểm>");
  it.todo("bản sáng hôm nay đã ready hoặc chưa có: không xếp lượt sinh lại");
  it.todo("lượt không có dữ liệu mới (không có recomputeJobId): không đọc DB, không xếp");

  it("lỗi gửi job: không ném, không làm hỏng lượt đồng bộ", async () => {
    const send = vi.fn(async () => {
      throw new Error("mất kết nối");
    });
    const failed = { runId: "r", status: "failed", errorMessage: "x", cause: null } as never;
    await expect(queueMorningAdvice({} as never, { send } as never, morningJob, failed)).resolves.toBeNull();
  });
});
