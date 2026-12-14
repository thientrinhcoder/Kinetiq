import { describe, expect, it } from "vitest";
import {
  createJournalItemBody,
  JournalDateParamPipe,
  JournalItemIdParamPipe,
  JournalRangeQueryPipe,
  putJournalDayBody,
  putJournalSettingsBody,
} from "./journal-body.pipe.js";

/** Thân lỗi 400/404 mà pipe ném ra. */
function errorOf(fn: () => unknown): { status: number; details: Array<{ path: string; message: string }> } {
  try {
    fn();
  } catch (error) {
    const e = error as { getStatus(): number; getResponse(): { error: { details?: Array<{ path: string; message: string }> } } };
    return { status: e.getStatus(), details: e.getResponse().error.details ?? [] };
  }
  throw new Error("pipe không ném lỗi");
}

const ITEM = "0b9c7a52-3f5e-4d8a-9c41-6e2f1a7b8c90";

describe("thân nhật ký", () => {
  it("nhận mục riêng kiểu liều có đơn vị", () => {
    expect(createJournalItemBody().transform({ name: "Sắt", category: "supplement", kind: "dose", defaultAmount: 30, unit: "mg" })).toMatchObject({
      name: "Sắt",
      unit: "mg",
    });
  });

  it("trường lạ như userId là 400 với câu tiếng Việt", () => {
    const { status, details } = errorOf(() => createJournalItemBody().transform({ name: "Sắt", category: "supplement", kind: "check", userId: "u-b" }));
    expect(status).toBe(400);
    expect(details).toContainEqual({ path: "userId", message: "Trường này không nhận." });
  });

  it("entry sai ghi rõ mục thứ mấy", () => {
    const { details } = errorOf(() => putJournalDayBody().transform({ entries: [{ itemId: ITEM }, { itemId: ITEM, value: 9 }] }));
    expect(details.some((d) => d.message.startsWith("Mục thứ 2: Thang điểm"))).toBe(true);
  });

  it("giờ nhắc sai dạng là 400", () => {
    const { details } = errorOf(() => putJournalSettingsBody().transform({ reminderTime: "25:00", autoPrompt: true }));
    expect(details[0]?.path).toBe("reminderTime");
  });

  it("giờ nhắc ngoài 18:00–23:30 hoặc lệch bước 15 phút là 400 với câu tiếng Việt", () => {
    for (const reminderTime of ["05:00", "23:45", "21:50"]) {
      const { status, details } = errorOf(() => putJournalSettingsBody().transform({ reminderTime, autoPrompt: true }));
      expect(status).toBe(400);
      expect(details).toEqual([
        { path: "reminderTime", message: "Giờ nhắc phải từ 18:00 đến 23:30, theo bước 15 phút (ví dụ 21:45)." },
      ]);
    }
    expect(putJournalSettingsBody().transform({ reminderTime: "21:45", autoPrompt: false })).toEqual({ reminderTime: "21:45", autoPrompt: false });
  });

  it("liều 0,001 trong entry là 400 một câu duy nhất, không lọt xuống DB", () => {
    const { status, details } = errorOf(() => putJournalDayBody().transform({ entries: [{ itemId: ITEM, amount: 0.001 }] }));
    expect(status).toBe(400);
    expect(details).toEqual([
      { path: "entries.0.amount", message: "Mục thứ 1: Liều hoặc số lượng phải từ 0,01 đến 100.000, tối đa hai chữ số thập phân." },
    ]);
  });

  it("liều mặc định 0,004 hoặc 1,234 là 400 ở defaultAmount", () => {
    for (const defaultAmount of [0.004, 1.234]) {
      const { status, details } = errorOf(() =>
        createJournalItemBody().transform({ name: "Sắt", category: "supplement", kind: "dose", defaultAmount, unit: "mg" }),
      );
      expect(status).toBe(400);
      expect(details).toEqual([{ path: "defaultAmount", message: "Liều mặc định phải từ 0,01 đến 100.000, tối đa hai chữ số thập phân, hoặc null." }]);
    }
  });
});

describe("tham số và query", () => {
  it("ngày không có thật là 400, mã mục không phải UUID là 404", () => {
    expect(errorOf(() => new JournalDateParamPipe().transform("2026-02-30")).status).toBe(400);
    expect(errorOf(() => new JournalItemIdParamPipe().transform("u-b")).status).toBe(404);
  });

  it("khoảng ngày tối đa 62 ngày, from không sau to", () => {
    expect(new JournalRangeQueryPipe().transform({ from: "2026-10-14", to: "2026-12-14" })).toEqual({ from: "2026-10-14", to: "2026-12-14" });
    expect(errorOf(() => new JournalRangeQueryPipe().transform({ from: "2026-10-13", to: "2026-12-14" })).status).toBe(400);
    expect(errorOf(() => new JournalRangeQueryPipe().transform({ from: "2026-12-14", to: "2026-12-13" })).status).toBe(400);
    expect(errorOf(() => new JournalRangeQueryPipe().transform({})).status).toBe(400);
  });
});
