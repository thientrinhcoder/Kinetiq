import { DEFAULT_JOURNAL_SETTINGS } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { currentJournalDate, journalPrompt, journalPromptDates, writableJournalRange } from "./journal-prompt.js";

/** Thời điểm theo giờ Việt Nam (UTC+7). */
const at = (local: string) => new Date(`${local}+07:00`);
const settings = DEFAULT_JOURNAL_SETTINGS;

describe("journalPrompt", () => {
  it("22:10 hôm nay còn trống thì hiện form cuối ngày cho hôm nay", () => {
    expect(journalPrompt({ now: at("2026-12-14T22:10:00"), settings, today: "empty", yesterday: "filled" })).toEqual({
      kind: "evening",
      date: "2026-12-14",
    });
  });

  it("22:10 hôm nay đã ghi thì không nhắc", () => {
    expect(journalPrompt({ now: at("2026-12-14T22:10:00"), settings, today: "filled", yesterday: "empty" })).toBeNull();
  });

  it("01:30 thì form cuối ngày ghi cho hôm qua", () => {
    expect(journalPrompt({ now: at("2026-12-15T01:30:00"), settings, today: "empty", yesterday: "empty" })).toEqual({
      kind: "evening",
      date: "2026-12-14",
    });
  });

  it("07:00 hôm qua còn trống thì hiện thẻ điền bù cho hôm qua", () => {
    expect(journalPrompt({ now: at("2026-12-15T07:00:00"), settings, today: "empty", yesterday: "empty" })).toEqual({
      kind: "backfill",
      date: "2026-12-14",
    });
  });

  it("07:00 hôm qua đã bỏ qua thì không nhắc", () => {
    expect(journalPrompt({ now: at("2026-12-15T07:00:00"), settings, today: "empty", yesterday: "skipped" })).toBeNull();
  });

  it("tắt tự hiện thì không nhắc gì", () => {
    const off = { ...settings, autoPrompt: false };
    expect(journalPrompt({ now: at("2026-12-14T22:10:00"), settings: off, today: "empty", yesterday: "empty" })).toBeNull();
    expect(journalPrompt({ now: at("2026-12-15T07:00:00"), settings: off, today: "empty", yesterday: "empty" })).toBeNull();
  });

  it("giờ nhắc 21:30 thì 21:31 hiện form cuối ngày, 21:29 vẫn là thẻ điền bù", () => {
    const early = { ...settings, reminderTime: "21:30" };
    expect(journalPrompt({ now: at("2026-12-14T21:31:00"), settings: early, today: "empty", yesterday: "empty" })).toEqual({
      kind: "evening",
      date: "2026-12-14",
    });
    expect(journalPrompt({ now: at("2026-12-14T21:29:00"), settings: early, today: "empty", yesterday: "empty" })).toEqual({
      kind: "backfill",
      date: "2026-12-13",
    });
  });

  it("04:00 đúng là hết khung cuối ngày, chuyển sang điền bù", () => {
    expect(journalPrompt({ now: at("2026-12-15T04:00:00"), settings, today: "empty", yesterday: "empty" })).toEqual({
      kind: "backfill",
      date: "2026-12-14",
    });
  });

  it("giờ nhắc sau nửa đêm (01:00) thì ban ngày chỉ có thẻ điền bù", () => {
    const late = { ...settings, reminderTime: "01:00" };
    expect(journalPrompt({ now: at("2026-12-14T23:00:00"), settings: late, today: "empty", yesterday: "empty" })).toEqual({
      kind: "backfill",
      date: "2026-12-13",
    });
  });
});

describe("ngày nhật ký", () => {
  it("trước 04:00 vẫn là ngày hôm qua, từ 04:00 là hôm nay", () => {
    expect(currentJournalDate(at("2026-12-15T03:59:00"))).toBe("2026-12-14");
    expect(currentJournalDate(at("2026-12-15T04:00:00"))).toBe("2026-12-15");
  });

  it("ghi được từ 60 ngày trước tới ngày nhật ký hiện tại", () => {
    expect(writableJournalRange(at("2026-12-14T10:00:00"))).toEqual({ min: "2026-10-15", max: "2026-12-14" });
  });

  it("hôm nay và hôm qua theo ngày lịch giờ Việt Nam, không theo UTC", () => {
    expect(journalPromptDates(at("2026-12-15T06:30:00"))).toEqual({ today: "2026-12-15", yesterday: "2026-12-14" });
  });
});
