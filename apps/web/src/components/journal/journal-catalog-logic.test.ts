import type { JournalItem } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import {
  buildCreateRequest,
  buildUpdateRequest,
  catalogItemDetail,
  defaultKindFor,
  emptyItemForm,
  itemToForm,
  moveItem,
  REMINDER_TIME_OPTIONS,
  reminderTimeOptions,
  scaleLegend,
  validateItemForm,
} from "./journal-catalog-logic";

let counter = 0;
function item(partial: Partial<JournalItem> & Pick<JournalItem, "name" | "category" | "kind">): JournalItem {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${counter.toString(16).padStart(12, "0")}`,
    key: null,
    defaultAmount: null,
    unit: null,
    enabled: true,
    isPrivate: false,
    sortOrder: counter,
    archived: false,
    ...partial,
  };
}

const zinc = item({ key: "zinc", name: "Kẽm", category: "supplement", kind: "dose", defaultAmount: 15, unit: "mg" });
const magnesium = item({
  key: "magnesium",
  name: "Magie",
  category: "supplement",
  kind: "dose",
  defaultAmount: 400,
  unit: "mg",
});
const alcohol = item({ key: "alcohol", name: "Rượu bia", category: "activity", kind: "check", isPrivate: true });
const coffee = item({
  key: "coffee",
  name: "Cà phê",
  category: "supplement",
  kind: "dose",
  defaultAmount: 1,
  unit: "tach",
});
const ITEMS = [zinc, magnesium, alcohol, coffee];

describe("sắp xếp trong nhóm", () => {
  it("đưa Magie lên: đổi chỗ với Kẽm, trả đủ id mọi nhóm theo thứ tự mới", () => {
    const result = moveItem(ITEMS, magnesium.id, "up");
    expect(result?.ids).toEqual([magnesium.id, zinc.id, coffee.id, alcohol.id]);
    expect(result?.position).toBe(1);
    expect(result?.items.find((i) => i.id === magnesium.id)?.sortOrder).toBeLessThan(
      result?.items.find((i) => i.id === zinc.id)?.sortOrder ?? 0,
    );
  });
  it("đưa mục đầu nhóm lên hoặc mục cuối nhóm xuống không đổi gì", () => {
    expect(moveItem(ITEMS, zinc.id, "up")).toBeNull();
    expect(moveItem(ITEMS, coffee.id, "down")).toBeNull();
    expect(moveItem(ITEMS, alcohol.id, "up")).toBeNull();
  });
  it("không vượt sang nhóm khác", () => {
    expect(moveItem(ITEMS, coffee.id, "down")).toBeNull();
  });
});

describe("dòng danh mục", () => {
  it("dose hiện liều mặc định, quantity hiện đơn vị, check, scale, note hiện cách ghi", () => {
    expect(catalogItemDetail({ ...zinc, defaultAmount: 1000 })).toBe("1.000 mg");
    expect(
      catalogItemDetail(item({ name: "Nước", key: "water", category: "tracking", kind: "quantity", unit: "ml" })),
    ).toBe("Số lượng · ml");
    expect(catalogItemDetail(alcohol)).toBe("Có / không");
    expect(catalogItemDetail(item({ name: "Năng lượng", key: "energy", category: "tracking", kind: "scale" }))).toBe(
      "Thang 1–5",
    );
    expect(catalogItemDetail(item({ name: "Ghi chú", key: "note", category: "tracking", kind: "note" }))).toBe(
      "Ghi chú chữ",
    );
  });
  it("mục riêng có tiền tố 'Mục của bạn · '", () => {
    expect(catalogItemDetail(item({ name: "Đi bộ sau ăn", category: "activity", kind: "check" }))).toBe(
      "Mục của bạn · Có / không",
    );
  });
  it("chú thích hai đầu thang theo khoá mục", () => {
    expect(scaleLegend("energy")).toEqual(["Rất mệt", "Rất khoẻ"]);
    expect(scaleLegend("soreness")).toEqual(["Không đau", "Đau nhiều"]);
    expect(scaleLegend(null)).toEqual(["Thấp nhất", "Cao nhất"]);
  });
});

describe("tấm sửa và thêm mục", () => {
  it("đổi nhóm đổi cách ghi mặc định khi người dùng chưa tự chọn", () => {
    expect(defaultKindFor("supplement")).toBe("dose");
    expect(defaultKindFor("activity")).toBe("check");
    expect(defaultKindFor("tracking")).toBe("scale");
  });
  it("tên trống báo 'Nhập tên mục.'; liều 0 hoặc quá 100.000 báo lỗi liều", () => {
    expect(validateItemForm({ ...emptyItemForm(), name: "  " }, { custom: true }).name).toBe("Nhập tên mục.");
    const form = { ...emptyItemForm(), name: "Vitamin C", amountText: "0" };
    expect(validateItemForm(form, { custom: true }).amount).toBe("Liều phải lớn hơn 0 và không quá 100.000.");
    expect(validateItemForm({ ...form, amountText: "100001" }, { custom: true }).amount).toBeTruthy();
    expect(validateItemForm({ ...form, amountText: "500" }, { custom: true })).toEqual({});
  });
  it("sửa Kẽm 15 → 25 mg chỉ gửi trường đã đổi", () => {
    const form = { ...itemToForm(zinc), amountText: "25" };
    expect(buildUpdateRequest(zinc, form)).toEqual({ defaultAmount: 25 });
    expect(buildUpdateRequest(zinc, itemToForm(zinc))).toBeNull();
  });
  it("mục có sẵn không gửi tên; mục riêng gửi tên đã cắt khoảng trắng", () => {
    const custom = item({ name: "Vitamin C", category: "supplement", kind: "check" });
    expect(buildUpdateRequest(zinc, { ...itemToForm(zinc), name: "Kẽm mới" })).toBeNull();
    expect(buildUpdateRequest(custom, { ...itemToForm(custom), name: " Vitamin C 500 " })).toEqual({
      name: "Vitamin C 500",
    });
  });
  it("thêm mục kiểu có liều gửi đơn vị và liều; kiểu check không gửi liều", () => {
    const form = { ...emptyItemForm(), name: "Vitamin C", amountText: "500", unit: "mg" as const };
    expect(buildCreateRequest(form)).toEqual({
      name: "Vitamin C",
      category: "supplement",
      kind: "dose",
      defaultAmount: 500,
      unit: "mg",
      enabled: true,
      isPrivate: false,
    });
    expect(buildCreateRequest({ ...form, category: "activity", kind: "check" })).toEqual({
      name: "Vitamin C",
      category: "activity",
      kind: "check",
      enabled: true,
      isPrivate: false,
    });
  });
});

describe("giờ nhắc", () => {
  it("18:00 tới 23:30, bước 15 phút", () => {
    expect(REMINDER_TIME_OPTIONS[0]).toBe("18:00");
    expect(REMINDER_TIME_OPTIONS.at(-1)).toBe("23:30");
    expect(REMINDER_TIME_OPTIONS).toHaveLength(23);
    expect(REMINDER_TIME_OPTIONS).toContain("22:15");
  });
  it("giờ đang lưu ngoài danh sách vẫn hiện để không đổi ngầm", () => {
    expect(reminderTimeOptions("21:40")).toContain("21:40");
    expect(reminderTimeOptions("22:00")).toHaveLength(23);
  });
});

describe("panel danh mục (kiểm bằng mắt và Playwright)", () => {
  it.todo("bật, tắt lưu ngay; công tắc busy tới khi API trả; lỗi thì trả lại và hiện lỗi chung");
  it.todo("sau khi sắp xếp vùng aria-live đọc 'Đã đưa Kẽm lên vị trí 1 trong Thực phẩm chức năng.'");
  it.todo("đủ 60 mục thì nút Thêm mục vô hiệu và gợi ý 'Đã đủ 60 mục…'");
  it.todo("mục có sẵn không có nút Lưu trữ mục; mục Ốm / mệt có gợi ý nên giữ bật");
});
