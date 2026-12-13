// Tính lại Căng thẳng và Năng lượng của một người rồi ghi `derived_days`, trong một transaction
// `withUserContext` giữ khoá theo người dùng (`pg_advisory_xact_lock`): hai job của cùng người không chạy
// chồng, và job sau đọc được số dư job trước vừa ghi. Handler `recompute-derived` và lệnh dev
// `derived:recompute` dùng chung hàm này.
import { withUserContext, type Database, type DataSource, type UserTransaction } from "@kinetiq/db";
import { computeDerived, datesBetween, shiftDate, stressDatesFor, vnDateOf } from "./derived-compute.js";
import {
  loadDerivedDataset,
  lockUserDerived,
  readCarryBefore,
  readFirstSampleDate,
  saveEnergyDays,
  saveStressDays,
} from "./derived-store.js";

export interface RecomputeUserDerivedInput {
  userId: string;
  /** Ngày ghi lại Căng thẳng `YYYY-MM-DD`; ngày sau hôm nay bị bỏ. */
  stressDates: readonly string[];
  /** Ngày sớm nhất có dữ liệu đổi: Năng lượng tính lại từ đây tới hôm nay. */
  energyFrom: string;
  /**
   * Bỏ qua số dư đã lưu, tính lại Căng thẳng mọi ngày và Năng lượng cả chuỗi từ ngày đầu có mẫu nhịp tim
   * (sau khi tính lại điểm lịch sử của phiên bản mới).
   */
  full?: boolean;
  /**
   * Chỉ tính và ghi Căng thẳng của `stressDates`, không đụng Năng lượng và số dư (`energyFrom` bị bỏ qua). Dùng trước
   * khi tính điểm: Sẵn sàng tập đọc Căng thẳng ngày D − 1, còn Năng lượng đọc Hồi phục nên chỉ tính được sau điểm.
   */
  stressOnly?: boolean;
}

export interface RecomputeUserDerivedResult {
  /** Khoảng đã tính `[begin, today]`; `null` khi chưa có mẫu nhịp tim nào. */
  range: { begin: string; today: string } | null;
  stress: { written: number; deleted: number; days: number };
  energy: { written: number; deleted: number; days: number };
  invalid: { date: string; kind: "stress" | "energy"; message: string }[];
  /** Người dùng đã bị xoá trước khi job chạy: không ghi gì và không thử lại. */
  userGone?: boolean;
}

function isDeletedUserError(error: unknown): boolean {
  const own = error as { code?: unknown; constraint?: unknown; cause?: unknown };
  const cause = (typeof own.cause === "object" && own.cause !== null ? own.cause : {}) as { code?: unknown; constraint?: unknown };
  return (own.code ?? cause.code) === "23503" && (own.constraint ?? cause.constraint) === "derived_days_user_id_user_id_fk";
}

const EMPTY = { written: 0, deleted: 0, days: 0 };


/** Căng thẳng các ngày `stressDates` (tới hôm nay), không số dư: không cần chuỗi từ ngày đầu có mẫu. */
async function recomputeStressOnly(
  tx: UserTransaction,
  input: RecomputeUserDerivedInput,
  source: DataSource,
  now: Date,
): Promise<RecomputeUserDerivedResult> {
  const today = vnDateOf(now);
  const dates = [...new Set(input.stressDates)].filter((d) => d <= today).sort();
  if (dates.length === 0) return { range: null, stress: EMPTY, energy: EMPTY, invalid: [] };
  const begin = dates[0]!;
  const end = dates[dates.length - 1]!;
  const data = await loadDerivedDataset(tx, { userId: input.userId, source, begin, today: end, now });
  const result = computeDerived(data, { begin, today: end, startCarry: null, stressDates: new Set(dates), stressOnly: true });
  const stress = await saveStressDays(tx, input.userId, result.stress);
  const days = [...result.stress.values()].filter((v) => v !== null).length;
  return { range: { begin, today: end }, stress: { ...stress, days }, energy: EMPTY, invalid: result.invalid };
}

export async function recomputeUserDerived(
  db: Database,
  input: RecomputeUserDerivedInput,
  options: { source?: DataSource; now?: Date } = {},
): Promise<RecomputeUserDerivedResult> {
  const now = options.now ?? new Date();
  const source = options.source ?? "garmin";
  const today = vnDateOf(now);
  const energyFrom = shiftDate(input.energyFrom, 0);
  input.stressDates.forEach((d) => shiftDate(d, 0));
  try {
    return await withUserContext(db, { userId: input.userId, role: "member" }, async (tx) => {
      await lockUserDerived(tx, input.userId);
      if (input.stressOnly) return await recomputeStressOnly(tx, input, source, now);
      const previous = input.full ? null : await readCarryBefore(tx, input.userId, energyFrom);
      // Có số dư của ngày đã đóng: tính tiếp từ ngày sau nó. Ngày chưa đóng hoặc không mẫu ở giữa được tính
      // lại (đủ cửa sổ, đếm khoảng thiếu). Chưa có: tính cả chuỗi từ ngày đầu có mẫu nhịp tim.
      const begin = previous ? shiftDate(previous.date, 1) : await readFirstSampleDate(tx, input.userId, source);
      if (begin === null || begin > today) {
        return { range: null, stress: EMPTY, energy: EMPTY, invalid: [] };
      }
      // Ngày trước `energyFrom` mà lượt này lùi về (ngày chưa đóng) cũng có cửa sổ Căng thẳng bị cắt: tính
      // lại luôn. Dòng có nội dung không đổi không bị ghi, nên thêm ngày không làm đổi `computed_at`.
      const reopened = datesBetween(begin, input.full ? today : shiftDate(energyFrom, -1));
      const stressDates = new Set([...input.stressDates, ...reopened].filter((d) => d >= begin && d <= today));
      const data = await loadDerivedDataset(tx, { userId: input.userId, source, begin, today, now });
      const result = computeDerived(data, { begin, today, startCarry: previous?.carry ?? null, stressDates });
      const stress = await saveStressDays(tx, input.userId, result.stress);
      // Năng lượng ghi từ `begin` (gồm ngày chưa từng tính trước `energyFrom`) tới hôm nay.
      const energy = await saveEnergyDays(tx, input.userId, result.energy);
      const count = (m: ReadonlyMap<string, unknown>) => [...m.values()].filter((v) => v !== null).length;
      return {
        range: { begin, today },
        stress: { ...stress, days: count(result.stress) },
        energy: { ...energy, days: count(result.energy) },
        invalid: result.invalid,
      };
    });
  } catch (error) {
    if (isDeletedUserError(error)) return { range: null, stress: EMPTY, energy: EMPTY, invalid: [], userGone: true };
    throw error;
  }
}

/** Mọi ngày `[from, hôm nay]` cho lệnh dev: Căng thẳng ghi lại cả khoảng, Năng lượng từ `from`. */
export function fullRangeInput(userId: string, from: string, now: Date = new Date()): RecomputeUserDerivedInput {
  return { userId, stressDates: datesBetween(from, vnDateOf(now)), energyFrom: from };
}

/**
 * Tính lại Căng thẳng của các ngày sinh lý `dates` (và ngày sau, phần đêm) trước khi tính điểm, để Sẵn sàng tập
 * của ngày kế tiếp đọc đúng Căng thẳng vừa đổi. Không đụng Năng lượng: Năng lượng đọc Hồi phục nên do job
 * `recompute-derived` tính sau điểm. Chạy lại an toàn: dòng nội dung không đổi không bị ghi.
 */
export async function recomputeUserStress(
  db: Database,
  input: { userId: string; dates: readonly string[] },
  options: { source?: DataSource; now?: Date } = {},
): Promise<RecomputeUserDerivedResult> {
  const today = vnDateOf(options.now ?? new Date());
  const dates = [...input.dates].sort();
  return recomputeUserDerived(
    db,
    { userId: input.userId, stressDates: stressDatesFor(dates, today), energyFrom: dates[0] ?? today, stressOnly: true },
    options,
  );
}
