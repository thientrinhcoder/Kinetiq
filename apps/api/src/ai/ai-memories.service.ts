import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { AiMemory } from "@kinetiq/contracts";
import { aiMemories } from "@kinetiq/db";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";

/** Điều trợ lý ghi nhớ về chính người gọi; người dùng chỉ xem và xoá, trợ lý mới ghi. */
@Injectable()
export class AiMemoriesService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** Mới nhất trước. */
  async list(session: UserContextSession): Promise<AiMemory[]> {
    const rows = await this.userContext.run(session, (tx) =>
      tx
        .select({ id: aiMemories.id, content: aiMemories.content, createdAt: aiMemories.createdAt })
        .from(aiMemories)
        .where(eq(aiMemories.userId, session.user.id))
        .orderBy(desc(aiMemories.createdAt), desc(aiMemories.id)),
    );
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }

  /** Mã sai dạng, không có hay của người khác đều 404 như nhau. */
  async remove(session: UserContextSession, id: string): Promise<void> {
    const removed = z.uuid().safeParse(id).success
      ? await this.userContext.run(session, (tx) =>
          tx
            .delete(aiMemories)
            .where(and(eq(aiMemories.id, id), eq(aiMemories.userId, session.user.id)))
            .returning({ id: aiMemories.id }),
        )
      : [];
    if (removed.length === 0) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy ghi nhớ này.");
  }
}
