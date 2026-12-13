import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import {
  BODY_MEASUREMENT_FIELDS,
  ManualBodyMeasurementSchema,
  type ManualBodyMeasurement,
  type UpsertBodyMeasurementRequest,
} from "@kinetiq/contracts";
import { bodyMeasurements, type UserTransaction } from "@kinetiq/db";
import { and, desc, eq } from "drizzle-orm";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { recomputeDayCount, RecomputeScoresQueueService } from "./recompute-scores-queue.service.js";

export const BODY_MEASUREMENT_NOT_FOUND_MESSAGE = "Không tìm thấy lần khám ngày này.";

/** Thông báo khi không xếp được job tính lại: lần khám chưa đổi, người dùng chỉ cần lưu lại. */
export const BODY_RECOMPUTE_UNAVAILABLE_MESSAGE =
  "Chưa lưu được lần khám vì hệ thống tạm chưa tính lại được điểm. Số đo của bạn chưa thay đổi, hãy thử lại sau ít phút.";

const columns = {
  measureDate: bodyMeasurements.measureDate,
  ...Object.fromEntries(BODY_MEASUREMENT_FIELDS.map((f) => [f, bodyMeasurements[f]])),
  updatedAt: bodyMeasurements.updatedAt,
} as { measureDate: typeof bodyMeasurements.measureDate; updatedAt: typeof bodyMeasurements.updatedAt } & {
  [K in (typeof BODY_MEASUREMENT_FIELDS)[number]]: (typeof bodyMeasurements)[K];
};

type Row = { measureDate: string; updatedAt: Date } & Record<(typeof BODY_MEASUREMENT_FIELDS)[number], number | null>;

/** Dòng DB sang hợp đồng; dữ liệu lệch hợp đồng (sửa tay trong DB) thành lỗi 500 thay vì trả sai. */
function toMeasurement(row: Row): ManualBodyMeasurement {
  return ManualBodyMeasurementSchema.parse({ ...row, updatedAt: row.updatedAt.toISOString() });
}

/**
 * Lần khám tự nhập của chính người gọi: dòng `body_measurements` có `source = 'manual'`, mỗi ngày một dòng,
 * đọc và ghi qua `UserContextService` (RLS) và luôn lọc theo mã của phiên. Dòng Garmin không bao giờ bị chạm.
 * Lần ghi làm đổi cân nặng của một ngày thì trong cùng giao dịch xếp job tính lại điểm 28 ngày gần nhất, vì
 * cân nặng là đầu vào của Strain; xếp job lỗi thì rollback và trả 503.
 */
@Injectable()
export class BodyMeasurementsService {
  constructor(
    @Inject(UserContextService) private readonly userContext: UserContextService,
    @Inject(RecomputeScoresQueueService) private readonly recomputeQueue: RecomputeScoresQueueService,
  ) {}

  /** Mới nhất trước. */
  async list(session: UserContextSession): Promise<ManualBodyMeasurement[]> {
    const rows = await this.userContext.run(session, (tx) =>
      tx.select(columns).from(bodyMeasurements).where(this.mine(session)).orderBy(desc(bodyMeasurements.measureDate)),
    );
    return (rows as Row[]).map(toMeasurement);
  }

  /** Thêm hoặc thay cả lần khám ngày `date`; trường không gửi là không đo. */
  async upsert(session: UserContextSession, date: string, request: UpsertBodyMeasurementRequest): Promise<ManualBodyMeasurement> {
    const values = Object.fromEntries(BODY_MEASUREMENT_FIELDS.map((f) => [f, request[f] ?? null])) as Record<
      (typeof BODY_MEASUREMENT_FIELDS)[number],
      number | null
    >;
    const row = await this.userContext.run(session, async (tx) => {
      const before = await this.weightOn(tx, session, date);
      const [saved] = await tx
        .insert(bodyMeasurements)
        .values({ userId: session.user.id, source: "manual", measureDate: date, rawPayloadId: null, measuredAt: null, ...values })
        .onConflictDoUpdate({
          target: [bodyMeasurements.userId, bodyMeasurements.source, bodyMeasurements.measureDate],
          set: { ...values, updatedAt: new Date() },
        })
        .returning(columns);
      if (before !== values.weightKg) await this.recompute(session, tx, date);
      return saved;
    });
    if (!row) throw new Error("BodyMeasurementsService: upsert không trả về dòng nào");
    return toMeasurement(row as Row);
  }

  /** Xoá lần khám ngày `date`; không có thì 404. */
  async remove(session: UserContextSession, date: string): Promise<void> {
    await this.userContext.run(session, async (tx) => {
      const deleted = await tx
        .delete(bodyMeasurements)
        .where(and(this.mine(session), eq(bodyMeasurements.measureDate, date)))
        .returning({ weightKg: bodyMeasurements.weightKg });
      if (deleted.length === 0) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", BODY_MEASUREMENT_NOT_FOUND_MESSAGE);
      if (deleted[0]!.weightKg !== null) await this.recompute(session, tx, date);
    });
  }

  private mine(session: UserContextSession) {
    return and(eq(bodyMeasurements.userId, session.user.id), eq(bodyMeasurements.source, "manual"));
  }

  /** Cân nặng của lần khám ngày `date` trước lần ghi; chưa có lần khám thì `null`. */
  private async weightOn(tx: UserTransaction, session: UserContextSession, date: string): Promise<number | null> {
    const [row] = await tx
      .select({ weightKg: bodyMeasurements.weightKg })
      .from(bodyMeasurements)
      .where(and(this.mine(session), eq(bodyMeasurements.measureDate, date)))
      .limit(1)
      // Khoá dòng để hai lần lưu cùng ngày nối tiếp nhau: lần sau thấy cân nặng lần trước đã ghi.
      .for("update");
    return row?.weightKg ?? null;
  }

  /** Cân nặng đổi từ ngày `date`: tính lại từ ngày đó tới hôm nay (ít nhất 28 ngày, tối đa một năm). */
  private recompute(session: UserContextSession, tx: UserTransaction, date: string): Promise<void> {
    return this.recomputeQueue.sendRecent(
      session.user.id,
      "body",
      BODY_RECOMPUTE_UNAVAILABLE_MESSAGE,
      tx,
      recomputeDayCount(date),
    );
  }
}
