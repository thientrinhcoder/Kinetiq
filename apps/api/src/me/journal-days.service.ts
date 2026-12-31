import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  DEFAULT_JOURNAL_SETTINGS,
  JournalDaySchema,
  JournalSettingsSchema,
  type JournalDay,
  type JournalDayStatus,
  type JournalEntryInput,
  type JournalItemKind,
  type JournalPrompt,
  type JournalSettings,
  type JournalUnit,
  type PutJournalDayRequest,
} from "@kinetiq/contracts";
import {
  JOURNAL_SICK_KEY,
  journalDays,
  journalEntries,
  journalItems,
  notificationPrefs,
  readSickDates,
  type UserTransaction,
} from "@kinetiq/db";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt, lte, ne, notInArray, or, sql } from "drizzle-orm";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { shiftDate } from "../today/today-date.js";
import { journalBadRequest, type JournalDateRange } from "./journal-body.pipe.js";
import { journalPrompt, journalPromptDates, writableJournalRange } from "./journal-prompt.js";
import { recomputeDayCount, RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";

export const JOURNAL_FUTURE_MESSAGE = "Chưa ghi được nhật ký cho ngày này: ngày nhật ký hiện tại chưa tới (trước 04:00 vẫn tính là hôm qua).";
export const JOURNAL_TOO_OLD_MESSAGE = "Chỉ ghi hoặc sửa được nhật ký trong 60 ngày gần nhất.";
export const JOURNAL_SKIP_FILLED_MESSAGE = "Ngày này đã có nhật ký nên không bỏ qua được.";
export const JOURNAL_SUGGESTION_NOT_FOUND_MESSAGE = "Chưa có ngày nào đã ghi nhật ký trước ngày này để dùng lại.";
export const JOURNAL_ENTRY_ITEM_MESSAGE = "Mục này không có trong danh mục của bạn hoặc đã bị xoá.";
export const JOURNAL_CHECK_VALUE_MESSAGE = "Mục có/không không nhận giá trị kèm theo.";
export const JOURNAL_AMOUNT_ONLY_MESSAGE = "Mục có liều hoặc số lượng chỉ nhận amount và unit.";
export const JOURNAL_QUANTITY_REQUIRED_MESSAGE = "Cần nhập số lượng cho mục này.";
export const JOURNAL_SCALE_REQUIRED_MESSAGE = "Cần chọn mức từ 1 đến 5 cho mục này, và chỉ gửi value.";
export const JOURNAL_NOTE_REQUIRED_MESSAGE = "Cần nhập ghi chú cho mục này, và chỉ gửi text.";

/** Thông báo khi không xếp được job tính lại: nhật ký chưa đổi, người dùng chỉ cần lưu lại. */
export const JOURNAL_RECOMPUTE_UNAVAILABLE_MESSAGE =
  "Chưa lưu được nhật ký vì hệ thống tạm chưa tính lại được điểm. Nhật ký của bạn chưa thay đổi, hãy thử lại sau ít phút.";

interface ItemRule {
  id: string;
  key: string | null;
  kind: string;
  defaultAmount: number | null;
  unit: string | null;
}

interface EntryValues {
  itemId: string;
  amount: number | null;
  unit: JournalUnit | null;
  value: number | null;
  text: string | null;
}

const has = (v: unknown) => v !== undefined && v !== null;

/**
 * Entry gửi lên sang giá trị lưu theo kiểu mục: `check` không có giá trị; `dose` bỏ trống liều hoặc đơn vị thì lấy
 * mặc định của mục; `quantity` bắt buộc `amount`, đơn vị mặc định của mục; `scale` bắt buộc `value`; `note` bắt
 * buộc `text`. Sai thì trả câu lỗi tiếng Việt.
 */
export function entryValues(entry: JournalEntryInput, item: ItemRule): EntryValues | string {
  const none = { itemId: item.id, amount: null, unit: null, value: null, text: null };
  const amountOnly = !has(entry.value) && !has(entry.text);
  switch (item.kind as JournalItemKind) {
    case "check":
      return amountOnly && !has(entry.amount) && !has(entry.unit) ? none : JOURNAL_CHECK_VALUE_MESSAGE;
    case "dose":
    case "quantity": {
      if (!amountOnly) return JOURNAL_AMOUNT_ONLY_MESSAGE;
      if (item.kind === "quantity" && !has(entry.amount)) return JOURNAL_QUANTITY_REQUIRED_MESSAGE;
      return {
        ...none,
        amount: entry.amount ?? item.defaultAmount,
        unit: entry.unit ?? (item.unit as JournalUnit | null),
      };
    }
    case "scale":
      return has(entry.value) && !has(entry.amount) && !has(entry.unit) && !has(entry.text)
        ? { ...none, value: entry.value ?? null }
        : JOURNAL_SCALE_REQUIRED_MESSAGE;
    case "note":
      return has(entry.text) && !has(entry.amount) && !has(entry.unit) && !has(entry.value)
        ? { ...none, text: entry.text ?? null }
        : JOURNAL_NOTE_REQUIRED_MESSAGE;
    default:
      throw new Error(`JournalDaysService: kiểu mục lạ "${item.kind}"`);
  }
}

const entryColumns = {
  date: journalEntries.date,
  itemId: journalEntries.itemId,
  amount: journalEntries.amount,
  unit: journalEntries.unit,
  value: journalEntries.value,
  text: journalEntries.text,
};

type EntryRow = { date: string } & Omit<EntryValues, "unit"> & { unit: string | null };

function toDay(date: string, status: JournalDayStatus, entries: EntryRow[]): JournalDay {
  return JournalDaySchema.parse({ date, status, entries: entries.map(({ date: _date, ...entry }) => entry) });
}

/**
 * Entry một lần PUT được thay: của ngày `date`, trừ entry của mục đã lưu trữ (lịch sử giữ nguyên, form không gửi lại).
 */
export function replaceableEntries(userId: string, date: string) {
  return and(
    eq(journalEntries.userId, userId),
    eq(journalEntries.date, date),
    notInArray(
      journalEntries.itemId,
      sql`(select ${journalItems.id} from ${journalItems} where ${and(eq(journalItems.userId, userId), isNotNull(journalItems.archivedAt))})`,
    ),
  );
}

/** Cột `time` của Postgres đọc ra `HH:MM:SS`; hợp đồng dùng `HH:MM`. */
const toTimeOfDay = (value: string) => value.slice(0, 5);

/**
 * Nhật ký từng ngày, cài đặt nhắc và lời nhắc của chính người gọi. Đọc và ghi qua `UserContextService` (RLS),
 * luôn lọc theo mã của phiên. Lần ghi làm đổi trạng thái mục "Ốm / mệt" của một ngày thì trong cùng giao dịch xếp
 * job tính lại điểm từ ngày đó tới hôm nay (ít nhất 28 ngày); xếp job lỗi thì rollback và trả 503.
 */
@Injectable()
export class JournalDaysService {
  /** Đồng hồ của máy chủ; test thay bằng thời điểm cố định. */
  now: () => Date = () => new Date();

  constructor(
    @Inject(UserContextService) private readonly userContext: UserContextService,
    @Inject(RecomputeScoresQueueService) private readonly recomputeQueue: RecomputeScoresQueueService,
  ) {}

  /** Mỗi ngày trong khoảng một phần tử, tăng dần; ngày chưa có dòng là `empty`. */
  list(session: UserContextSession, range: JournalDateRange): Promise<JournalDay[]> {
    return this.userContext.run(session, async (tx) => {
      const userId = session.user.id;
      const days = await tx
        .select({ date: journalDays.date, status: journalDays.status })
        .from(journalDays)
        .where(and(eq(journalDays.userId, userId), gte(journalDays.date, range.from), lte(journalDays.date, range.to)));
      const entries = await tx
        .select(entryColumns)
        .from(journalEntries)
        .where(and(eq(journalEntries.userId, userId), gte(journalEntries.date, range.from), lte(journalEntries.date, range.to)))
        .orderBy(asc(journalEntries.date), asc(journalEntries.itemId));
      const statusOf = new Map(days.map((d) => [d.date, d.status as JournalDayStatus]));
      const result: JournalDay[] = [];
      for (let date = range.from; date <= range.to; date = shiftDate(date, 1)) {
        result.push(toDay(date, statusOf.get(date) ?? "empty", (entries as EntryRow[]).filter((e) => e.date === date)));
      }
      return result;
    });
  }

  get(session: UserContextSession, date: string): Promise<JournalDay> {
    return this.userContext.run(session, (tx) => this.readDay(tx, session, date));
  }

  /**
   * Thay cả ngày trong một giao dịch: xoá entry cũ của mục chưa lưu trữ, ghi entry mới, `status = filled`. Entry của
   * mục riêng đã lưu trữ được giữ nguyên (form không còn mục đó nên không gửi lên, và lịch sử phải giữ). Các mục gửi
   * lên được khoá `FOR SHARE` tới hết giao dịch: lần sửa kiểu hay lưu trữ mục chạy cùng lúc phải chờ, nên entry được
   * kiểm theo đúng kiểu mục lúc ghi.
   */
  async put(session: UserContextSession, date: string, request: PutJournalDayRequest): Promise<JournalDay> {
    return this.write(session, date, request, "day");
  }

  /** Thêm hay thay đúng các mục gửi lên, mọi mục khác của ngày giữ nguyên kể cả khi form vừa lưu cùng lúc. */
  async merge(session: UserContextSession, date: string, request: PutJournalDayRequest): Promise<JournalDay> {
    return this.write(session, date, request, "items");
  }

  private async write(session: UserContextSession, date: string, request: PutJournalDayRequest, replace: "day" | "items"): Promise<JournalDay> {
    this.assertWritable(date);
    const userId = session.user.id;
    return this.userContext.run(session, async (tx) => {
      const ids = request.entries.map((e) => e.itemId);
      const items = ids.length
        ? await tx
            .select({
              id: journalItems.id,
              key: journalItems.key,
              kind: journalItems.kind,
              defaultAmount: journalItems.defaultAmount,
              unit: journalItems.unit,
            })
            .from(journalItems)
            .where(and(eq(journalItems.userId, userId), isNull(journalItems.archivedAt), inArray(journalItems.id, ids)))
            .for("share")
        : [];
      const byId = new Map(items.map((item) => [item.id, item]));
      const values: EntryValues[] = [];
      const problems: Array<{ path: string; message: string }> = [];
      request.entries.forEach((entry, index) => {
        const item = byId.get(entry.itemId);
        const result = item ? entryValues(entry, item) : JOURNAL_ENTRY_ITEM_MESSAGE;
        if (typeof result === "string") problems.push({ path: `entries.${index}`, message: `Mục thứ ${index + 1}: ${result}` });
        else values.push(result);
      });
      if (problems.length) throw journalBadRequest(problems);

      // Ghi dòng ngày trước để khoá nó: hai lần lưu cùng ngày nối tiếp nhau, lần sau đọc đúng trạng thái Ốm lần trước.
      await tx
        .insert(journalDays)
        .values({ userId, date, status: "filled" })
        .onConflictDoUpdate({ target: [journalDays.userId, journalDays.date], set: { status: "filled", updatedAt: new Date() } });
      const sickBefore = (await readSickDates(tx, userId, date, date)).has(date);
      const sent = and(eq(journalEntries.userId, userId), eq(journalEntries.date, date), inArray(journalEntries.itemId, ids));
      if (replace === "day") await tx.delete(journalEntries).where(replaceableEntries(userId, date));
      else if (ids.length) await tx.delete(journalEntries).where(sent);
      if (values.length) await tx.insert(journalEntries).values(values.map((v) => ({ ...v, userId, date })));
      const sickAfter = items.some((item) => item.key === JOURNAL_SICK_KEY) || (replace === "items" && sickBefore);
      if (sickBefore !== sickAfter) await this.recomputeFrom(session, tx, date);
      return this.readDay(tx, session, date);
    });
  }

  /**
   * Bỏ qua ngày chưa điền (`status = skipped`, không hỏi lại); ngày đã điền thì 409. Một câu lệnh
   * `insert … on conflict do update … where status <> 'filled'`: khi PUT cùng ngày chạy song song, Postgres chờ dòng
   * của PUT rồi mới quyết, nên không bao giờ ghi đè ngày đã điền và không trả `skipped` cho ngày đã thành `filled`.
   */
  async skip(session: UserContextSession, date: string): Promise<JournalDay> {
    this.assertWritable(date);
    const userId = session.user.id;
    return this.userContext.run(session, async (tx) => {
      // Ngày bỏ qua không có entry nên trạng thái Ốm không đổi, không cần tính lại điểm.
      const written = await tx
        .insert(journalDays)
        .values({ userId, date, status: "skipped" })
        .onConflictDoUpdate({
          target: [journalDays.userId, journalDays.date],
          set: { status: "skipped", updatedAt: new Date() },
          setWhere: ne(journalDays.status, "filled"),
        })
        .returning({ status: journalDays.status });
      if (written.length === 0) {
        throw new ApiException(HttpStatus.CONFLICT, "CONFLICT", JOURNAL_SKIP_FILLED_MESSAGE, [
          { path: "date", message: JOURNAL_SKIP_FILLED_MESSAGE },
        ]);
      }
      return toDay(date, "skipped", []);
    });
  }

  /**
   * Entry của ngày gần nhất trước `date` đã điền, chỉ giữ mục đang bật và chưa lưu trữ, giữ nguyên liều đã ghi
   * (không lấy liều mặc định hiện tại). Bỏ mục "Ốm / mệt": ốm không phải thói quen lặp lại, chép sang thì vô tình
   * đặt trần điểm cho ngày mới. Chưa có ngày nào đã điền thì 404.
   */
  suggestion(session: UserContextSession, date: string): Promise<JournalDay> {
    const userId = session.user.id;
    return this.userContext.run(session, async (tx) => {
      const [source] = await tx
        .select({ date: journalDays.date })
        .from(journalDays)
        .where(and(eq(journalDays.userId, userId), eq(journalDays.status, "filled"), lt(journalDays.date, date)))
        .orderBy(desc(journalDays.date))
        .limit(1);
      if (!source) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", JOURNAL_SUGGESTION_NOT_FOUND_MESSAGE);
      const entries = await tx
        .select(entryColumns)
        .from(journalEntries)
        .innerJoin(journalItems, and(eq(journalItems.userId, journalEntries.userId), eq(journalItems.id, journalEntries.itemId)))
        .where(
          and(
            eq(journalEntries.userId, userId),
            eq(journalEntries.date, source.date),
            eq(journalItems.enabled, true),
            isNull(journalItems.archivedAt),
            or(isNull(journalItems.key), ne(journalItems.key, JOURNAL_SICK_KEY)),
          ),
        )
        .orderBy(asc(journalItems.sortOrder), asc(journalEntries.itemId));
      return toDay(source.date, "filled", entries as EntryRow[]);
    });
  }

  getSettings(session: UserContextSession): Promise<JournalSettings> {
    return this.userContext.run(session, (tx) => this.readSettings(tx, session));
  }

  /** Thay giờ nhắc và tự hiện; chưa có dòng `notification_prefs` thì tạo với mặc định của các cột khác. */
  putSettings(session: UserContextSession, settings: JournalSettings): Promise<JournalSettings> {
    const values = { journalReminderTime: settings.reminderTime, journalAutoPrompt: settings.autoPrompt };
    return this.userContext.run(session, async (tx) => {
      await tx
        .insert(notificationPrefs)
        .values({ userId: session.user.id, ...values })
        .onConflictDoUpdate({ target: notificationPrefs.userId, set: { ...values, updatedAt: new Date() } });
      return this.readSettings(tx, session);
    });
  }

  /** Lời nhắc theo giờ máy chủ (giờ Việt Nam), cài đặt và trạng thái hôm nay, hôm qua. */
  prompt(session: UserContextSession): Promise<JournalPrompt> {
    const now = this.now();
    const dates = journalPromptDates(now);
    return this.userContext.run(session, async (tx) => {
      const settings = await this.readSettings(tx, session);
      if (!settings.autoPrompt) return null;
      const rows = await tx
        .select({ date: journalDays.date, status: journalDays.status })
        .from(journalDays)
        .where(and(eq(journalDays.userId, session.user.id), inArray(journalDays.date, [dates.today, dates.yesterday])));
      const statusOf = (date: string) => (rows.find((r) => r.date === date)?.status as JournalDayStatus | undefined) ?? "empty";
      return journalPrompt({ now, settings, today: statusOf(dates.today), yesterday: statusOf(dates.yesterday) });
    });
  }

  private async readDay(tx: UserTransaction, session: UserContextSession, date: string): Promise<JournalDay> {
    const userId = session.user.id;
    const [day] = await tx
      .select({ status: journalDays.status })
      .from(journalDays)
      .where(and(eq(journalDays.userId, userId), eq(journalDays.date, date)))
      .limit(1);
    if (!day) return toDay(date, "empty", []);
    const entries = await tx
      .select(entryColumns)
      .from(journalEntries)
      .where(and(eq(journalEntries.userId, userId), eq(journalEntries.date, date)))
      .orderBy(asc(journalEntries.itemId));
    return toDay(date, day.status as JournalDayStatus, entries as EntryRow[]);
  }

  private async readSettings(tx: UserTransaction, session: UserContextSession): Promise<JournalSettings> {
    const [row] = await tx
      .select({ reminderTime: notificationPrefs.journalReminderTime, autoPrompt: notificationPrefs.journalAutoPrompt })
      .from(notificationPrefs)
      .where(eq(notificationPrefs.userId, session.user.id))
      .limit(1);
    if (!row) return DEFAULT_JOURNAL_SETTINGS;
    return JournalSettingsSchema.parse({ reminderTime: toTimeOfDay(row.reminderTime), autoPrompt: row.autoPrompt });
  }

  /** Ngày ghi phải nằm trong 60 ngày tới ngày nhật ký hiện tại (trước 04:00 vẫn là hôm qua). */
  private assertWritable(date: string): void {
    const { min, max } = writableJournalRange(this.now());
    if (date > max) throw journalBadRequest([{ path: "date", message: JOURNAL_FUTURE_MESSAGE }]);
    if (date < min) throw journalBadRequest([{ path: "date", message: JOURNAL_TOO_OLD_MESSAGE }]);
  }

  /**
   * Trạng thái Ốm của ngày `date` đổi: tính lại từ ngày đó tới hôm nay (ít nhất 28 ngày). Ngày ốm đổi nền 28 ngày
   * của D + 1 … D + 28, nên kể cả D cũ hơn 28 ngày (vẫn trong cửa sổ ghi 60 ngày) cũng phải tính lại cả khoảng.
   */
  private async recomputeFrom(session: UserContextSession, tx: UserTransaction, date: string): Promise<void> {
    const now = this.now();
    await this.recomputeQueue.sendRecent(
      session.user.id,
      "journal",
      JOURNAL_RECOMPUTE_UNAVAILABLE_MESSAGE,
      tx,
      recomputeDayCount(date, now),
    );
  }
}
