import { describe, expect, it } from "vitest";
import { replayable } from "./chat.service.js";

const at = (iso: string) => ({ createdAt: new Date(iso) });
const yesterday = at("2026-12-14T10:00:00+07:00");
const withHistory = at("2026-12-15T08:00:00+07:00");
const withoutHistory = at("2026-12-15T10:00:00+07:00");
const all = [yesterday, withHistory, withoutHistory];

describe("replayable: lượt cũ được gửi lại cho hãng", () => {
  it("được đọc lịch sử: gửi đủ", () => expect(replayable(all, null)).toEqual(all));
  it("vừa tắt lịch sử lúc 9 giờ: câu trả lời viết lúc còn bật không được gửi lại", () =>
    expect(replayable(all, { consentAt: new Date("2026-12-15T09:00:00+07:00"), today: "2026-12-15" })).toEqual([withoutHistory]));
  it("chưa bao giờ bật: lượt của ngày trước vẫn là lịch sử", () =>
    expect(replayable(all, { consentAt: new Date("2026-12-01T09:00:00+07:00"), today: "2026-12-15" })).toEqual([withHistory, withoutHistory]));
  it("không rõ lúc đồng ý: không gửi gì", () => expect(replayable(all, { consentAt: null, today: "2026-12-15" })).toEqual([]));
});
