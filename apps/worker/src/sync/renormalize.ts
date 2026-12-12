// Chuẩn hoá lại từ `raw_payloads` đã lưu, không gọi nguồn: xoá dòng chuẩn hoá của khoảng rồi chạy lại
// đúng đường chuẩn hoá của đồng bộ. Có tuỳ chọn băm nội dung trước và sau để chứng minh kết quả giống hệt.
import { withUserContext, type Database } from "@kinetiq/db";
import { assertDateRange } from "./date-range.js";
import {
  deleteNormalizedRange,
  digestNormalizedRange,
  normalizeStoredRange,
  NORMALIZED_TABLES,
  type NormalizedCounts,
  type NormalizedTable,
  type TableDigest,
  type UserSourceRange,
} from "./normalized-store.js";

export interface RenormalizeInput extends UserSourceRange {
  /** Băm chín bảng chuẩn hoá trong khoảng trước khi xoá và sau khi chuẩn hoá lại. */
  compare?: boolean;
}

export interface RenormalizeResult {
  deleted: NormalizedCounts;
  written: NormalizedCounts;
  /** Chỉ có khi `compare`. */
  before?: Record<NormalizedTable, TableDigest>;
  after?: Record<NormalizedTable, TableDigest>;
  /** Bảng có băm hoặc số dòng khác nhau giữa trước và sau; rỗng là giống hệt. */
  differences?: NormalizedTable[];
}

/**
 * Chạy trong một transaction của `withUserContext` (người được chuẩn hoá lại): lỗi giữa chừng thì
 * huỷ cả bước xoá, bảng giữ nguyên.
 */
export async function renormalize(db: Database, input: RenormalizeInput): Promise<RenormalizeResult> {
  assertDateRange(input, Number.POSITIVE_INFINITY);
  const scope: UserSourceRange = { userId: input.userId, source: input.source, from: input.from, to: input.to };
  return withUserContext(db, { userId: input.userId, role: "member" }, async (tx) => {
    const before = input.compare ? await digestNormalizedRange(tx, scope) : undefined;
    const deleted = await deleteNormalizedRange(tx, scope);
    const written = await normalizeStoredRange(tx, scope);
    if (!before) return { deleted, written };
    const after = await digestNormalizedRange(tx, scope);
    const differences = NORMALIZED_TABLES.filter(
      (t) => before[t].hash !== after[t].hash || before[t].rows !== after[t].rows,
    );
    return { deleted, written, before, after, differences };
  });
}
