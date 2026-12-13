import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  LabResultSchema,
  isOutOfReferenceRange,
  type CreateLabResultsRequest,
  type LabResult,
  type UpdateLabResultRequest,
} from "@kinetiq/contracts";
import { labResults } from "@kinetiq/db";
import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { labValidationException } from "./lab-results-body.pipe.js";

type LabResultRow = typeof labResults.$inferSelect;

export const LAB_RESULT_NOT_FOUND_MESSAGE = "Không tìm thấy kết quả xét nghiệm này.";

function notFound(): ApiException {
  return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", LAB_RESULT_NOT_FOUND_MESSAGE);
}

/**
 * Dòng DB sang hợp đồng, tính `outOfRange` lúc đọc và kiểm lại theo `LabResultSchema` để dữ liệu lệch hợp đồng
 * (sửa tay trong DB) thành lỗi 500 thay vì trả sai.
 */
export function toLabResult(row: LabResultRow): LabResult {
  return LabResultSchema.parse({
    id: row.id,
    measuredOn: row.measuredOn,
    analyte: row.analyte,
    name: row.name,
    value: row.value,
    unit: row.unit,
    refLow: row.refLow,
    refHigh: row.refHigh,
    refText: row.refText,
    labName: row.labName,
    source: row.source,
    outOfRange: isOutOfReferenceRange(row.value, row.refLow, row.refHigh),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

/**
 * Kết quả xét nghiệm của chính người gọi, đọc và ghi qua `UserContextService` (RLS). Luôn lọc theo mã của
 * phiên: Admin đọc được dòng của mọi người ở tầng RLS nhưng route `/api/me/lab-results` chỉ chạm dòng của
 * mình, và dòng của người khác trả 404 như dòng không tồn tại. Giá trị xét nghiệm không bao giờ được ghi log.
 */
@Injectable()
export class LabResultsService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /**
   * Mới nhất trước: ngày khám giảm dần. Trong cùng ngày, dòng giữ thứ tự thêm vào (các dòng của một lần khám
   * có `created_at` lệch nhau 1 ms theo thứ tự gửi để thứ tự này ổn định).
   */
  async list(session: UserContextSession): Promise<LabResult[]> {
    const rows = await this.userContext.run(session, (tx) =>
      tx
        .select()
        .from(labResults)
        .where(eq(labResults.userId, session.user.id))
        .orderBy(desc(labResults.measuredOn), asc(labResults.createdAt), labResults.id),
    );
    return rows.map(toLabResult);
  }

  /** Ghi mọi dòng của một lần khám trong một giao dịch: một dòng lỗi thì không dòng nào được lưu. */
  async create(session: UserContextSession, request: CreateLabResultsRequest): Promise<LabResult[]> {
    const now = Date.now();
    const rows = await this.userContext.run(session, (tx) =>
      tx
        .insert(labResults)
        .values(
          request.items.map((item, index) => ({
            createdAt: new Date(now + index),
            userId: session.user.id,
            measuredOn: request.measuredOn,
            labName: request.labName ?? null,
            source: request.source,
            analyte: item.analyte,
            name: item.name ?? null,
            value: item.value,
            unit: item.unit,
            refLow: item.refLow ?? null,
            refHigh: item.refHigh ?? null,
            refText: item.refText ?? null,
          })),
        )
        .returning(),
    );
    return rows.map(toLabResult);
  }

  /**
   * Gửi trường nào đổi trường đó. Dòng sau khi gộp được kiểm lại theo hợp đồng (ví dụ đổi sang `other` thì
   * phải có tên, đơn vị phải thuộc chỉ số mới) và sai thì 400. Không có dòng của người gọi với mã này thì 404.
   */
  async update(session: UserContextSession, id: string, changes: UpdateLabResultRequest): Promise<LabResult> {
    if (!z.uuid().safeParse(id).success) throw notFound();
    const row = await this.userContext.run(session, async (tx) => {
      const [current] = await tx
        .select()
        .from(labResults)
        .where(and(eq(labResults.id, id), eq(labResults.userId, session.user.id)))
        .for("update")
        .limit(1);
      if (!current) throw notFound();
      const before = toLabResult(current);
      const merged = { ...before, ...changes };
      const checked = LabResultSchema.safeParse({
        ...merged,
        outOfRange: isOutOfReferenceRange(merged.value, merged.refLow, merged.refHigh),
      });
      if (!checked.success) throw labValidationException(checked.error.issues);
      const [updated] = await tx
        .update(labResults)
        .set({ ...changes, updatedAt: new Date() })
        .where(and(eq(labResults.id, id), eq(labResults.userId, session.user.id)))
        .returning();
      return updated;
    });
    if (!row) throw new Error("LabResultsService: update không trả về dòng nào");
    return toLabResult(row);
  }

  async remove(session: UserContextSession, id: string): Promise<void> {
    if (!z.uuid().safeParse(id).success) throw notFound();
    const removed = await this.userContext.run(session, (tx) =>
      tx
        .delete(labResults)
        .where(and(eq(labResults.id, id), eq(labResults.userId, session.user.id)))
        .returning({ id: labResults.id }),
    );
    if (removed.length === 0) throw notFound();
  }
}
