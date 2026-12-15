// Lời khuyên theo khung giờ cho màn Hôm nay (Spec §10.8). Khung `morning` đọc bản worker đã lưu (`recommendations`)
// khi bản đó sinh lúc đã đủ dữ liệu sau ngủ (`data_status = 'ready'`); chưa có bản, hay bản lưu là bản lùi thiếu số
// đêm qua, thì dựng bản luật khi đọc để thẻ khớp số đang hiện cùng màn. Khung `training` và `evening` luôn dựng khi đọc. Lỗi khi dựng không làm hỏng màn
// Hôm nay: trả `null` và log không kèm nội dung.
import { Logger } from "@nestjs/common";
import type { DayAdvice } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { buildDayAdvice, readMorningAdvice, vietnamIso, type DayFacts } from "@kinetiq/worker";
import { todayInVietnam } from "../today/today-date.js";
import type { ResolvedWindow } from "./advice-window.js";

const logger = new Logger("DayAdvice");

/**
 * Lời khuyên của khung `resolved` lúc `now`. `facts` là dữ kiện đã đọc của cùng ngày (khi `adviceDate` trùng ngày đang
 * xem) để khỏi đọc lại. Chạy trong savepoint của `tx`: truy vấn lỗi không làm huỷ cả transaction của màn Hôm nay.
 */
export async function getDayAdvice(
  tx: UserTransaction,
  userId: string,
  resolved: ResolvedWindow,
  now: Date,
  facts?: DayFacts,
): Promise<DayAdvice | null> {
  try {
    return await tx.transaction(async (sp) => {
      const { adviceDate: date, window, availableWindows } = resolved;
      if (window === "morning") {
        const stored = await readMorningAdvice(sp, userId, date);
        if (stored?.dataStatus === "ready") return { ...stored.advice, availableWindows };
      }
      const request = { date, window, availableWindows, today: todayInVietnam(now), generatedAt: vietnamIso(now) };
      const built = await buildDayAdvice(sp, userId, request, facts?.date === date ? facts : undefined);
      return built.advice;
    });
  } catch (err) {
    // Không ghi `message`: lỗi truy vấn kèm tham số, lỗi schema kèm chữ lời khuyên.
    logger.warn(`Không dựng được lời khuyên ${resolved.window} ngày ${resolved.adviceDate} (${err instanceof Error ? err.name : "lỗi"})`);
    return null;
  }
}
