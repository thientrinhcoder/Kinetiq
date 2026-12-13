import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SpikeDataStore } from "./data-store.js";

describe("SpikeDataStore", () => {
  it.todo("thư mục dữ liệu không tồn tại thì ném lỗi tiếng Việt nhắc GARMIN_FAKE_DATA_DIR");
  it.todo("endpoint theo ngày trả 200 với JSON của đúng ngày");
  it.todo("endpoint theo ngày tìm cả trong history/<N>d khi bản kéo chính không có ngày đó");
  it.todo("ngày không có tệp trả 204 không thân, như Garmin với đêm không đeo");
  it.todo("endpoint khoảng lọc phần tử theo calendarDate, date hoặc startTimeLocal trong [start, end]");
  it.todo("endpoint khoảng gộp nhiều tệp và bỏ phần tử trùng ngày");
  it.todo("giữ vỏ phản hồi { data: [...] } của daily-summaries khi lọc");
  it.todo("phần tử VO2 max lọc theo generic.calendarDate, thiếu generic thì theo cycling.calendarDate");
  it.todo("khoảng ngoài dữ liệu đã lưu trả 200 với mảng rỗng");
  it.todo("start sau end hoặc ngày sai dạng trả 400");
  it.todo("tìm hoạt động trả mới nhất trước và phân trang theo offset, limit");
  it.todo("chi tiết hoạt động không có tệp trả 404");
  it.todo("sleep-summaries: phần tử ngày chỉ có ngủ trưa (không có calendarDate) lấy ngày từ dailyNapDTOS[0].calendarDate, không bị lọc mất");
  it.todo("đọc mỗi tệp một lần rồi dùng bộ nhớ đệm");
});

describe("SpikeDataStore.staticEndpoint", () => {
  it.todo("đọc <endpoint>/static.json và trả 200 kèm JSON đã lưu");
  it.todo("biên: không có static.json thì trả 204");
});

describe("SpikeDataStore.range: vo2max", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it("lọc phần tử theo generic.calendarDate trong [start, end]", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "garmin-fake-vo2max-"));
    dirs.push(dir);
    mkdirSync(path.join(dir, "vo2max"));
    const entry = (calendarDate: string, precise: number) => ({
      generic: { calendarDate, vo2MaxPreciseValue: precise, vo2MaxValue: Math.round(precise) },
      cycling: null,
    });
    writeFileSync(
      path.join(dir, "vo2max", "2026-10-16_2026-11-14.json"),
      JSON.stringify([entry("2026-10-17", 50.8), entry("2026-10-30", 51.9), entry("2026-11-07", 51.5)]),
    );
    const res = new SpikeDataStore(dir).range("vo2max", "2026-10-20", "2026-11-10");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([entry("2026-10-30", 51.9), entry("2026-11-07", 51.5)]);
  });
});
