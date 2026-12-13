import { describe, expect, it } from "vitest";
import { recomputeHistoryKey } from "../queues.js";
import { parseCommonArgs } from "./cli-args.js";

const USAGE = "renormalize";
const BASE = ["--user", "u-1", "--from", "2026-11-01", "--to", "2026-12-13"];

describe("renormalize: tham số tính lại điểm", () => {
  it("mặc định xếp tính lại điểm sau khi chuẩn hoá lại", () => {
    expect(parseCommonArgs(BASE, USAGE).recompute).toBe(true);
  });

  it("--no-recompute bỏ bước tính lại điểm", () => {
    expect(parseCommonArgs([...BASE, "--no-recompute"], USAGE).recompute).toBe(false);
  });
});

describe("recomputeHistoryKey", () => {
  const job = { userId: "u-1", algoVersion: "1.6.0", cursorDate: "2026-11-01", toDate: "2026-12-13" };

  it("không có requestId thì giữ khoá cũ, có thì thêm vào cuối", () => {
    expect(recomputeHistoryKey(job)).toBe("u-1:1.6.0:2026-11-01:2026-12-13");
    expect(recomputeHistoryKey({ ...job, requestId: "r1" })).toBe("u-1:1.6.0:2026-11-01:2026-12-13:r1");
  });

  it("requestId rỗng bị từ chối", () => {
    expect(() => recomputeHistoryKey({ ...job, requestId: " " })).toThrow(/requestId/);
  });
});
