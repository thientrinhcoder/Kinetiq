import { describe, expect, it } from "vitest";
import { ApiException } from "../common/api-exception.js";
import { AdviceWindowPipe, resolveWindow, serverNow } from "./advice-window.js";

const at = (hhmm: string, date = "2026-12-12") => new Date(`${date}T${hhmm}:00+07:00`);
const TODAY = "2026-12-12";

describe("resolveWindow", () => {
  it("06:59 là evening của hôm qua; 07:00 là morning", () => {
    expect(resolveWindow(at("06:59"), TODAY)).toEqual({ adviceDate: "2026-12-11", window: "evening", availableWindows: ["evening"] });
    expect(resolveWindow(at("07:00"), TODAY)).toEqual({ adviceDate: TODAY, window: "morning", availableWindows: ["morning"] });
  });

  it("15:59 là morning; 16:00 và 20:59 là training; 21:00 là evening", () => {
    expect(resolveWindow(at("15:59"), TODAY).window).toBe("morning");
    expect(resolveWindow(at("16:00"), TODAY)).toEqual({ adviceDate: TODAY, window: "training", availableWindows: ["morning", "training"] });
    expect(resolveWindow(at("20:59"), TODAY).window).toBe("training");
    expect(resolveWindow(at("21:00"), TODAY)).toEqual({
      adviceDate: TODAY,
      window: "evening",
      availableWindows: ["morning", "training", "evening"],
    });
  });

  it("khung đã tới chọn được: 21:30 xem lại morning", () => {
    expect(resolveWindow(at("21:30"), TODAY, "morning")).toMatchObject({ window: "morning", availableWindows: ["morning", "training", "evening"] });
  });

  it("ngày cũ chỉ có evening", () => {
    expect(resolveWindow(at("08:00"), "2026-12-10")).toEqual({ adviceDate: "2026-12-10", window: "evening", availableWindows: ["evening"] });
    expect(() => resolveWindow(at("08:00"), "2026-12-10", "morning")).toThrow(ApiException);
  });

  it("lỗi: window=evening lúc 08:00 thì 400 với câu tiếng Việt", () => {
    try {
      resolveWindow(at("08:00"), TODAY, "evening");
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ApiException);
      const body = (err as ApiException).getResponse() as { error: { details: { path: string; message: string }[] } };
      expect(body.error.details[0]).toEqual({ path: "window", message: "Chưa tới khung tổng kết tối: khung này mở từ 21:00." });
    }
  });

  it("biên: 06:30 hỏi morning thì 400 (khung sáng chưa mở)", () => {
    expect(() => resolveWindow(at("06:30"), TODAY, "morning")).toThrow(ApiException);
  });
});

describe("AdviceWindowPipe", () => {
  it("bỏ trống là undefined; giá trị đúng giữ nguyên; giá trị lạ thì 400", () => {
    const pipe = new AdviceWindowPipe();
    expect(pipe.transform(undefined)).toBeUndefined();
    expect(pipe.transform("training")).toBe("training");
    expect(() => pipe.transform("noon")).toThrow(ApiException);
  });
});

describe("serverNow", () => {
  it("KINETIQ_NOW giả giờ ngoài production; production bỏ qua", () => {
    expect(serverNow({ NODE_ENV: "development", KINETIQ_NOW: "2026-12-12T16:30:00+07:00" }).toISOString()).toBe("2026-12-12T09:30:00.000Z");
    expect(Math.abs(serverNow({ NODE_ENV: "production", KINETIQ_NOW: "2026-12-12T16:30:00+07:00" }).getTime() - Date.now())).toBeLessThan(5000);
  });

  it.todo("KINETIQ_NOW sai dạng thì dùng giờ thật");
});
