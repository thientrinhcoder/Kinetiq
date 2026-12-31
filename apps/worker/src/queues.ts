import type { SyncTarget } from "@kinetiq/db";
import type { PgBoss, Queue, SendOptions } from "pg-boss";
import { jobIdFromKey, syncUserKey } from "./job-keys.js";
import { weeklySummaryJobKey } from "./schedule/weekly-slots.js";

/** Tên hàng đợi; đổi tên là đổi hợp đồng giữa API (gửi job) và worker (xử lý job). */
export const QUEUES = {
  syncUser: "sync-user",
  recomputeScores: "recompute-scores",
  /** Job "nhịp" do `schedule()` sinh (6 mốc cố định và nhịp mỗi phút cho mốc trước tin sáng); xem `schedule/`. */
  syncSchedule: "sync-schedule",
  historyBackfill: "history-backfill",
  /** Nạp thêm lịch sử cũ khi người dùng bấm, mỗi đêm một phần; xem `sync/history-extension.ts`. */
  historyExtend: "history-extend",
  recomputeHistory: "recompute-history",
  /** Căng thẳng và Năng lượng tự tính (`derived_days`); xếp sau `recompute-scores` vì Năng lượng đọc Hồi phục. */
  recomputeDerived: "recompute-derived",
  /** Tổng kết tuần của một người, sinh Chủ nhật đúng `weekly_summary_time`; xem `schedule/weekly-slots.ts`. */
  weeklySummary: "weekly-summary",
  /** Lời khuyên buổi sáng của một người, sau lượt đồng bộ `morning`; xem `handlers/generate-advice.ts`. */
  generateAdvice: "generate-advice",
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

/** Job đồng bộ một người với một nguồn. */
export interface SyncUserJob {
  userId: string;
  source: SyncTarget["source"];
  /** `scheduled`: do lịch sinh; `manual`: người dùng bấm "Đồng bộ ngay" (POST /api/sync). */
  trigger: "scheduled" | "manual";
  /** Mốc theo lịch, dạng `2026-12-08T06:00+07:00` (xem `formatSlot`); job thủ công không có mốc. */
  slot?: string;
  /** Mã dòng `sync_runs` mà API đã tạo cho job thủ công (POST /api/sync); handler cập nhật trạng thái dòng này. */
  runId?: string;
  /**
   * Loại lần chạy theo lịch, khớp `sync_runs.trigger`: `schedule` (6 mốc cố định) hoặc `morning`
   * (đúng giờ `morning_time`, đồng bộ rồi sinh khuyến nghị buổi sáng). Job thủ công và job cũ không có trường này.
   */
  runTrigger?: "schedule" | "morning";
  /**
   * Chỉ có ở job thử lại sau 429 (`sendSyncUserRetry`): id job đầu tiên của chuỗi (khoá chống trùng) và
   * số lần đã lùi, 1..`RATE_LIMIT_MAX_RETRIES`. Job thử lại luôn mang `runId` của dòng `sync_runs` đầu.
   */
  rateLimit?: { rootJobId: string; attempt: number };
}

/** Job nhịp của hàng đợi `sync-schedule`: dữ liệu tĩnh của lịch, giữ giờ danh nghĩa của mốc cố định. */
export type SyncScheduleJob = { kind: "schedule"; time: string } | { kind: "morning" };

/** Job tính lại điểm của một người cho các ngày sinh lý có dữ liệu vừa đổi. */
export interface RecomputeScoresJob {
  userId: string;
  /** Ngày `YYYY-MM-DD` (giờ Việt Nam), tăng dần, không trùng, ít nhất một ngày. */
  dates: string[];
}

/** Job nạp lịch sử lần đầu (28 ngày, khúc 7 ngày) của một người với một nguồn. */
export interface HistoryBackfillJob {
  userId: string;
  source: SyncTarget["source"];
  /**
   * Ngày cuối của cửa sổ `YYYY-MM-DD` (giờ Việt Nam), chỉ dùng khi tạo tiến độ lần đầu; bỏ trống là
   * hôm nay. Tiến độ đã có thì giữ cửa sổ cũ.
   */
  endDate?: string;
}

/** Job một phần nạp thêm lịch sử cũ của một người với một nguồn. */
export interface HistoryExtendJob {
  userId: string;
  source: SyncTarget["source"];
  /** `history_extensions.revision` lúc xếp job; người dùng đã dừng hay bắt đầu lại thì khác và job tự bỏ qua. */
  revision: number;
  /** Số khúc tối đa của phần này. */
  maxChunks: number;
}

/**
 * Job tính lại điểm lịch sử của một người cho một phiên bản công thức: một lô 14 ngày bắt đầu ở
 * `cursorDate`, rồi xếp lô kế tiếp tới khi qua `toDate`.
 */
export interface RecomputeHistoryJob {
  userId: string;
  /** Nhãn `algo_version` của các dòng ghi; điểm của phiên bản khác không bị đụng tới. */
  algoVersion: string;
  /** Ngày đầu của lô `YYYY-MM-DD` (giờ Việt Nam). */
  cursorDate: string;
  /** Ngày cuối của cả lượt tính lại `YYYY-MM-DD`, không đổi giữa các lô. */
  toDate: string;
  /**
   * Mã của một lượt tính lại cưỡng bức (`--force`, hoặc sau khi chuẩn hoá lại): đi vào khoá chống trùng
   * để lượt này không bị coi là trùng với lượt cùng khoảng ngày đã chạy xong trước đó. Không đổi giữa các lô.
   */
  requestId?: string;
}

/**
 * Job tính lại Căng thẳng và Năng lượng của một người, cùng các ngày sinh lý của job `recompute-scores`
 * vừa xong: Căng thẳng tính lại các ngày đó (và ngày sau, phần đêm), Năng lượng tuần tự từ ngày sớm nhất
 * tới hôm nay.
 */
export interface RecomputeDerivedJob {
  userId: string;
  /** Ngày `YYYY-MM-DD` (giờ Việt Nam), tăng dần, không trùng, ít nhất một ngày. */
  dates: string[];
  /**
   * `true` khi job do lô cuối của `recompute-history` xếp: tính lại cả chuỗi từ ngày đầu có mẫu, bỏ qua số
   * dư đã lưu, để Năng lượng lịch sử đọc Hồi phục và nhu cầu ngủ của phiên bản mới.
   */
  full?: boolean;
}

/** Job tổng kết tuần Thứ Hai–Chủ nhật của một người. */
export interface WeeklySummaryJob {
  userId: string;
  /** Thứ Hai đầu tuần `YYYY-MM-DD`. */
  weekStart: string;
}

/** Job sinh lời khuyên buổi sáng của một người cho một ngày (Spec §10.8). */
export interface GenerateAdviceJob {
  userId: string;
  /** Ngày `YYYY-MM-DD` giờ Việt Nam của lời khuyên. */
  date: string;
  /**
   * Id job `recompute-scores` của cùng lượt đồng bộ: handler chờ job đó xong (ném lỗi để pg-boss thử lại) rồi mới đọc
   * điểm, để bản sáng dùng điểm vừa tính. Vắng khi lượt đồng bộ không có dữ liệu đổi.
   */
  afterJobId?: string;
  /**
   * Lượt sinh lại khi dữ liệu sau ngủ về muộn: chỉ thay bản sáng đã lưu đang thiếu dữ liệu, bản đủ dữ liệu giữ cố
   * định. Cần `afterJobId` (id của lần đồng bộ có dữ liệu mới), dùng làm khoá chống trùng của lượt này.
   */
  regenerate?: true;
}

export interface QueuePayloads {
  [QUEUES.syncUser]: SyncUserJob;
  [QUEUES.recomputeScores]: RecomputeScoresJob;
  [QUEUES.syncSchedule]: SyncScheduleJob;
  [QUEUES.historyBackfill]: HistoryBackfillJob;
  [QUEUES.historyExtend]: HistoryExtendJob;
  [QUEUES.recomputeHistory]: RecomputeHistoryJob;
  [QUEUES.recomputeDerived]: RecomputeDerivedJob;
  [QUEUES.weeklySummary]: WeeklySummaryJob;
  [QUEUES.generateAdvice]: GenerateAdviceJob;
}

/** Ưu tiên của job thủ công: worker lấy job có `priority` cao trước job theo lịch (0). */
export const MANUAL_SYNC_PRIORITY = 10;

/**
 * Cấu hình hàng đợi, do `queue:migrate` tạo bằng `kinetiq_owner`.
 * - `sync-user`: policy `standard`; chống trùng bằng `id` cố định từ khoá `<user>:<mốc>`; thử lại 3 lần,
 *   lùi luỹ thừa từ 60 giây, trần 30 phút; job chạy quá 15 phút coi như treo và thử lại.
 * - `recompute-scores`: policy `short`; mỗi lần đồng bộ có dữ liệu đổi gửi một job với id và
 *   `singletonKey` cố định từ `<user>:<run>` (xem `sendRecomputeScores`). Khoá theo lần chạy, không theo
 *   người: với `short`, hai job chờ cùng khoá thì job sau bị bỏ, sẽ mất ngày của lần đồng bộ sau.
 * - `sync-schedule`: job nhịp của lịch; chạy lại an toàn (job đồng bộ có id cố định) nên hết hạn sau
 *   120 giây để job treo được thử lại sớm; giữ 1 ngày vì nhịp mỗi phút sinh ~1.446 job/ngày.
 * - `history-backfill`: id cố định từ `<user>:<nguồn>:backfill` (mỗi người một job); job chạy cả bốn
 *   khúc nên hạn 1 giờ, nhưng có heartbeat 30 giây: worker bị giết thì job được thử lại sau khoảng
 *   một phút và tiếp tục từ điểm dừng; thử lại 5 lần, lùi luỹ thừa từ 60 giây, trần 30 phút.
 * - `history-extend`: policy `singleton` với khoá `<user>:<nguồn>`: mỗi người chỉ một phần chạy cùng lúc, job hẹn sau
 *   vẫn xếp được. Một phần tối đa 13 khúc (khoảng 30 phút) nên hạn 1 giờ, heartbeat 30 giây như `history-backfill`.
 * - `recompute-history`: policy `standard`, mỗi lô một job với id cố định từ `<user>:<phiên bản>:<ngày đầu
 *   lô>:<ngày cuối>` (xem `sendRecomputeHistory`). Một lô 14 ngày chạy vài chục giây; heartbeat 30 giây
 *   để worker bị giết thì đúng lô đó được thử lại sau khoảng một phút; thử lại 5 lần, lùi luỹ thừa từ 30
 *   giây, trần 10 phút. Upsert theo khoá tự nhiên nên chạy lại lô an toàn.
 * - `recompute-derived`: policy `standard` (không bỏ job chờ: mỗi job mang ngày riêng), id cố định từ
 *   `<user>:<id job recompute-scores>` (xem `sendRecomputeDerived`). Hai job của cùng người không chạy chồng
 *   nhờ khoá giao dịch theo người dùng trong `recomputeUserDerived`; job sau chờ khoá rồi đọc số dư mới.
 *   Thử lại 3 lần, lùi luỹ thừa từ 30 giây; ghi lại an toàn vì upsert theo khoá tự nhiên.
 * - `weekly-summary`: policy `standard`, id cố định từ `<user>:<Thứ Hai>:weekly` (xem `sendWeeklySummary`), nên
 *   các nhịp mỗi phút sau giờ đặt không sinh job thứ hai; thử lại 3 lần, lùi luỹ thừa từ 60 giây; upsert theo
 *   `(user_id, week_start)` nên chạy lại an toàn. Giữ 30 ngày để tra lại lần chạy của bốn tuần gần nhất.
 * - `generate-advice`: policy `standard`, id cố định từ `<user>:<ngày>:morning` cho lượt trước tin sáng, và
 *   `<user>:<ngày>:morning:<id job tính điểm>` cho mỗi lượt sinh lại khi dữ liệu về muộn (xem `sendGenerateAdvice`).
 *   Job chờ `recompute-scores` rồi `recompute-derived` cùng lượt bằng cách ném lỗi; thử lại 8 lần, lùi luỹ thừa từ 15
 *   giây, trần 5 phút (lỗi tạm của DB cũng được thử lại như vậy). Lần thử cuối không chờ nữa mà sinh từ dữ liệu đang
 *   có, để ngày nào cũng có bản sáng và cảnh báo chủ động. Gọi Claude có hạn 30 giây nên job hết hạn sau 5 phút.
 *   Upsert theo khoá tự nhiên nên chạy lại an toàn.
 */
export const QUEUE_OPTIONS: Record<QueueName, Omit<Queue, "name">> = {
  [QUEUES.syncUser]: {
    policy: "standard",
    retryLimit: 3,
    retryDelay: 60,
    retryBackoff: true,
    retryDelayMax: 1800,
    expireInSeconds: 900,
    deleteAfterSeconds: 7 * 24 * 3600,
  },
  [QUEUES.recomputeScores]: {
    policy: "short",
    retryLimit: 3,
    retryDelay: 30,
    retryBackoff: true,
    expireInSeconds: 300,
    deleteAfterSeconds: 7 * 24 * 3600,
  },
  [QUEUES.syncSchedule]: {
    policy: "standard",
    retryLimit: 2,
    retryDelay: 10,
    expireInSeconds: 120,
    deleteAfterSeconds: 24 * 3600,
  },
  [QUEUES.historyBackfill]: {
    policy: "standard",
    retryLimit: 5,
    retryDelay: 60,
    retryBackoff: true,
    retryDelayMax: 1800,
    expireInSeconds: 3600,
    heartbeatSeconds: 30,
    deleteAfterSeconds: 30 * 24 * 3600,
  },
  [QUEUES.historyExtend]: {
    policy: "singleton",
    retryLimit: 5,
    retryDelay: 60,
    retryBackoff: true,
    retryDelayMax: 1800,
    expireInSeconds: 3600,
    heartbeatSeconds: 30,
    deleteAfterSeconds: 30 * 24 * 3600,
  },
  [QUEUES.recomputeHistory]: {
    policy: "standard",
    retryLimit: 5,
    retryDelay: 30,
    retryBackoff: true,
    retryDelayMax: 600,
    expireInSeconds: 1800,
    heartbeatSeconds: 30,
    deleteAfterSeconds: 30 * 24 * 3600,
  },
  [QUEUES.recomputeDerived]: {
    policy: "standard",
    retryLimit: 3,
    retryDelay: 30,
    retryBackoff: true,
    expireInSeconds: 600,
    deleteAfterSeconds: 7 * 24 * 3600,
  },
  [QUEUES.weeklySummary]: {
    policy: "standard",
    retryLimit: 3,
    retryDelay: 60,
    retryBackoff: true,
    expireInSeconds: 300,
    deleteAfterSeconds: 30 * 24 * 3600,
  },
  [QUEUES.generateAdvice]: {
    policy: "standard",
    retryLimit: 8,
    retryDelay: 15,
    retryBackoff: true,
    retryDelayMax: 300,
    expireInSeconds: 300,
    deleteAfterSeconds: 7 * 24 * 3600,
  },
};

/** Tạo hàng đợi còn thiếu (chỉ `queue:migrate` gọi, bằng `kinetiq_owner`). Trả tên hàng đợi vừa tạo. */
export async function ensureQueues(boss: PgBoss): Promise<QueueName[]> {
  const created: QueueName[] = [];
  for (const [name, options] of Object.entries(QUEUE_OPTIONS) as [QueueName, Omit<Queue, "name">][]) {
    if (await boss.getQueue(name)) {
      // Hàng đợi đã có vẫn nhận tuỳ chọn mới (thử lại, backoff, hạn), để đổi cấu hình không cần xoá hàng đợi.
      // pg-boss không cho đổi policy sau khi tạo, nên bỏ policy khỏi lần cập nhật.
      const { policy: _policy, ...updatable } = options;
      await boss.updateQueue(name, updatable);
      continue;
    }
    await boss.createQueue(name, options);
    created.push(name);
  }
  return created;
}

/** Worker gọi lúc khởi động: thiếu hàng đợi thì dừng và chỉ cách sửa, không tự tạo bằng `kinetiq_app`. */
export async function assertQueuesExist(
  boss: PgBoss,
  names: readonly string[] = Object.values(QUEUES),
): Promise<void> {
  const missing: string[] = [];
  for (const name of names) {
    if (!(await boss.getQueue(name))) missing.push(name);
  }
  if (missing.length > 0) {
    throw new Error(
      `Thiếu hàng đợi pg-boss: ${missing.join(", ")}. Chạy pnpm --filter @kinetiq/worker queue:migrate`,
    );
  }
}

/**
 * Gửi job `sync-user`. Trả id job, hoặc `null` khi job theo lịch cùng `<user>:<mốc>` đã có (đã gửi
 * trước đó, kể cả trước khi worker khởi động lại).
 * - theo lịch: `id = jobIdFromKey("sync-user", <user>:<mốc>)`, `singletonKey = <user>:<mốc>`;
 * - thủ công: id ngẫu nhiên, `priority = MANUAL_SYNC_PRIORITY`; giãn cách 5 phút do API kiểm (#49).
 */
export async function sendSyncUser(boss: PgBoss, job: SyncUserJob): Promise<string | null> {
  if (job.trigger === "manual") {
    return boss.send(QUEUES.syncUser, job, { priority: MANUAL_SYNC_PRIORITY });
  }
  if (!job.slot) throw new Error("Job đồng bộ theo lịch cần mốc (slot)");
  const key = syncUserKey(job.userId, job.slot);
  return boss.send(QUEUES.syncUser, job, { id: jobIdFromKey(QUEUES.syncUser, key), singletonKey: key });
}

/** Hàng đợi tối thiểu để gửi job (khớp `PgBoss#send`). */
export interface JobSender {
  send(name: string, data: object, options?: SendOptions): Promise<string | null>;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Khoá chống trùng của job tính lại điểm: `<user>:<run>` (một job cho mỗi lần đồng bộ có dữ liệu đổi). */
export function recomputeScoresKey(userId: string, runId: string): string {
  if (!userId.trim() || !runId.trim()) throw new Error("Khoá tính lại điểm cần userId và runId");
  return `${userId}:${runId}`;
}

/** Kiểm dữ liệu job `recompute-scores` (từ hàng đợi hoặc code gọi); sai thì ném lỗi tiếng Việt. */
export function assertRecomputeScoresJob(data: unknown): asserts data is RecomputeScoresJob {
  const job = data as Partial<RecomputeScoresJob> | null;
  if (typeof job?.userId !== "string" || !job.userId.trim()) {
    throw new TypeError("Job tính lại điểm thiếu userId");
  }
  if (!Array.isArray(job.dates) || job.dates.length === 0) {
    throw new TypeError("Job tính lại điểm cần ít nhất một ngày");
  }
  for (const date of job.dates) {
    if (typeof date !== "string" || !ISO_DATE.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
      throw new TypeError(`Ngày "${String(date)}" của job tính lại điểm phải có dạng YYYY-MM-DD`);
    }
  }
}

/**
 * Xếp job tính lại điểm cho một lần đồng bộ: `id = jobIdFromKey("recompute-scores", <user>:<run>)`,
 * nên gửi lại cho cùng lần chạy trả `null` thay vì sinh job thứ hai. Lần chạy chia khúc thêm `part` riêng cho từng lần
 * ghi, vì mỗi khúc có ngày đổi của nó. `db` (xem `transactionExecutor`)
 * ghi job trong transaction đang mở của lần đồng bộ.
 */
export async function sendRecomputeScores(
  boss: JobSender,
  job: RecomputeScoresJob,
  options: { runId: string; part?: string; db?: SendOptions["db"] },
): Promise<string | null> {
  assertRecomputeScoresJob(job);
  const key = recomputeScoresKey(job.userId, options.part ? `${options.runId}:${options.part}` : options.runId);
  return boss.send(QUEUES.recomputeScores, job, {
    id: jobIdFromKey(QUEUES.recomputeScores, key),
    singletonKey: key,
    ...(options.db ? { db: options.db } : {}),
  });
}

/**
 * Xếp lại job `sync-user` của một người sau khi nguồn trả 429, chạy sau `delaySec` giây. Id cố định từ
 * khoá `<id job đầu>:429:<lần>`: handler chạy lại (worker chết sau khi gửi) không sinh job trùng, khi
 * đó trả `null`. Giữ `priority` thủ công để lần thử lại của "Đồng bộ ngay" vẫn chạy trước job theo lịch.
 * Không dùng `retryDelay` của hàng đợi vì pg-boss không đọc `Retry-After` và mỗi lần ném lỗi tính vào
 * `retryLimit`.
 */
export async function sendSyncUserRetry(
  boss: Pick<PgBoss, "sendAfter">,
  job: SyncUserJob & { runId: string; rateLimit: { rootJobId: string; attempt: number } },
  delaySec: number,
): Promise<string | null> {
  const key = `${job.rateLimit.rootJobId}:429:${job.rateLimit.attempt}`;
  return boss.sendAfter(
    QUEUES.syncUser,
    job,
    {
      id: jobIdFromKey(QUEUES.syncUser, key),
      ...(job.trigger === "manual" ? { priority: MANUAL_SYNC_PRIORITY } : {}),
    },
    delaySec,
  );
}

/** Khoá chống trùng của job nạp lịch sử: `<user>:<nguồn>:backfill`. */
export function historyBackfillKey(userId: string, source: string): string {
  if (!userId.trim() || !source.trim()) throw new Error("Khoá nạp lịch sử cần userId và nguồn");
  return `${userId}:${source}:backfill`;
}

export type EnqueueHistoryBackfillOutcome =
  /** Job mới vừa được xếp. */
  | { action: "created"; jobId: string }
  /** Job cũ đã thất bại hết lượt thử: đưa lại vào hàng đợi, tiếp tục từ điểm dừng. */
  | { action: "retried"; jobId: string }
  /** Job đang chờ, đang chạy hoặc đã xong: không làm gì. */
  | { action: "exists"; jobId: string; state: string | null };

/**
 * Xếp job nạp lịch sử với id cố định `jobIdFromKey("history-backfill", <user>:<nguồn>:backfill)`:
 * gửi nhiều lần (bấm kết nối lại, API chạy lại) vẫn chỉ một job. Job cùng id đã `failed` (hết lượt
 * thử, ví dụ key hết hạn) thì `retry` để người dùng dán key mới là nạp tiếp.
 */
export async function enqueueHistoryBackfill(
  boss: Pick<PgBoss, "send" | "getJobById" | "retry">,
  job: HistoryBackfillJob,
): Promise<EnqueueHistoryBackfillOutcome> {
  const key = historyBackfillKey(job.userId, job.source);
  const id = jobIdFromKey(QUEUES.historyBackfill, key);
  const created = await boss.send(QUEUES.historyBackfill, job, { id, singletonKey: key });
  if (created) return { action: "created", jobId: created };
  const existing = await boss.getJobById(QUEUES.historyBackfill, id);
  if (existing?.state === "failed") {
    await boss.retry(QUEUES.historyBackfill, id);
    return { action: "retried", jobId: id };
  }
  return { action: "exists", jobId: id, state: existing?.state ?? null };
}

/**
 * Xếp một phần nạp thêm lịch sử cũ. Id cố định từ `<user>:<nguồn>:<revision>:<điểm dừng>:<lần lỗi>`, nên handler chạy
 * lại không hẹn trùng. `db` ghi job trong transaction đang mở của người gọi.
 */
export async function sendHistoryExtend(
  boss: JobSender,
  job: HistoryExtendJob,
  options: { cursor: string; attempt?: number; startAfter?: Date; db?: SendOptions["db"] },
): Promise<string | null> {
  if (!job.userId.trim() || !job.source.trim()) throw new Error("Job nạp thêm lịch sử cần userId và nguồn");
  const owner = `${job.userId}:${job.source}`;
  return boss.send(QUEUES.historyExtend, job, {
    id: jobIdFromKey(QUEUES.historyExtend, `${owner}:${job.revision}:${options.cursor}:${options.attempt ?? 0}`),
    singletonKey: owner,
    ...(options.startAfter ? { startAfter: options.startAfter } : {}),
    ...(options.db ? { db: options.db } : {}),
  });
}

/**
 * Khoá chống trùng của một lô tính lại lịch sử: `<user>:<phiên bản>:<ngày đầu lô>:<ngày cuối>`, thêm
 * `:<requestId>` khi lượt có mã.
 */
export function recomputeHistoryKey(job: RecomputeHistoryJob): string {
  assertRecomputeHistoryJob(job);
  const base = `${job.userId}:${job.algoVersion}:${job.cursorDate}:${job.toDate}`;
  return job.requestId ? `${base}:${job.requestId}` : base;
}

const isCalendarDate = (value: unknown): value is string =>
  typeof value === "string" &&
  ISO_DATE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/** Kiểm dữ liệu job `recompute-history` (từ hàng đợi hoặc code gọi); sai thì ném lỗi tiếng Việt. */
export function assertRecomputeHistoryJob(data: unknown): asserts data is RecomputeHistoryJob {
  const job = data as Partial<RecomputeHistoryJob> | null;
  if (typeof job?.userId !== "string" || !job.userId.trim()) {
    throw new TypeError("Job tính lại lịch sử thiếu userId");
  }
  if (typeof job.algoVersion !== "string" || !/^\d+\.\d+\.\d+$/.test(job.algoVersion)) {
    throw new TypeError(`Phiên bản công thức "${String(job.algoVersion)}" của job tính lại lịch sử phải có dạng X.Y.Z`);
  }
  for (const field of ["cursorDate", "toDate"] as const) {
    if (!isCalendarDate(job[field])) {
      throw new TypeError(`${field} "${String(job[field])}" của job tính lại lịch sử phải là ngày YYYY-MM-DD có thật`);
    }
  }
  if (job.cursorDate! > job.toDate!) {
    throw new RangeError(`cursorDate ${job.cursorDate} sau toDate ${job.toDate} của job tính lại lịch sử`);
  }
  if (job.requestId !== undefined && (typeof job.requestId !== "string" || !job.requestId.trim())) {
    throw new TypeError("requestId của job tính lại lịch sử, nếu có, phải là chuỗi không rỗng");
  }
}

/**
 * Xếp một lô tính lại lịch sử với `id = jobIdFromKey("recompute-history", recomputeHistoryKey(job))`:
 * gửi lại đúng lô đó (handler chạy lại sau khi worker chết, khởi động worker lần nữa trong ngày) trả
 * `null` thay vì sinh job thứ hai.
 */
export async function sendRecomputeHistory(
  boss: JobSender,
  job: RecomputeHistoryJob,
  options: { db?: SendOptions["db"] } = {},
): Promise<string | null> {
  const key = recomputeHistoryKey(job);
  return boss.send(QUEUES.recomputeHistory, job, {
    id: jobIdFromKey(QUEUES.recomputeHistory, key),
    ...(options.db ? { db: options.db } : {}),
  });
}

/** Kiểm dữ liệu job `recompute-derived`; sai thì ném lỗi tiếng Việt. */
export function assertRecomputeDerivedJob(data: unknown): asserts data is RecomputeDerivedJob {
  const job = data as Partial<RecomputeDerivedJob> | null;
  if (typeof job?.userId !== "string" || !job.userId.trim()) {
    throw new TypeError("Job tính lại Căng thẳng và Năng lượng thiếu userId");
  }
  if (!Array.isArray(job.dates) || job.dates.length === 0) {
    throw new TypeError("Job tính lại Căng thẳng và Năng lượng cần ít nhất một ngày");
  }
  for (const date of job.dates) {
    if (!isCalendarDate(date)) {
      throw new TypeError(`Ngày "${String(date)}" của job tính lại Căng thẳng và Năng lượng phải là ngày YYYY-MM-DD có thật`);
    }
  }
  if (job.full !== undefined && typeof job.full !== "boolean") {
    throw new TypeError("Cờ full của job tính lại Căng thẳng và Năng lượng phải là true hoặc false");
  }
}

/**
 * Xếp job `recompute-derived` sau một job điểm đã xong (`recompute-scores`, hoặc lô cuối của
 * `recompute-history`), cùng người: `id = jobIdFromKey("recompute-derived", <user>:<id job điểm>)`, nên job
 * điểm chạy lại (thử lại sau lỗi) không sinh job thứ hai, khi đó trả `null`.
 */
export async function sendRecomputeDerived(
  boss: JobSender,
  job: RecomputeDerivedJob,
  options: { afterJobId: string },
): Promise<string | null> {
  assertRecomputeDerivedJob(job);
  return boss.send(QUEUES.recomputeDerived, job, { id: recomputeDerivedJobId(job.userId, options.afterJobId) });
}

/**
 * Id cố định của job `recompute-derived` xếp sau job điểm `afterJobId` của người `userId`; job lời khuyên dùng id này
 * để chờ Căng thẳng và Năng lượng của cùng lượt.
 */
export function recomputeDerivedJobId(userId: string, afterJobId: string): string {
  if (!afterJobId.trim()) throw new Error("Khoá tính lại Căng thẳng và Năng lượng cần id job điểm vừa xong");
  return jobIdFromKey(QUEUES.recomputeDerived, `${userId}:${afterJobId}`);
}

/** Kiểm dữ liệu job `weekly-summary`; sai thì ném lỗi tiếng Việt. */
export function assertWeeklySummaryJob(data: unknown): asserts data is WeeklySummaryJob {
  const job = data as Partial<WeeklySummaryJob> | null;
  if (typeof job?.userId !== "string" || !job.userId.trim()) throw new TypeError("Job tổng kết tuần thiếu userId");
  if (!isCalendarDate(job.weekStart) || new Date(`${job.weekStart}T00:00:00Z`).getUTCDay() !== 1) {
    throw new TypeError(`weekStart "${String(job.weekStart)}" của job tổng kết tuần phải là Thứ Hai YYYY-MM-DD`);
  }
}

/**
 * Xếp job tổng kết tuần với `id = jobIdFromKey("weekly-summary", <user>:<Thứ Hai>:weekly)`: gửi lại cùng tuần (nhịp
 * phút sau, job nhịp thử lại) trả `null` thay vì sinh job thứ hai.
 */
export async function sendWeeklySummary(boss: JobSender, job: WeeklySummaryJob): Promise<string | null> {
  assertWeeklySummaryJob(job);
  const key = weeklySummaryJobKey(job.userId, job.weekStart);
  return boss.send(QUEUES.weeklySummary, job, { id: jobIdFromKey(QUEUES.weeklySummary, key), singletonKey: key });
}

/** Khoá chống trùng của job lời khuyên buổi sáng: `<user>:<ngày>:morning` (mỗi người mỗi ngày một job). */
export function generateAdviceKey(userId: string, date: string): string {
  if (!userId.trim() || !isCalendarDate(date)) throw new Error("Khoá lời khuyên buổi sáng cần userId và ngày YYYY-MM-DD");
  return `${userId}:${date}:morning`;
}

/** Kiểm dữ liệu job `generate-advice`; sai thì ném lỗi tiếng Việt. */
export function assertGenerateAdviceJob(data: unknown): asserts data is GenerateAdviceJob {
  const job = data as Partial<GenerateAdviceJob> | null;
  if (typeof job?.userId !== "string" || !job.userId.trim()) throw new TypeError("Job lời khuyên buổi sáng thiếu userId");
  if (!isCalendarDate(job.date)) {
    throw new TypeError(`Ngày "${String(job.date)}" của job lời khuyên buổi sáng phải là ngày YYYY-MM-DD có thật`);
  }
  if (job.afterJobId !== undefined && (typeof job.afterJobId !== "string" || !job.afterJobId.trim())) {
    throw new TypeError("afterJobId của job lời khuyên buổi sáng, nếu có, phải là chuỗi không rỗng");
  }
  if (job.regenerate !== undefined && (job.regenerate !== true || job.afterJobId === undefined)) {
    throw new TypeError("regenerate của job lời khuyên buổi sáng chỉ nhận true và cần afterJobId");
  }
}

/**
 * Xếp job lời khuyên buổi sáng với id cố định từ `generateAdviceKey`: lượt đồng bộ buổi sáng chạy lại (thử lại sau 429,
 * worker khởi động lại) không sinh job thứ hai, trả `null`. Lượt sinh lại (`regenerate`) khoá theo thêm id job tính
 * điểm của lần đồng bộ, nên mỗi lần dữ liệu mới về có thể sinh lại một lần.
 */
export async function sendGenerateAdvice(boss: JobSender, job: GenerateAdviceJob): Promise<string | null> {
  assertGenerateAdviceJob(job);
  const base = generateAdviceKey(job.userId, job.date);
  const key = job.regenerate ? `${base}:${job.afterJobId}` : base;
  return boss.send(QUEUES.generateAdvice, job, { id: jobIdFromKey(QUEUES.generateAdvice, key), singletonKey: key });
}
