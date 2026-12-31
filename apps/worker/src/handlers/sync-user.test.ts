import { describe, expect, it } from "vitest";
import type { SyncUserResult } from "../sync/sync-user.js";
import { syncInChunks } from "./sync-user.js";

describe("worker: handler sync-user", () => {
  it.todo("job thủ công có runId: gọi syncUser với runId đó, dòng sync_runs đi queued → running → succeeded");
  it.todo("job theo lịch không có runId: syncUser tạo dòng sync_runs mới với trigger 'schedule'");
  it.todo("job trước tin sáng có runTrigger morning: dòng sync_runs mới mang trigger 'morning'");
  it.todo("cửa sổ đồng bộ là hôm nay và hai ngày trước theo giờ Asia/Ho_Chi_Minh (now 2026-12-08T18:30Z → 2026-12-07..2026-12-09)");
  it.todo("lần thành công gần nhất là 13 ngày trước: cửa sổ rộng ra tới hai ngày trước lần đó; lần kế tiếp lại 3 ngày");
  it.todo("lần lấp lỗ bị 429 hoặc lỗi: lần thành công gần nhất không đổi nên lần sau kéo lại đúng cửa sổ rộng");
  it.todo("syncUser trả failed: handler không ném lại, job hoàn tất, sync_runs giữ lỗi đã ghi");
  it.todo("biên: job lặp lại cho run đã succeeded thì không đổi finished_at");
  it.todo("đăng ký với priority true để job thủ công priority 10 chạy trước job theo lịch");
});

describe("worker: handler sync-user khi nguồn trả 429", () => {
  it.todo("429 với Retry-After 120: gửi job mới sau 120 giây, job hiện tại hoàn tất, không ném");
  it.todo("job thử lại giữ runId của lần đầu, trigger, runTrigger, slot; rateLimit = { rootJobId: id job đầu, attempt: 1 }");
  it.todo("trong lúc chờ, dòng sync_runs đi thẳng running → queued (không qua failed), finished_at rỗng, error_message là lời 'sẽ tự thử lại sau 2 phút (lần 1/3)'");
  it.todo("lần thử lại thành công: cùng dòng sync_runs đi queued → running → succeeded, không sinh dòng mới");
  it.todo("job thủ công (POST /api/sync) bị 429 rồi thử lại thành công: dòng do API tạo đi tới succeeded, không kẹt queued");
  it.todo("job theo lịch không có runId bị 429: job thử lại mang runId của dòng vừa tạo nên chỉ một dòng cho mốc đó");
  it.todo("bị 429 ở lần thử lại thứ 3: không gửi thêm, dòng sync_runs failed với lời 'sau 3 lần thử lại' tiếng Việt");
  it.todo("Retry-After dài hơn 15 phút: không gửi lại, dòng failed với lời 'Garmin yêu cầu chờ khoảng … phút'");
  it.todo("handler chạy lại cùng job sau khi đã gửi job thử lại (worker chết): sendAfter trả null, không sinh job trùng");
  it.todo("hai người cùng hàng đợi, người A bị 429: job của người B chạy ngay sau đó, không chờ Retry-After của A");
  it.todo("lỗi: gửi job thử lại ném lỗi thì dòng sync_runs failed với lời 'chưa xếp được lần thử lại', handler không ném");
  it.todo("lỗi khác 429 (KEY_EXPIRED, UPSTREAM_UNAVAILABLE) không gửi job thử lại");
});

describe("worker: dọn lần chạy bị gián đoạn trước khi đồng bộ", () => {
  it.todo("dòng running của người này không cập nhật quá 30 phút bị đóng failed với lời 'bị gián đoạn'");
  it.todo("biên: dòng running vừa cập nhật 29 phút trước giữ nguyên");
  it.todo("không đụng dòng runId của chính job hiện tại, kể cả khi đã cũ");
  it.todo("không đụng dòng của người khác hay của nguồn khác");
  it.todo("lỗi khi dọn chỉ ghi log, lần đồng bộ chính vẫn chạy");
});

describe("syncInChunks", () => {
  const chunks = [
    { from: "2026-12-25", to: "2026-12-31" },
    { from: "2026-12-18", to: "2026-12-24" },
    { from: "2026-12-16", to: "2026-12-17" },
  ];
  const ok = (recomputeJobId: string | null) => ({ runId: "run-1", status: "succeeded", recomputeJobId }) as SyncUserResult;
  const limited: SyncUserResult = { runId: "run-1", status: "failed", errorCode: "RATE_LIMITED", errorMessage: "chờ", retryQueued: true, cause: null };

  function recorder(results: SyncUserResult[]) {
    const calls: { from: string; last: boolean | undefined; through: string | undefined; runId: string | undefined }[] = [];
    return {
      calls,
      sync: async (c: { from: string; chunk?: { last: boolean; through: string } }, runId: string | undefined) => {
        calls.push({ from: c.from, last: c.chunk?.last, through: c.chunk?.through, runId });
        return results[calls.length - 1]!;
      },
    };
  }

  it("một khúc: gọi đúng một lần, không đánh dấu chia khúc", async () => {
    const { calls, sync } = recorder([ok("a")]);
    await syncInChunks(chunks.slice(0, 1), undefined, sync);
    expect(calls).toEqual([{ from: "2026-12-25", last: undefined, through: undefined, runId: undefined }]);
  });
  it("ba khúc dùng chung dòng sync_runs, chỉ khúc cuối đóng dòng; trả job tính lại sau cùng", async () => {
    const { calls, sync } = recorder([ok("a"), ok("b"), ok(null)]);
    const result = await syncInChunks(chunks, undefined, sync);
    expect(calls.map((c) => [c.runId, c.last, c.through])).toEqual([
      [undefined, false, "2026-12-31"],
      ["run-1", false, "2026-12-31"],
      ["run-1", true, "2026-12-31"],
    ]);
    expect(result).toMatchObject({ status: "succeeded", recomputeJobId: "b" });
  });
  it("429 ở khúc hai: dừng ngay, giữ job tính lại của khúc đã xong", async () => {
    const { calls, sync } = recorder([ok("a"), limited]);
    expect(await syncInChunks(chunks, "run-1", sync)).toMatchObject({ status: "failed", retryQueued: true, recomputeJobId: "a" });
    expect(calls).toHaveLength(2);
  });
});
