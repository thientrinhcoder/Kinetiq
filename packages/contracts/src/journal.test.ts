import { describe, expect, it } from "vitest";
import {
  CreateJournalItemRequestSchema,
  JOURNAL_UNIT_LABELS,
  JournalPromptSchema,
  JournalSettingsSchema,
  JournalUnitSchema,
  PutJournalDayRequestSchema,
  PutJournalSettingsRequestSchema,
  ReorderJournalItemsRequestSchema,
  UpdateJournalItemRequestSchema,
} from "./journal.js";

const ZINC = "0b9f3a52-6c1e-4d8a-9f21-3e5b7c9d1a01";
const SICK = "0b9f3a52-6c1e-4d8a-9f21-3e5b7c9d1a02";

describe("JournalUnitSchema và JOURNAL_UNIT_LABELS", () => {
  it("đủ chín đơn vị, mã không dấu có nhãn tiếng Việt", () => {
    expect(JournalUnitSchema.options).toEqual(["mg", "g", "mcg", "IU", "ml", "vien", "goi", "tach", "kcal"]);
    expect(JOURNAL_UNIT_LABELS.vien).toBe("viên");
    expect(JOURNAL_UNIT_LABELS.goi).toBe("gói");
    expect(JOURNAL_UNIT_LABELS.tach).toBe("tách");
  });
});

describe("CreateJournalItemRequestSchema", () => {
  it("nhận mục riêng kiểu dose có liều 500 mg", () => {
    const body = { name: "Vitamin C", category: "supplement", kind: "dose", defaultAmount: 500, unit: "mg" };
    expect(CreateJournalItemRequestSchema.parse(body)).toEqual(body);
  });

  it("nhận mục riêng kiểu check không có liều", () => {
    expect(CreateJournalItemRequestSchema.safeParse({ name: "Đi bộ sau ăn", category: "activity", kind: "check" }).success).toBe(true);
  });

  it("chặn tên rỗng và tên dài hơn 40 ký tự", () => {
    expect(CreateJournalItemRequestSchema.safeParse({ name: "   ", category: "activity", kind: "check" }).success).toBe(false);
    expect(CreateJournalItemRequestSchema.safeParse({ name: "a".repeat(41), category: "activity", kind: "check" }).success).toBe(false);
  });

  it("kiểu dose hoặc quantity thiếu đơn vị bị chặn", () => {
    expect(CreateJournalItemRequestSchema.safeParse({ name: "Nước dừa", category: "tracking", kind: "quantity" }).success).toBe(false);
  });

  it("kiểu check, scale, note có liều hoặc đơn vị bị chặn", () => {
    expect(CreateJournalItemRequestSchema.safeParse({ name: "Ngủ trưa", category: "activity", kind: "check", unit: "mg" }).success).toBe(false);
    expect(CreateJournalItemRequestSchema.safeParse({ name: "Căng thẳng", category: "tracking", kind: "scale", defaultAmount: 3 }).success).toBe(false);
  });

  it("chặn liều 0, liều âm và liều quá 100.000", () => {
    for (const defaultAmount of [0, -5, 100_001]) {
      expect(CreateJournalItemRequestSchema.safeParse({ name: "Sắt", category: "supplement", kind: "dose", defaultAmount, unit: "mg" }).success).toBe(false);
    }
  });

  it("liều nhỏ hơn 0,01 hoặc lẻ quá hai chữ số thập phân bị chặn; 0,01 và 12,5 được nhận", () => {
    const body = (defaultAmount: number) => ({ name: "Sắt", category: "supplement", kind: "dose", defaultAmount, unit: "mg" });
    for (const amount of [0.001, 0.004, 1.234]) expect(CreateJournalItemRequestSchema.safeParse(body(amount)).success).toBe(false);
    for (const amount of [0.01, 12.5, 33.33, 100_000]) expect(CreateJournalItemRequestSchema.safeParse(body(amount)).success).toBe(true);
    expect(UpdateJournalItemRequestSchema.safeParse({ defaultAmount: 0.001 }).success).toBe(false);
  });

  it("không nhận trường lạ như key (chỉ mục có sẵn mới có key)", () => {
    expect(CreateJournalItemRequestSchema.safeParse({ name: "Kẽm", category: "supplement", kind: "dose", unit: "mg", key: "zinc" }).success).toBe(false);
  });
});

describe("UpdateJournalItemRequestSchema", () => {
  it("nhận đổi liều mặc định Kẽm từ 15 sang 25", () => {
    expect(UpdateJournalItemRequestSchema.parse({ defaultAmount: 25 })).toEqual({ defaultAmount: 25 });
  });

  it("thân rỗng bị chặn", () => {
    expect(UpdateJournalItemRequestSchema.safeParse({}).success).toBe(false);
  });

  it.todo("không nhận trường lạ như archived hay sortOrder (lưu trữ đi qua DELETE, thứ tự qua PUT order)");
});

describe("ReorderJournalItemsRequestSchema", () => {
  it("chặn danh sách id trùng", () => {
    expect(ReorderJournalItemsRequestSchema.safeParse({ ids: [ZINC, ZINC] }).success).toBe(false);
    expect(ReorderJournalItemsRequestSchema.safeParse({ ids: [SICK, ZINC] }).success).toBe(true);
  });
  it.todo("chặn id không phải uuid và danh sách rỗng");
});

describe("PutJournalDayRequestSchema", () => {
  it("nhận một ngày gồm Kẽm 25 mg và Ốm / mệt", () => {
    const body = { entries: [{ itemId: ZINC, amount: 25, unit: "mg" }, { itemId: SICK }] };
    expect(PutJournalDayRequestSchema.parse(body)).toEqual(body);
  });

  it("nhận mảng rỗng: ngày đã ghi nhưng không tích mục nào", () => {
    expect(PutJournalDayRequestSchema.safeParse({ entries: [] }).success).toBe(true);
  });

  it("một mục xuất hiện hai lần trong ngày bị chặn", () => {
    expect(PutJournalDayRequestSchema.safeParse({ entries: [{ itemId: ZINC }, { itemId: ZINC, amount: 15 }] }).success).toBe(false);
  });

  it("thang ngoài 1–5 hoặc không nguyên bị chặn", () => {
    for (const value of [0, 6, 2.5]) {
      expect(PutJournalDayRequestSchema.safeParse({ entries: [{ itemId: ZINC, value }] }).success).toBe(false);
    }
  });

  it("liều trong entry nhỏ hơn 0,01 hoặc lẻ quá hai chữ số thập phân bị chặn", () => {
    for (const amount of [0.001, 0.004, 1.234]) {
      expect(PutJournalDayRequestSchema.safeParse({ entries: [{ itemId: ZINC, amount }] }).success).toBe(false);
    }
    expect(PutJournalDayRequestSchema.safeParse({ entries: [{ itemId: ZINC, amount: 1.23 }] }).success).toBe(true);
  });

  it("ghi chú dài hơn 500 ký tự bị chặn", () => {
    expect(PutJournalDayRequestSchema.safeParse({ entries: [{ itemId: ZINC, text: "ă".repeat(501) }] }).success).toBe(false);
  });

  it.todo("thiếu entries hoặc có trường lạ ở thân hay ở entry bị chặn (strict)");
});

describe("JournalSettingsSchema", () => {
  it("nhận 22:00 và 21:30, chặn 24:00 và 9:30", () => {
    expect(JournalSettingsSchema.safeParse({ reminderTime: "22:00", autoPrompt: true }).success).toBe(true);
    expect(JournalSettingsSchema.safeParse({ reminderTime: "21:30", autoPrompt: false }).success).toBe(true);
    expect(JournalSettingsSchema.safeParse({ reminderTime: "24:00", autoPrompt: true }).success).toBe(false);
    expect(JournalSettingsSchema.safeParse({ reminderTime: "9:30", autoPrompt: true }).success).toBe(false);
  });
});

describe("PutJournalSettingsRequestSchema", () => {
  it("giờ nhắc chỉ nhận 18:00–23:30, bước 15 phút", () => {
    for (const reminderTime of ["18:00", "21:45", "22:00", "23:30"]) {
      expect(PutJournalSettingsRequestSchema.safeParse({ reminderTime, autoPrompt: true }).success).toBe(true);
    }
    for (const reminderTime of ["05:00", "01:00", "17:45", "23:45", "22:10", "24:00"]) {
      expect(PutJournalSettingsRequestSchema.safeParse({ reminderTime, autoPrompt: true }).success).toBe(false);
    }
  });

  it("schema đọc vẫn nhận giờ đã lưu ngoài khoảng chọn để không lỗi khi đọc", () => {
    expect(JournalSettingsSchema.safeParse({ reminderTime: "05:00", autoPrompt: true }).success).toBe(true);
  });

  it("không nhận trường lạ", () => {
    expect(PutJournalSettingsRequestSchema.safeParse({ reminderTime: "22:00", autoPrompt: true, userId: "u-b" }).success).toBe(false);
  });
});

describe("JournalPromptSchema", () => {
  it("nhận null, form cuối ngày và thẻ điền bù", () => {
    expect(JournalPromptSchema.parse(null)).toBeNull();
    expect(JournalPromptSchema.parse({ kind: "evening", date: "2026-12-14" })).toEqual({ kind: "evening", date: "2026-12-14" });
    expect(JournalPromptSchema.safeParse({ kind: "backfill", date: "2026-12-13" }).success).toBe(true);
    expect(JournalPromptSchema.safeParse({ kind: "morning", date: "2026-12-13" }).success).toBe(false);
  });
});

describe("JournalDaySchema", () => {
  it.todo("ngày empty và skipped có entries rỗng; ngày filled giữ đúng thứ tự entry API trả");
  it.todo("entry đã lưu có đủ bốn trường amount, unit, value, text (null khi không thuộc kiểu mục)");
});
