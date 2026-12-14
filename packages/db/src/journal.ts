// Bộ mục nhật ký có sẵn và các truy vấn nhật ký dùng chung giữa API và worker. Gọi bên trong
// `withUserContext` của chính người sở hữu (RLS).
import { and, eq, gte, lte } from "drizzle-orm";
import {
  journalEntries,
  journalItems,
  type JournalCategoryValue,
  type JournalItemKindValue,
  type JournalUnitValue,
} from "./schema/health.js";
import type { UserTransaction } from "./with-user-context.js";

/** Khoá của mục "Ốm / mệt": ngày có entry của mục này là ngày ốm trong công thức điểm. */
export const JOURNAL_SICK_KEY = "sick";

export interface JournalPreset {
  key: string;
  name: string;
  category: JournalCategoryValue;
  kind: JournalItemKindValue;
  defaultAmount: number | null;
  unit: JournalUnitValue | null;
  enabled: boolean;
  isPrivate: boolean;
}

const dose = (key: string, name: string, defaultAmount: number, unit: JournalUnitValue, enabled = false): JournalPreset => ({
  key,
  name,
  category: "supplement",
  kind: "dose",
  defaultAmount,
  unit,
  enabled,
  isPrivate: false,
});

const activity = (key: string, name: string, enabled: boolean, isPrivate = false): JournalPreset => ({
  key,
  name,
  category: "activity",
  kind: "check",
  defaultAmount: null,
  unit: null,
  enabled,
  isPrivate,
});

const tracking = (
  key: string,
  name: string,
  kind: "quantity" | "scale" | "note",
  unit: JournalUnitValue | null = null,
  isPrivate = false,
): JournalPreset => ({ key, name, category: "tracking", kind, defaultAmount: null, unit, enabled: false, isPrivate });

/** Bộ mục có sẵn, theo đúng thứ tự hiển thị lần đầu; `key` cố định, không bao giờ đổi. */
export const JOURNAL_PRESETS: readonly JournalPreset[] = [
  dose("zinc", "Kẽm", 15, "mg"),
  dose("magnesium", "Magie", 400, "mg"),
  dose("calcium", "Canxi", 500, "mg"),
  dose("omega3", "Omega-3", 1000, "mg"),
  dose("vitamin_d", "Vitamin D", 1000, "IU"),
  dose("tea", "Trà", 1, "tach"),
  dose("coffee", "Cà phê", 1, "tach", true),
  activity("alcohol", "Rượu bia", true, true),
  activity("stretching", "Giãn cơ", true),
  activity("massage", "Massage", false),
  activity("meditation", "Thiền", false),
  activity("physio", "Vật lý trị liệu", false),
  activity("sex", "Quan hệ tình dục", false, true),
  activity("sauna", "Xông hơi", false),
  activity(JOURNAL_SICK_KEY, "Ốm / mệt", true),
  tracking("meal", "Bữa ăn", "quantity", "kcal"),
  tracking("water", "Nước", "quantity", "ml"),
  tracking("energy", "Năng lượng", "scale"),
  tracking("mood", "Tâm trạng", "scale"),
  tracking("soreness", "Đau cơ", "scale"),
  tracking("note", "Ghi chú", "note", null, true),
];

/**
 * Chèn các mục có sẵn người dùng còn thiếu (`on conflict (user_id, key) do nothing`), giữ nguyên mục đã có kể
 * cả khi người dùng đã sửa liều, tắt hay sắp xếp lại. Mục mới nhận `sort_order` theo vị trí trong bộ có sẵn.
 * Trả số mục vừa chèn.
 */
export async function ensureJournalPresets(tx: UserTransaction, userId: string): Promise<number> {
  const inserted = await tx
    .insert(journalItems)
    .values(JOURNAL_PRESETS.map((preset, sortOrder) => ({ ...preset, userId, sortOrder })))
    .onConflictDoNothing({ target: [journalItems.userId, journalItems.key] })
    .returning({ id: journalItems.id });
  return inserted.length;
}

/** Các ngày (YYYY-MM-DD, gồm hai đầu `from…to`) có entry của mục `sick`, tức ngày ốm. */
export async function readSickDates(tx: UserTransaction, userId: string, from: string, to: string): Promise<Set<string>> {
  const rows = await tx
    .select({ date: journalEntries.date })
    .from(journalEntries)
    .innerJoin(journalItems, and(eq(journalItems.userId, journalEntries.userId), eq(journalItems.id, journalEntries.itemId)))
    .where(
      and(
        eq(journalEntries.userId, userId),
        eq(journalItems.key, JOURNAL_SICK_KEY),
        gte(journalEntries.date, from),
        lte(journalEntries.date, to),
      ),
    );
  return new Set(rows.map((r) => r.date));
}
