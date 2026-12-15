import { Inject, Injectable } from "@nestjs/common";
import {
  HABIT_IMPACT_ITEM_KINDS,
  HabitImpactListResponseSchema,
  type HabitImpactListResponse,
  type JournalCategory,
  type JournalItemKind,
} from "@kinetiq/contracts";
import { dailyMetrics, journalDays, journalEntries, journalItems, scores, type UserTransaction } from "@kinetiq/db";
import {
  ALGO_VERSION,
  habitImpactWindow,
  habitImpacts,
  type HabitImpactDayInput,
  type HabitImpactItemInput,
  type HabitImpactMorningInput,
  type HabitImpactsInput,
} from "@kinetiq/scoring";
import { and, asc, between, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { pickAlgoVersion } from "../scores/score-day.js";
import { shiftDate, todayInVietnam } from "../today/today-date.js";

/**
 * Mục được xét đọc thẳng từ DB: đang bật, chưa lưu trữ, không riêng tư, kiểu `check`, `dose`, `quantity`. Mục riêng
 * tư không bao giờ được đọc ra; `habitImpacts` vẫn tự lọc lại (kể cả bỏ `sick`) để luật nằm ở một chỗ.
 */
async function readItems(tx: UserTransaction, userId: string): Promise<HabitImpactItemInput[]> {
  const rows = await tx
    .select({
      id: journalItems.id,
      key: journalItems.key,
      name: journalItems.name,
      category: journalItems.category,
      kind: journalItems.kind,
      enabled: journalItems.enabled,
      isPrivate: journalItems.isPrivate,
      createdAt: journalItems.createdAt,
    })
    .from(journalItems)
    .where(
      and(
        eq(journalItems.userId, userId),
        eq(journalItems.enabled, true),
        eq(journalItems.isPrivate, false),
        isNull(journalItems.archivedAt),
        inArray(journalItems.kind, [...HABIT_IMPACT_ITEM_KINDS]),
      ),
    )
    .orderBy(asc(journalItems.sortOrder), asc(journalItems.createdAt), asc(journalItems.id));
  // Cột `category`, `kind` có CHECK theo đúng tập giá trị của hợp đồng; kết quả cuối vẫn qua schema.
  // `createdOn`: ngày lịch giờ Việt Nam của lúc tạo mục, mốc bắt đầu của nhóm Không.
  return rows.map(({ createdAt, ...r }) => ({
    ...r,
    category: r.category as JournalCategory,
    kind: r.kind as JournalItemKind,
    archived: false,
    createdOn: todayInVietnam(createdAt),
  }));
}

/**
 * Số đo của các sáng trong `[from, to]`: Hồi phục, Giấc ngủ từ `scores` (mỗi ngày một phiên bản công thức, ưu tiên
 * bản hiện hành như màn điểm), HRV đêm từ `daily_metrics`.
 */
async function readMornings(tx: UserTransaction, userId: string, from: string, to: string): Promise<HabitImpactMorningInput[]> {
  const scoreRows = await tx
    .select({ date: scores.scoreDate, kind: scores.kind, value: scores.value, algoVersion: scores.algoVersion })
    .from(scores)
    .where(
      and(
        eq(scores.userId, userId),
        inArray(scores.kind, ["recovery", "sleep"]),
        between(scores.scoreDate, from, to),
        isNotNull(scores.value),
      ),
    );
  const hrvRows = await tx
    .select({ date: dailyMetrics.metricDate, hrv: dailyMetrics.hrvNightAvgMs })
    .from(dailyMetrics)
    .where(
      and(
        eq(dailyMetrics.userId, userId),
        eq(dailyMetrics.source, "garmin"),
        between(dailyMetrics.metricDate, from, to),
        isNotNull(dailyMetrics.hrvNightAvgMs),
      ),
    );

  const byDate = new Map<string, HabitImpactMorningInput>();
  const morning = (date: string) => {
    let m = byDate.get(date);
    if (!m) byDate.set(date, (m = { date, recovery: null, hrv: null, sleep: null }));
    return m;
  };
  const rowsByDate = Map.groupBy(scoreRows, (r) => r.date);
  for (const [date, rows] of rowsByDate) {
    const version = pickAlgoVersion(new Set(rows.map((r) => r.algoVersion)), ALGO_VERSION);
    for (const row of rows) {
      if (row.algoVersion !== version || row.value === null) continue;
      morning(date)[row.kind === "recovery" ? "recovery" : "sleep"] = row.value;
    }
  }
  for (const row of hrvRows) if (row.hrv !== null) morning(row.date).hrv = row.hrv;
  return [...byDate.values()];
}

/**
 * Đầu vào của `habitImpacts` cho người `userId`, ngày tính `today`: nhật ký 90 ngày kết thúc ở `today` và số đo của
 * sáng hôm sau mỗi ngày. Chạy trên `tx` của `withUserContext` (RLS); route khác trong API (khuyến nghị) gọi lại hàm này
 * trong giao dịch của mình rồi đưa kết quả vào `habitImpacts`.
 */
export async function readHabitImpactInput(tx: UserTransaction, userId: string, today: string): Promise<HabitImpactsInput> {
  const { from, to } = habitImpactWindow(today);
  const items = await readItems(tx, userId);
  if (items.length === 0) return { userId, today, items, days: [], entries: [], mornings: [] };
  const days = await tx
    .select({ date: journalDays.date, status: journalDays.status })
    .from(journalDays)
    .where(and(eq(journalDays.userId, userId), between(journalDays.date, from, to)));
  const entries = await tx
    .select({ date: journalEntries.date, itemId: journalEntries.itemId })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.userId, userId),
        between(journalEntries.date, from, to),
        inArray(
          journalEntries.itemId,
          items.map((i) => i.id),
        ),
      ),
    );
  const mornings = await readMornings(tx, userId, shiftDate(from, 1), shiftDate(to, 1));
  // Cột `status` có CHECK theo đúng `filled`, `skipped`.
  return { userId, today, items, days: days as HabitImpactDayInput[], entries, mornings };
}

/**
 * Tác động thói quen của chính người gọi (Spec §10.7), tính khi đọc, không lưu. Đọc qua `UserContextService` (RLS),
 * luôn lọc theo mã của phiên; ngày tính là hôm nay theo giờ Việt Nam.
 */
@Injectable()
export class HabitImpactsService {
  /** Đồng hồ của máy chủ; test thay bằng thời điểm cố định. */
  now: () => Date = () => new Date();

  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  async list(session: UserContextSession): Promise<HabitImpactListResponse> {
    const today = todayInVietnam(this.now());
    const input = await this.userContext.run(session, (tx) => readHabitImpactInput(tx, session.user.id, today));
    // Lệch hợp đồng thì ném lỗi (500), không trả số sai.
    return HabitImpactListResponseSchema.parse(habitImpacts(input));
  }
}
