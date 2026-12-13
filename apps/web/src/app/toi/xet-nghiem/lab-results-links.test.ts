import { describe, expect, it } from "vitest";
import {
  labNoticeMessage,
  labResultEditHref,
  isPhotoMethod,
  labResultNewHref,
  labResultPhotoHref,
  labResultsHref,
  readLabNotice,
} from "./lab-results-links";

describe("địa chỉ trang xét nghiệm", () => {
  it("danh sách, thêm, sửa; giữ kịch bản mock khác mặc định", () => {
    expect(labResultsHref()).toBe("/toi/xet-nghiem");
    expect(labResultsHref("learning")).toBe("/toi/xet-nghiem?kich-ban=learning");
    expect(labResultsHref("ready")).toBe("/toi/xet-nghiem");
    expect(labResultNewHref("learning")).toBe("/toi/xet-nghiem/them?kich-ban=learning");
    expect(labResultEditHref("abc")).toBe("/toi/xet-nghiem/abc");
  });

  it("mã dòng được mã hoá để không đổi sang đường dẫn khác", () => {
    expect(labResultEditHref("a/b")).toBe("/toi/xet-nghiem/a%2Fb");
  });
});

describe("dải vừa lưu, sửa, xoá", () => {
  it("lưu xong: địa chỉ mang số dòng và ngày, đọc lại ra đúng việc", () => {
    const href = labResultsHref(undefined, { kind: "created", count: 4, measuredOn: "2026-12-05" });
    expect(href).toBe("/toi/xet-nghiem?da-luu=them&so=4&ngay=2026-12-05");
    const params = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(readLabNotice(params)).toEqual({ kind: "created", count: 4, measuredOn: "2026-12-05" });
  });

  it("sửa và xoá giữ tên chỉ số có dấu và khoảng trắng", () => {
    const updated = labResultsHref(undefined, { kind: "updated", name: "Glucose lúc đói" });
    expect(readLabNotice(Object.fromEntries(new URL(updated, "http://x").searchParams))).toEqual({
      kind: "updated",
      name: "Glucose lúc đói",
    });
    const deleted = labResultsHref("learning", { kind: "deleted", name: "Vitamin D (25-OH)", measuredOn: "2026-06-14" });
    expect(deleted).toContain("kich-ban=learning");
    expect(readLabNotice(Object.fromEntries(new URL(deleted, "http://x").searchParams))).toEqual({
      kind: "deleted",
      name: "Vitamin D (25-OH)",
      measuredOn: "2026-06-14",
    });
  });

  it("tham số thiếu, sai hoặc lạ thì không có dải", () => {
    expect(readLabNotice({})).toBeNull();
    expect(readLabNotice({ "da-luu": "them" })).toBeNull();
    expect(readLabNotice({ "da-luu": "them", so: "0", ngay: "2026-12-05" })).toBeNull();
    expect(readLabNotice({ "da-luu": "them", so: "41", ngay: "2026-12-05" })).toBeNull();
    expect(readLabNotice({ "da-luu": "them", so: "3", ngay: "05/12/2026" })).toBeNull();
    expect(readLabNotice({ "da-luu": "xoa", ten: "Glucose" })).toBeNull();
    expect(readLabNotice({ "da-luu": "sua", ten: "   " })).toBeNull();
    expect(readLabNotice({ "da-luu": "khac" })).toBeNull();
  });

  it("câu của dải đúng đặc tả", () => {
    expect(labNoticeMessage({ kind: "created", count: 9, measuredOn: "2026-12-05" })).toBe(
      "Đã lưu 9 kết quả của lần khám 05/12/2026.",
    );
    expect(labNoticeMessage({ kind: "updated", name: "Glucose lúc đói" })).toBe("Đã lưu thay đổi cho Glucose lúc đói.");
    expect(labNoticeMessage({ kind: "deleted", name: "Glucose lúc đói", measuredOn: "2026-12-05" })).toBe(
      "Đã xoá kết quả Glucose lúc đói ngày 05/12/2026.",
    );
  });
});

describe("liên kết chụp phiếu", () => {
  it("labResultPhotoHref thêm ?cach=chup, giữ kịch bản mock", () => {
    expect(labResultPhotoHref()).toBe("/toi/xet-nghiem/them?cach=chup");
    expect(labResultPhotoHref("ready")).toBe("/toi/xet-nghiem/them?cach=chup");
    expect(labResultPhotoHref("lab-extract-down")).toBe("/toi/xet-nghiem/them?cach=chup&kich-ban=lab-extract-down");
  });

  it("isPhotoMethod chỉ nhận cach=chup", () => {
    expect(isPhotoMethod({ cach: "chup" })).toBe(true);
    expect(isPhotoMethod({ cach: ["chup", "tay"] })).toBe(true);
    expect(isPhotoMethod({ cach: "tay" })).toBe(false);
    expect(isPhotoMethod({})).toBe(false);
  });
});
