import { describe, expect, it } from "vitest";
import { profileEditHref, profileHomeHref, readSavedProfileNotice, savedProfileHref } from "./health-profile-links";

describe("savedProfileHref", () => {
  it("lưu xong về /toi kèm da-luu=ho-so; có tính lại điểm thì thêm tinh-lai=1", () => {
    expect(savedProfileHref(false)).toBe("/toi?da-luu=ho-so");
    expect(savedProfileHref(true)).toBe("/toi?da-luu=ho-so&tinh-lai=1");
  });

  it("giữ kịch bản mock khác mặc định", () => {
    expect(savedProfileHref(false, "learning")).toBe("/toi?da-luu=ho-so&kich-ban=learning");
    expect(savedProfileHref(false, "ready")).toBe("/toi?da-luu=ho-so");
  });
});

describe("profileHomeHref", () => {
  it("/toi, kèm kịch bản mock nếu có", () => {
    expect(profileHomeHref()).toBe("/toi");
    expect(profileHomeHref("learning")).toBe("/toi?kich-ban=learning");
  });
});

describe("profileEditHref", () => {
  it("/toi/ho-so, kèm kịch bản mock nếu có", () => {
    expect(profileEditHref()).toBe("/toi/ho-so");
    expect(profileEditHref("learning")).toBe("/toi/ho-so?kich-ban=learning");
  });
});

describe("readSavedProfileNotice", () => {
  it("đọc cờ vừa lưu và cờ tính lại điểm", () => {
    expect(readSavedProfileNotice({ "da-luu": "ho-so" })).toEqual({ recalculating: false });
    expect(readSavedProfileNotice({ "da-luu": "ho-so", "tinh-lai": "1" })).toEqual({ recalculating: true });
  });

  it("không có tham số hoặc giá trị lạ thì null", () => {
    expect(readSavedProfileNotice({})).toBeNull();
    expect(readSavedProfileNotice({ "da-luu": "khac" })).toBeNull();
  });

  it("nhận mảng (tham số lặp) bằng giá trị đầu", () => {
    expect(readSavedProfileNotice({ "da-luu": ["ho-so", "x"] })).toEqual({ recalculating: false });
  });
});
