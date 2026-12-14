import { describe, expect, it } from "vitest";
import { JOURNAL_PRESETS, JOURNAL_SICK_KEY } from "./journal.js";
import { journalCategories, journalItemKinds, journalLimits, journalUnits } from "./schema/health.js";

describe("JOURNAL_PRESETS", () => {
  it("có đủ 21 mục với key không trùng, theo đúng thứ tự bảng quyết định", () => {
    const keys = JOURNAL_PRESETS.map((p) => p.key);
    expect(keys).toEqual([
      "zinc", "magnesium", "calcium", "omega3", "vitamin_d", "tea", "coffee",
      "alcohol", "stretching", "massage", "meditation", "physio", "sex", "sauna", "sick",
      "meal", "water", "energy", "mood", "soreness", "note",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("chỉ Cà phê, Rượu bia, Giãn cơ và Ốm / mệt bật sẵn", () => {
    expect(JOURNAL_PRESETS.filter((p) => p.enabled).map((p) => p.key)).toEqual(["coffee", "alcohol", "stretching", "sick"]);
  });

  it("Rượu bia, Quan hệ tình dục và Ghi chú là riêng tư", () => {
    expect(JOURNAL_PRESETS.filter((p) => p.isPrivate).map((p) => p.key)).toEqual(["alcohol", "sex", "note"]);
  });

  it("liều mặc định: Kẽm 15 mg, Omega-3 1.000 mg, Vitamin D 1.000 IU, Cà phê 1 tách", () => {
    const byKey = new Map(JOURNAL_PRESETS.map((p) => [p.key, p]));
    expect([byKey.get("zinc")?.defaultAmount, byKey.get("zinc")?.unit]).toEqual([15, "mg"]);
    expect([byKey.get("omega3")?.defaultAmount, byKey.get("omega3")?.unit]).toEqual([1000, "mg"]);
    expect([byKey.get("vitamin_d")?.defaultAmount, byKey.get("vitamin_d")?.unit]).toEqual([1000, "IU"]);
    expect([byKey.get("coffee")?.defaultAmount, byKey.get("coffee")?.unit]).toEqual([1, "tach"]);
    expect([byKey.get("meal")?.defaultAmount, byKey.get("meal")?.unit]).toEqual([null, "kcal"]);
    expect(byKey.get(JOURNAL_SICK_KEY)).toMatchObject({ name: "Ốm / mệt", category: "activity", kind: "check" });
  });

  it("mọi mục thoả ràng buộc CHECK của journal_items", () => {
    for (const p of JOURNAL_PRESETS) {
      expect(journalCategories).toContain(p.category);
      expect(journalItemKinds).toContain(p.kind);
      expect(p.name.length).toBeLessThanOrEqual(journalLimits.nameMax);
      if (p.unit !== null) expect(journalUnits).toContain(p.unit);
      if (p.defaultAmount !== null) expect(p.defaultAmount).toBeGreaterThan(0);
      if (p.kind !== "dose" && p.kind !== "quantity") expect([p.defaultAmount, p.unit]).toEqual([null, null]);
      if (p.kind === "dose" || p.kind === "quantity") expect(p.unit).not.toBeNull();
    }
  });
});

describe("ensureJournalPresets", () => {
  it.todo("lần đầu mở danh mục: chèn đủ 21 mục có sẵn, sort_order theo thứ tự bảng, trả 21");
  it.todo("gọi lại lần hai không chèn thêm dòng nào và trả 0");
  it.todo("giữ nguyên mục đã sửa: Kẽm đổi liều 25 mg, tắt Cà phê, sắp xếp lại thì gọi lại không ghi đè");
  it.todo("người dùng đã có một phần mục có sẵn thì chỉ chèn mục còn thiếu");
  it.todo("hai người cùng gọi thì mỗi người có bộ mục riêng (unique theo user_id, key)");
  it.todo("lỗi: gọi ngoài withUserContext của chính người đó bị RLS từ chối khi chèn");
});

describe("readSickDates", () => {
  it.todo("trả các ngày trong from…to (gồm hai đầu) có entry của mục sick");
  it.todo("bỏ qua ngày chỉ có entry của mục khác và ngày skipped");
  it.todo("mục sick đã tắt vẫn tính ngày đã ghi trước đó");
  it.todo("không thấy entry của người khác (RLS và điều kiện user_id)");
  it.todo("biên: from bằng to trả tối đa một ngày; khoảng không có gì trả tập rỗng");
});
