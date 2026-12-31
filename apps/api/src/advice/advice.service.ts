// Lời khuyên theo khung giờ cho màn Hôm nay (Spec §10.8). Khung `morning` đọc bản worker đã lưu (`recommendations`)
// khi bản đó sinh lúc đã đủ dữ liệu sau ngủ (`data_status = 'ready'`); còn lại dựng bản luật khi đọc để thẻ khớp số đang
// hiện cùng màn. Nhận định AI đã lưu được đặt lên bản luật khi còn khớp số; ở đây không bao giờ gọi hãng AI. Lỗi khi dựng
// không làm hỏng màn Hôm nay: trả `null` và log không kèm nội dung.
import { Logger } from "@nestjs/common";
import type { DayAdvice } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { readAdviceView, vietnamIso, type AdviceViewRequest, type AiAdviceDeps, type DayFacts } from "@kinetiq/worker";
import { loadEncryptionKeyForApi } from "../sources/encryption-key.js";
import { todayInVietnam } from "../today/today-date.js";
import { resolveWindow, type ResolvedWindow } from "./advice-window.js";

const logger = new Logger("DayAdvice");

let sharedDeps: AiAdviceDeps | undefined;
/** Phần phụ thuộc của nhận định AI, một bản cho cả tiến trình; API đã dừng lúc khởi động nếu thiếu khoá mã hoá. */
export function aiAdviceDeps(): AiAdviceDeps {
  sharedDeps ??= { encryptionKey: loadEncryptionKeyForApi(), log: (message) => logger.warn(message) };
  return sharedDeps;
}

/** Yêu cầu đọc lời khuyên của khung `resolved` lúc `now`; `current` khi đó đúng là khung hiện tại. */
export function adviceViewRequest(resolved: ResolvedWindow, now: Date): AdviceViewRequest {
  const today = todayInVietnam(now);
  const current = resolveWindow(now, today);
  return {
    date: resolved.adviceDate,
    window: resolved.window,
    availableWindows: resolved.availableWindows,
    today,
    generatedAt: vietnamIso(now),
    current: resolved.adviceDate === current.adviceDate && resolved.window === current.window,
  };
}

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
      const request = adviceViewRequest(resolved, now);
      const view = await readAdviceView(sp, userId, request, aiAdviceDeps(), facts?.date === request.date ? facts : undefined);
      return view.advice;
    });
  } catch (err) {
    // Không ghi `message`: lỗi truy vấn kèm tham số, lỗi schema kèm chữ lời khuyên.
    logger.warn(`Không dựng được lời khuyên ${resolved.window} ngày ${resolved.adviceDate} (${err instanceof Error ? err.name : "lỗi"})`);
    return null;
  }
}
