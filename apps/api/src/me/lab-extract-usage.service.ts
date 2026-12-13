import { Inject, Injectable } from "@nestjs/common";
import { labExtractUsage } from "@kinetiq/db";
import { and, eq, lt, sql } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { todayInVietnam } from "../today/today-date.js";
import { LAB_EXTRACT_CONFIG, type LabExtractConfig } from "./lab-extract.config.js";

/**
 * Đếm lượt đọc phiếu theo người theo ngày giờ Việt Nam trong `lab_extract_usage` (RLS theo chủ dòng). Một câu
 * `insert … on conflict do update … where count < giới hạn` vừa tạo dòng đầu ngày vừa tăng đếm nguyên tử, nên
 * đúng khi nhiều instance API cùng nhận yêu cầu của một người. Lượt đã tính không bao giờ được hoàn lại.
 */
@Injectable()
export class LabExtractUsageService {
  constructor(
    @Inject(UserContextService) private readonly userContext: UserContextService,
    @Inject(LAB_EXTRACT_CONFIG) private readonly config: LabExtractConfig,
  ) {}

  /**
   * Tính một lượt cho người trong phiên. Trả số lượt còn lại sau lượt này, hoặc `null` khi hôm nay đã dùng hết
   * (không tính thêm). Giao dịch được ghi xong trước khi gọi Claude.
   */
  async consume(session: UserContextSession, now: Date = new Date()): Promise<number | null> {
    const limit = this.config.dailyLimit;
    const rows = await this.userContext.run(session, (tx) =>
      tx
        .insert(labExtractUsage)
        .values({ userId: session.user.id, day: todayInVietnam(now), count: 1, updatedAt: now })
        .onConflictDoUpdate({
          target: [labExtractUsage.userId, labExtractUsage.day],
          set: { count: sql`${labExtractUsage.count} + 1`, updatedAt: now },
          setWhere: lt(labExtractUsage.count, limit),
        })
        .returning({ count: labExtractUsage.count }),
    );
    const used = rows[0]?.count;
    return used === undefined ? null : Math.max(0, limit - used);
  }

  /**
   * Trả lại một lượt đã tính trong cùng ngày của `now`, dùng khi Claude lỗi nên người dùng không nhận được kết
   * quả. Không bao giờ dùng cho việc người dùng huỷ hay ngắt kết nối.
   */
  async release(session: UserContextSession, now: Date): Promise<void> {
    await this.userContext.run(session, (tx) =>
      tx
        .update(labExtractUsage)
        .set({ count: sql`greatest(${labExtractUsage.count} - 1, 0)`, updatedAt: new Date() })
        .where(and(eq(labExtractUsage.userId, session.user.id), eq(labExtractUsage.day, todayInVietnam(now)))),
    );
  }

  /** Số lượt còn lại hôm nay của người trong phiên, không tính thêm. */
  async remaining(session: UserContextSession, now: Date = new Date()): Promise<number> {
    const rows = await this.userContext.run(session, (tx) =>
      tx
        .select({ count: labExtractUsage.count })
        .from(labExtractUsage)
        .where(and(eq(labExtractUsage.userId, session.user.id), eq(labExtractUsage.day, todayInVietnam(now)))),
    );
    return Math.max(0, this.config.dailyLimit - (rows[0]?.count ?? 0));
  }
}
