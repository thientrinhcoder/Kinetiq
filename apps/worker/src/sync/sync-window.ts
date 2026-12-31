// Cửa sổ của một lần đồng bộ thường, tự rộng ra khi worker đã ngừng để kéo lại các ngày bị lỡ.
import {
  addDays,
  historyBackfills,
  rawPayloads,
  syncRuns,
  vietnamToday,
  withUserContext,
  type DataSource,
  type Database,
} from "@kinetiq/db";
import { and, desc, eq, gte, notInArray } from "drizzle-orm";
import { MAX_RANGE_DAYS } from "./date-range.js";

/** Cửa sổ đồng bộ thường: hôm nay và hai ngày trước theo giờ Việt Nam, để dữ liệu về muộn được kéo lại. */
export const SYNC_WINDOW_DAYS = 3;

/** Trần của cửa sổ lấp lỗ, bằng giới hạn một lần kéo của adapter. Lỗ dài hơn thì phần cũ cần nạp lịch sử. */
export const MAX_SYNC_WINDOW_DAYS = MAX_RANGE_DAYS;

export interface SyncWindow {
  from: string;
  to: string;
}

/**
 * Khoảng ngày của lần đồng bộ tính tới `now`. `lastSyncedDay` là ngày lịch Việt Nam của lần đồng bộ thành công gần
 * nhất. Đồng bộ hôm qua hoặc hôm nay thì chưa có lỗ: giữ đúng 3 ngày để số lời gọi mỗi ngày không đổi. Cách từ hai
 * ngày trở lên thì bắt đầu ở `lastSyncedDay − 2` (hai ngày trước lần đó còn có thể về muộn), tối đa 30 ngày.
 */
export function syncWindow(now: Date, lastSyncedDay: string | null = null): SyncWindow {
  const to = vietnamToday(now);
  const normalFrom = addDays(to, -(SYNC_WINDOW_DAYS - 1));
  if (lastSyncedDay === null || lastSyncedDay >= addDays(to, -1)) return { from: normalFrom, to };
  const gapFrom = addDays(lastSyncedDay, -(SYNC_WINDOW_DAYS - 1));
  const oldest = addDays(to, -(MAX_SYNC_WINDOW_DAYS - 1));
  return { from: gapFrom > oldest ? gapFrom : oldest, to };
}

/** Khúc dài nhất của một lần kéo khi lấp lỗ, bằng khúc nạp lịch sử: 429 giữa chừng chỉ mất khúc đang kéo. */
export const SYNC_CHUNK_DAYS = 7;

/** Khoảng ngày đã kéo trọn, và ngày lịch Việt Nam lúc kéo. */
export interface FetchedRange extends SyncWindow {
  fetchedOn: string;
}

/**
 * Chia cửa sổ thành các khúc tối đa 7 ngày, mới trước. Cửa sổ không quá 7 ngày luôn là một khúc nguyên vẹn. Cửa sổ rộng
 * hơn thì bỏ các ngày mà lần chạy dở trước đó đã kéo xong (`fetched`): kéo từ hai ngày sau trở đi, khi dữ liệu về muộn
 * đã đủ. Ba ngày cuối luôn được kéo lại như đồng bộ thường.
 */
export function syncChunks(window: SyncWindow, fetched: readonly FetchedRange[] = []): SyncWindow[] {
  if (addDays(window.from, SYNC_CHUNK_DAYS - 1) >= window.to) return [window];
  const recentFrom = addDays(window.to, -(SYNC_WINDOW_DAYS - 1));
  const settled = (day: string) =>
    day < recentFrom &&
    fetched.some((r) => r.from <= day && day <= r.to && r.fetchedOn >= addDays(day, SYNC_WINDOW_DAYS - 1));
  const chunks: (SyncWindow & { days: number })[] = [];
  let open: (SyncWindow & { days: number }) | null = null;
  for (let day = window.to; day >= window.from; day = addDays(day, -1)) {
    if (settled(day)) {
      open = null;
    } else if (open && open.days < SYNC_CHUNK_DAYS) {
      open.from = day;
      open.days += 1;
    } else {
      open = { from: day, to: day, days: 1 };
      chunks.push(open);
    }
  }
  return chunks.map(({ from, to }) => ({ from, to }));
}

/**
 * Các khoảng đã kéo trọn từ sau ngày `lastSyncedDay`. Mỗi lần kéo ghi đúng một bản thô `activities-search` cho cả khoảng,
 * kể cả khi rỗng, trong cùng transaction với dữ liệu của khoảng, nên bản đó là dấu "khoảng này đã xong".
 */
export async function readFetchedRanges(
  db: Database,
  owner: { userId: string; source: DataSource },
  lastSyncedDay: string,
): Promise<FetchedRange[]> {
  const since = new Date(`${addDays(lastSyncedDay, 1)}T00:00:00+07:00`);
  const rows = await withUserContext(db, { userId: owner.userId, role: "member" }, (tx) =>
    tx
      .select({ from: rawPayloads.windowStart, to: rawPayloads.windowEnd, fetchedAt: rawPayloads.fetchedAt })
      .from(rawPayloads)
      .where(
        and(
          eq(rawPayloads.userId, owner.userId),
          eq(rawPayloads.source, owner.source),
          eq(rawPayloads.endpoint, "activities-search"),
          gte(rawPayloads.fetchedAt, since),
        ),
      ),
  );
  return rows.map(({ from, to, fetchedAt }) => ({ from, to, fetchedOn: vietnamToday(fetchedAt) }));
}

/**
 * Ngày gần nhất mà dữ liệu đã được kéo tới: ngày bắt đầu của lần đồng bộ thường thành công gần nhất, hoặc ngày cuối
 * cửa sổ nạp lịch sử lần đầu nếu muộn hơn. Các khúc nạp lịch sử không tính vì chúng kéo ngày cũ, không kéo hôm nay.
 */
export async function readLastSyncedDay(
  db: Database,
  owner: { userId: string; source: DataSource },
): Promise<string | null> {
  return withUserContext(db, { userId: owner.userId, role: "member" }, async (tx) => {
    const [run] = await tx
      .select({ startedAt: syncRuns.startedAt, requestedAt: syncRuns.requestedAt })
      .from(syncRuns)
      .where(
        and(
          eq(syncRuns.userId, owner.userId),
          eq(syncRuns.source, owner.source),
          eq(syncRuns.status, "succeeded"),
          notInArray(syncRuns.trigger, ["backfill", "history"]),
        ),
      )
      .orderBy(desc(syncRuns.requestedAt))
      .limit(1);
    const [backfill] = await tx
      .select({ windowTo: historyBackfills.windowTo })
      .from(historyBackfills)
      .where(and(eq(historyBackfills.userId, owner.userId), eq(historyBackfills.source, owner.source)))
      .limit(1);
    const days = [run ? vietnamToday(run.startedAt ?? run.requestedAt) : null, backfill?.windowTo ?? null];
    return days.filter((d): d is string => d !== null).sort().at(-1) ?? null;
  });
}
