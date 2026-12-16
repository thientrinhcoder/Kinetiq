import { createAdviceWriter, readAdviceWriterConfig, type AdviceWriter } from "@kinetiq/agent";
import { DEFAULT_MORNING_TIME } from "@kinetiq/contracts";
import { notificationPrefs, withUserContext, type Database } from "@kinetiq/db";
import { eq } from "drizzle-orm";
import type { JobWithMetadata, PgBoss } from "pg-boss";
import { readMorningAdviceStatus } from "../advice/advice-store.js";
import { generateMorningAdvice, type MorningAdviceResult } from "../advice/morning-advice.js";
import {
  assertGenerateAdviceJob,
  QUEUES,
  recomputeDerivedJobId,
  sendGenerateAdvice,
  type GenerateAdviceJob,
  type SyncUserJob,
} from "../queues.js";
import { localDateOf, MORNING_LEAD_MINUTES, morningSlotFor } from "../schedule/slots.js";
import type { SyncUserResult } from "../sync/sync-user.js";
import { errorText } from "../error-text.js";
import { defineHandler } from "./define-handler.js";

const MINUTE_MS = 60_000;
/** Trạng thái pg-boss của job chưa kết thúc: job lời khuyên phải chờ. */
const PENDING_STATES = new Set(["created", "retry", "active"]);

/** Job tính điểm hay tính Căng thẳng, Năng lượng cùng lượt chưa xong: ném để pg-boss thử lại theo backoff. */
export class RecomputePendingError extends Error {
  constructor(readonly afterJobId: string) {
    super(`Chờ job tính lại ${afterJobId} xong rồi mới sinh lời khuyên buổi sáng`);
    this.name = "RecomputePendingError";
  }
}

export type RecomputeJobLookup = Pick<PgBoss, "getJobById">;

export interface GenerateAdviceRunOptions {
  /** Lần thử cuối của job: không chờ nữa, sinh từ dữ liệu đang có để ngày nào cũng có bản sáng và cảnh báo. */
  finalAttempt?: boolean;
  now?: Date;
}

/**
 * Xử lý một job `generate-advice`: chờ `recompute-scores` rồi `recompute-derived` cùng lượt (nếu có), sau đó sinh và
 * upsert bản sáng. Job tính lại đã `completed`, `failed` hay bị xoá thì vẫn sinh từ số đang có; lần thử cuối cũng sinh
 * dù job tính lại còn chạy, để người dùng luôn có lời khuyên buổi sáng và cảnh báo chủ động.
 */
export async function processGenerateAdviceJob(
  db: Database,
  boss: RecomputeJobLookup,
  data: unknown,
  writer: AdviceWriter | null,
  { finalAttempt = false, now = new Date() }: GenerateAdviceRunOptions = {},
): Promise<MorningAdviceResult> {
  assertGenerateAdviceJob(data);
  const log = (message: string) => console.warn(`[worker] generate-advice: ${data.userId} ${data.date}: ${message}`);
  if (data.afterJobId) {
    const waits: [string, string][] = [
      [QUEUES.recomputeScores, data.afterJobId],
      [QUEUES.recomputeDerived, recomputeDerivedJobId(data.userId, data.afterJobId)],
    ];
    for (const [queue, id] of waits) {
      const job = await boss.getJobById(queue, id);
      if (!job || !PENDING_STATES.has(job.state)) continue;
      if (!finalAttempt) throw new RecomputePendingError(id);
      log(`lần thử cuối, ${queue} chưa xong: sinh từ dữ liệu đang có`);
      break;
    }
  }
  return generateMorningAdvice(db, data.userId, data.date, { writer, now, log, mode: data.regenerate ? "upgrade" : "replace" });
}

/**
 * Ngày khuyến nghị buổi sáng của lượt đồng bộ `job`, hoặc `null` khi lượt đó không phải lượt buổi sáng. Lượt `morning`
 * luôn là; lượt mốc cố định là lượt buổi sáng khi mốc buổi sáng của người đó trùng mốc cố định (`morning_time` 06:00):
 * khi đó `morningTime` của người phải cho đúng mốc. Ngày khuyến nghị là ngày của mốc + `MORNING_LEAD_MINUTES`.
 */
export function morningAdviceDate(job: Pick<SyncUserJob, "slot" | "runTrigger">, morningTime: string | null): string | null {
  if (!job.slot) return null;
  const slot = new Date(job.slot);
  if (Number.isNaN(slot.getTime())) return null;
  const date = localDateOf(new Date(slot.getTime() + MORNING_LEAD_MINUTES * MINUTE_MS));
  if (job.runTrigger === "morning") return date;
  if (morningTime === null) return null;
  return morningSlotFor(morningTime.slice(0, 5), date).getTime() === slot.getTime() ? date : null;
}

async function readMorningTime(db: Database, userId: string): Promise<string | null> {
  const [row] = await withUserContext(db, { userId, role: "member" }, (tx) =>
    tx.select({ morningTime: notificationPrefs.morningTime }).from(notificationPrefs).where(eq(notificationPrefs.userId, userId)),
  );
  // Chưa có dòng thì dùng mặc định của cột (06:25).
  return row?.morningTime ?? DEFAULT_MORNING_TIME;
}

/**
 * Sau một lượt đồng bộ: nếu đó là lượt theo lịch trước tin sáng thì xếp job lời khuyên buổi sáng, chờ job tính lại của
 * cùng lượt. Lượt bị 429 đã xếp thử lại thì để lượt sau xếp; lượt lỗi nguồn vẫn xếp (dựng từ dữ liệu đang có). Lượt
 * khác (theo lịch hay thủ công) có dữ liệu mới mà bản sáng hôm nay đã lưu là bản thiếu dữ liệu thì xếp một lượt sinh
 * lại. Không ném: lỗi ở đây không được làm hỏng lượt đồng bộ đã ghi.
 */
export async function queueMorningAdvice(
  db: Database,
  boss: Parameters<typeof sendGenerateAdvice>[0],
  job: SyncUserJob,
  result: SyncUserResult,
  now: Date = new Date(),
): Promise<string | null> {
  if (result.status === "failed" && result.retryQueued) return null;
  const recomputeJobId = result.status === "succeeded" ? result.recomputeJobId : null;
  try {
    if (job.trigger === "scheduled" && job.slot) {
      const morningTime = job.runTrigger === "morning" ? null : await readMorningTime(db, job.userId);
      const date = morningAdviceDate(job, morningTime);
      if (date !== null) {
        return await sendGenerateAdvice(boss, { userId: job.userId, date, ...(recomputeJobId ? { afterJobId: recomputeJobId } : {}) });
      }
    }
    if (!recomputeJobId) return null;
    const today = localDateOf(now);
    const status = await withUserContext(db, { userId: job.userId, role: "member" }, (tx) =>
      readMorningAdviceStatus(tx, job.userId, today),
    );
    if (status !== "insufficient_data") return null;
    return await sendGenerateAdvice(boss, { userId: job.userId, date: today, afterJobId: recomputeJobId, regenerate: true });
  } catch (err) {
    console.error(`[worker] sync-user: không xếp được lời khuyên buổi sáng của ${job.userId}: ${errorText(err)}`);
    return null;
  }
}

/** Handler `generate-advice`; bộ viết Claude dựng một lần lúc đăng ký từ `ANTHROPIC_API_KEY`, `ADVICE_MODEL`. */
export const generateAdviceHandler = defineHandler<GenerateAdviceJob>(QUEUES.generateAdvice, { includeMetadata: true }, ({ boss, database }) => {
  const writer = createAdviceWriter(readAdviceWriterConfig());
  return async (jobs) => {
    for (const job of jobs as JobWithMetadata<GenerateAdviceJob>[]) {
      try {
        const finalAttempt = job.retryCount >= job.retryLimit;
        const r = await processGenerateAdviceJob(database.db, boss, job.data, writer, { finalAttempt });
        console.log(
          `[worker] generate-advice: job ${job.id} ${r.skipped ? `bỏ ghi (${r.skipped})` : "lưu"} ngày ${r.date}, ` +
            `nguồn ${r.source}, dữ liệu ${r.dataStatus}` +
            (r.fallback ? ` (${r.fallback})` : "") +
            (r.alerts.length > 0 ? `, cảnh báo ${r.alerts.join(", ")}` : ""),
        );
      } catch (err) {
        if (err instanceof RecomputePendingError) console.log(`[worker] generate-advice: job ${job.id} chờ tính điểm`);
        else console.error(`[worker] generate-advice: job ${job.id} lỗi: ${errorText(err)}`);
        throw err;
      }
    }
  };
});
