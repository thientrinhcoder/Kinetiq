import { createAdviceWriter, readAdviceWriterConfig, type AdviceWriter } from "@kinetiq/agent";
import { notificationPrefs, withUserContext, type Database } from "@kinetiq/db";
import { eq } from "drizzle-orm";
import type { Job, PgBoss } from "pg-boss";
import { generateMorningAdvice, type MorningAdviceResult } from "../advice/morning-advice.js";
import { assertGenerateAdviceJob, QUEUES, sendGenerateAdvice, type GenerateAdviceJob, type SyncUserJob } from "../queues.js";
import { localDateOf, MORNING_LEAD_MINUTES, morningSlotFor } from "../schedule/slots.js";
import type { SyncUserResult } from "../sync/sync-user.js";
import { defineHandler } from "./define-handler.js";

const MINUTE_MS = 60_000;
/** Trạng thái pg-boss của job chưa kết thúc: job lời khuyên phải chờ. */
const PENDING_STATES = new Set(["created", "retry", "active"]);

/** Job `recompute-scores` cùng lượt chưa xong: ném để pg-boss thử lại sau `retryDelay`. */
export class RecomputePendingError extends Error {
  constructor(readonly afterJobId: string) {
    super(`Chờ job tính điểm ${afterJobId} xong rồi mới sinh lời khuyên buổi sáng`);
    this.name = "RecomputePendingError";
  }
}

export type RecomputeJobLookup = Pick<PgBoss, "getJobById">;

/**
 * Xử lý một job `generate-advice`: chờ `recompute-scores` cùng lượt (nếu có) rồi sinh và upsert bản sáng. Job tính
 * điểm đã `completed`, `failed` hay bị xoá thì vẫn sinh từ điểm đang có, để người dùng luôn có lời khuyên buổi sáng.
 */
export async function processGenerateAdviceJob(
  db: Database,
  boss: RecomputeJobLookup,
  data: unknown,
  writer: AdviceWriter | null,
  now: Date = new Date(),
): Promise<MorningAdviceResult> {
  assertGenerateAdviceJob(data);
  if (data.afterJobId) {
    const recompute = await boss.getJobById(QUEUES.recomputeScores, data.afterJobId);
    if (recompute && PENDING_STATES.has(recompute.state)) throw new RecomputePendingError(data.afterJobId);
  }
  return generateMorningAdvice(db, data.userId, data.date, {
    writer,
    now,
    log: (message) => console.warn(`[worker] generate-advice: ${data.userId} ${data.date}: ${message}`),
  });
}

/**
 * Ngày tin sáng của lượt đồng bộ `job`, hoặc `null` khi lượt đó không phải lượt trước tin sáng. Lượt `morning` luôn là;
 * lượt mốc cố định là lượt trước tin sáng khi mốc trước tin của người đó trùng mốc cố định (tin 06:15, mốc 06:00): khi
 * đó `morningTime` của người phải cho đúng mốc. Ngày tin là ngày của mốc + 15 phút (tin 00:10 có mốc 23:55 hôm trước).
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
  // Chưa có dòng thì dùng mặc định của cột (06:30).
  return row?.morningTime ?? "06:30";
}

/**
 * Sau một lượt đồng bộ theo lịch: nếu đó là lượt trước tin sáng thì xếp job lời khuyên buổi sáng, chờ job tính điểm
 * của cùng lượt. Lượt bị 429 đã xếp thử lại thì để lượt sau xếp; lượt lỗi nguồn vẫn xếp (dựng từ dữ liệu đang có).
 * Không ném: lỗi ở đây không được làm hỏng lượt đồng bộ đã ghi.
 */
export async function queueMorningAdvice(
  db: Database,
  boss: Parameters<typeof sendGenerateAdvice>[0],
  job: SyncUserJob,
  result: SyncUserResult,
): Promise<string | null> {
  if (job.trigger !== "scheduled" || !job.slot) return null;
  if (result.status === "failed" && result.retryQueued) return null;
  try {
    const morningTime = job.runTrigger === "morning" ? null : await readMorningTime(db, job.userId);
    const date = morningAdviceDate(job, morningTime);
    if (date === null) return null;
    const afterJobId = result.status === "succeeded" ? result.recomputeJobId : null;
    return await sendGenerateAdvice(boss, { userId: job.userId, date, ...(afterJobId ? { afterJobId } : {}) });
  } catch (err) {
    console.error(`[worker] sync-user: không xếp được lời khuyên buổi sáng của ${job.userId}: ${errorText(err)}`);
    return null;
  }
}

/**
 * Mô tả lỗi để log, không có `message`: lỗi truy vấn của Drizzle kèm tham số (chữ lời khuyên, số sức khoẻ), nên chỉ
 * ghi tên lỗi và mã lỗi Postgres hay HTTP.
 */
const errorText = (err: unknown): string => {
  if (!(err instanceof Error)) return "lỗi không rõ";
  const cause = err.cause as { code?: unknown } | undefined;
  const code = (err as { code?: unknown }).code ?? cause?.code;
  return typeof code === "string" || typeof code === "number" ? `${err.name} ${code}` : err.name;
};

/** Handler `generate-advice`; bộ viết Claude dựng một lần lúc đăng ký từ `ANTHROPIC_API_KEY`, `ADVICE_MODEL`. */
export const generateAdviceHandler = defineHandler<GenerateAdviceJob>(QUEUES.generateAdvice, {}, ({ boss, database }) => {
  const writer = createAdviceWriter(readAdviceWriterConfig());
  return async (jobs: Job<GenerateAdviceJob>[]) => {
    for (const job of jobs) {
      try {
        const r = await processGenerateAdviceJob(database.db, boss, job.data, writer);
        console.log(
          `[worker] generate-advice: job ${job.id} lưu ngày ${r.date}, nguồn ${r.source}` +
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
