import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  isJournalAmountKind,
  JOURNAL_LIMITS,
  JournalItemSchema,
  type CreateJournalItemRequest,
  type JournalItem,
  type ReorderJournalItemsRequest,
  type UpdateJournalItemRequest,
} from "@kinetiq/contracts";
import { ensureJournalPresets, journalEntries, journalItems, type UserTransaction } from "@kinetiq/db";
import { and, asc, count, eq, isNull, max, sql } from "drizzle-orm";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { JOURNAL_ITEM_NOT_FOUND_MESSAGE, journalBadRequest } from "./journal-body.pipe.js";

export const JOURNAL_ITEMS_FULL_MESSAGE = `Danh mục đã đủ ${JOURNAL_LIMITS.itemsMax} mục (tính cả mục đã xoá). Hãy tắt bớt mục không dùng thay vì thêm mới.`;
export const JOURNAL_PRESET_DELETE_MESSAGE = "Mục có sẵn không xoá được, chỉ tắt được.";
export const JOURNAL_PRESET_RENAME_MESSAGE = "Mục có sẵn không đổi tên được.";
export const JOURNAL_PRESET_KIND_MESSAGE = "Mục có sẵn không đổi nhóm hay kiểu được.";
export const JOURNAL_KIND_LOCKED_MESSAGE = "Mục đã có nhật ký nên không đổi nhóm hay kiểu được. Hãy tạo mục mới.";
export const JOURNAL_UNIT_REQUIRED_MESSAGE = "Cần chọn đơn vị cho mục có liều hoặc số lượng.";
export const JOURNAL_NO_AMOUNT_MESSAGE = "Kiểu mục này không có liều.";
export const JOURNAL_NO_UNIT_MESSAGE = "Kiểu mục này không có đơn vị.";
export const JOURNAL_REORDER_MESSAGE = "Danh sách sắp xếp phải gồm đúng các mục đang có trong danh mục, mỗi mục một lần.";

const columns = {
  id: journalItems.id,
  key: journalItems.key,
  name: journalItems.name,
  category: journalItems.category,
  kind: journalItems.kind,
  defaultAmount: journalItems.defaultAmount,
  unit: journalItems.unit,
  enabled: journalItems.enabled,
  isPrivate: journalItems.isPrivate,
  sortOrder: journalItems.sortOrder,
  archivedAt: journalItems.archivedAt,
};

type Row = {
  id: string;
  key: string | null;
  name: string;
  category: string;
  kind: string;
  defaultAmount: number | null;
  unit: string | null;
  enabled: boolean;
  isPrivate: boolean;
  sortOrder: number;
  archivedAt: Date | null;
};

/** Dòng DB sang hợp đồng; dữ liệu lệch hợp đồng (sửa tay trong DB) thành lỗi 500 thay vì trả sai. */
export function toJournalItem({ archivedAt, ...row }: Row): JournalItem {
  return JournalItemSchema.parse({ ...row, archived: archivedAt !== null });
}

const conflict = (message: string) => new ApiException(HttpStatus.CONFLICT, "VALIDATION_FAILED", message, [{ path: "", message }]);
const notFound = () => new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", JOURNAL_ITEM_NOT_FOUND_MESSAGE);

/**
 * Danh mục nhật ký của chính người gọi: bộ mục có sẵn (tạo khi mở lần đầu) và mục riêng. Đọc và ghi qua
 * `UserContextService` (RLS) và luôn lọc theo mã của phiên, vì RLS cho Admin đọc dòng của người khác.
 */
@Injectable()
export class JournalItemsService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** Tạo mục có sẵn còn thiếu rồi trả mục chưa lưu trữ theo `sortOrder`. */
  list(session: UserContextSession): Promise<JournalItem[]> {
    return this.userContext.run(session, async (tx) => {
      await ensureJournalPresets(tx, session.user.id);
      return this.active(tx, session);
    });
  }

  /** Thêm mục riêng vào cuối danh mục; đủ 60 mục (kể cả mục đã lưu trữ) thì 409. */
  create(session: UserContextSession, request: CreateJournalItemRequest): Promise<JournalItem> {
    const userId = session.user.id;
    return this.userContext.run(session, async (tx) => {
      // Khoá theo người dùng để hai lần thêm cùng lúc không cùng lọt qua giới hạn số mục.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`journal_items:${userId}`}))`);
      await ensureJournalPresets(tx, userId);
      const [stats] = await tx
        .select({ total: count(), lastOrder: max(journalItems.sortOrder) })
        .from(journalItems)
        .where(eq(journalItems.userId, userId));
      if ((stats?.total ?? 0) >= JOURNAL_LIMITS.itemsMax) throw conflict(JOURNAL_ITEMS_FULL_MESSAGE);
      const amountKind = isJournalAmountKind(request.kind);
      const [row] = await tx
        .insert(journalItems)
        .values({
          userId,
          key: null,
          name: request.name,
          category: request.category,
          kind: request.kind,
          defaultAmount: amountKind ? (request.defaultAmount ?? null) : null,
          unit: amountKind ? (request.unit ?? null) : null,
          enabled: request.enabled ?? true,
          isPrivate: request.isPrivate ?? false,
          sortOrder: (stats?.lastOrder ?? -1) + 1,
        })
        .returning(columns);
      if (!row) throw new Error("JournalItemsService: insert không trả về dòng nào");
      return toJournalItem(row as Row);
    });
  }

  /**
   * Sửa một phần mục chưa lưu trữ. Tên, nhóm và kiểu chỉ đổi được ở mục riêng (khoá `key` của mục có sẵn mang
   * nghĩa cố định cho điểm và phân tích); nhóm, kiểu chỉ đổi khi mục chưa có entry nào. Liều và đơn vị được kiểm
   * trên mục sau khi gộp: đổi sang kiểu không có liều thì liều và đơn vị cũ tự bỏ.
   */
  update(session: UserContextSession, id: string, request: UpdateJournalItemRequest): Promise<JournalItem> {
    return this.userContext.run(session, async (tx) => {
      const current = await this.findActive(tx, session, id);
      const isPreset = current.key !== null;
      if (isPreset && request.name !== undefined && request.name !== current.name) {
        throw journalBadRequest([{ path: "name", message: JOURNAL_PRESET_RENAME_MESSAGE }]);
      }
      const category = request.category ?? current.category;
      const kind = request.kind ?? current.kind;
      const reshaped = category !== current.category || kind !== current.kind;
      if (reshaped && isPreset) throw journalBadRequest([{ path: "kind", message: JOURNAL_PRESET_KIND_MESSAGE }]);
      if (reshaped && (await this.hasEntries(tx, session, id))) throw conflict(JOURNAL_KIND_LOCKED_MESSAGE);

      const amountKind = isJournalAmountKind(kind as JournalItem["kind"]);
      const kindChanged = kind !== current.kind;
      const keep = <T>(sent: T | undefined, stored: T): T | null =>
        sent !== undefined ? sent : amountKind || !kindChanged ? stored : null;
      const defaultAmount = keep(request.defaultAmount, current.defaultAmount);
      const unit = keep(request.unit, current.unit);
      if (amountKind && unit === null) throw journalBadRequest([{ path: "unit", message: JOURNAL_UNIT_REQUIRED_MESSAGE }]);
      if (!amountKind && defaultAmount !== null) {
        throw journalBadRequest([{ path: "defaultAmount", message: JOURNAL_NO_AMOUNT_MESSAGE }]);
      }
      if (!amountKind && unit !== null) throw journalBadRequest([{ path: "unit", message: JOURNAL_NO_UNIT_MESSAGE }]);

      const [row] = await tx
        .update(journalItems)
        .set({
          name: request.name ?? current.name,
          category,
          kind,
          defaultAmount,
          unit,
          enabled: request.enabled ?? current.enabled,
          isPrivate: request.isPrivate ?? current.isPrivate,
          updatedAt: new Date(),
        })
        .where(this.mine(session, id))
        .returning(columns);
      if (!row) throw notFound();
      return toJournalItem(row as Row);
    });
  }

  /** Thứ tự mới; danh sách phải gồm đúng các mục chưa lưu trữ. Trả danh mục theo thứ tự mới. */
  reorder(session: UserContextSession, request: ReorderJournalItemsRequest): Promise<JournalItem[]> {
    return this.userContext.run(session, async (tx) => {
      const current = await tx
        .select({ id: journalItems.id })
        .from(journalItems)
        .where(and(eq(journalItems.userId, session.user.id), isNull(journalItems.archivedAt)))
        .for("update");
      const known = new Set(current.map((row) => row.id));
      if (known.size !== request.ids.length || request.ids.some((id) => !known.has(id))) {
        throw journalBadRequest([{ path: "ids", message: JOURNAL_REORDER_MESSAGE }]);
      }
      for (const [sortOrder, id] of request.ids.entries()) {
        await tx.update(journalItems).set({ sortOrder, updatedAt: new Date() }).where(this.mine(session, id));
      }
      return this.active(tx, session);
    });
  }

  /** "Xoá" mục riêng bằng cách lưu trữ, entry cũ giữ nguyên; mục có sẵn thì 409. */
  async archive(session: UserContextSession, id: string): Promise<void> {
    await this.userContext.run(session, async (tx) => {
      const current = await this.findActive(tx, session, id);
      if (current.key !== null) throw conflict(JOURNAL_PRESET_DELETE_MESSAGE);
      await tx.update(journalItems).set({ archivedAt: new Date(), updatedAt: new Date() }).where(this.mine(session, id));
    });
  }

  private mine(session: UserContextSession, id: string) {
    return and(eq(journalItems.userId, session.user.id), eq(journalItems.id, id));
  }

  private async active(tx: UserTransaction, session: UserContextSession): Promise<JournalItem[]> {
    const rows = await tx
      .select(columns)
      .from(journalItems)
      .where(and(eq(journalItems.userId, session.user.id), isNull(journalItems.archivedAt)))
      .orderBy(asc(journalItems.sortOrder), asc(journalItems.createdAt), asc(journalItems.id));
    return (rows as Row[]).map(toJournalItem);
  }

  /** Mục chưa lưu trữ của chính người gọi, khoá dòng tới hết giao dịch; không có (kể cả của người khác) thì 404. */
  private async findActive(tx: UserTransaction, session: UserContextSession, id: string): Promise<Row> {
    const [row] = await tx
      .select(columns)
      .from(journalItems)
      .where(and(this.mine(session, id), isNull(journalItems.archivedAt)))
      .limit(1)
      .for("update");
    if (!row) throw notFound();
    return row as Row;
  }

  private async hasEntries(tx: UserTransaction, session: UserContextSession, id: string): Promise<boolean> {
    const rows = await tx
      .select({ itemId: journalEntries.itemId })
      .from(journalEntries)
      .where(and(eq(journalEntries.userId, session.user.id), eq(journalEntries.itemId, id)))
      .limit(1);
    return rows.length > 0;
  }
}
