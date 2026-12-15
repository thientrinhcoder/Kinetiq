// Sinh, lưu bản lời khuyên buổi sáng của một người cho một ngày (Spec §10.8): dựng bản luật trong một transaction, gọi
// Claude (nếu có khoá) ngoài transaction để không giữ kết nối trong lúc chờ mạng, rồi upsert `recommendations` và
// `proactive_alerts` trong transaction thứ hai. Log chỉ có mã người, ngày, nguồn và lý do; không có chữ hay số sức khoẻ.
import type { AdviceSource, ProactiveAlertCode } from "@kinetiq/contracts";
import { composeMorningAdvice, type AdviceFallbackReason, type AdviceWriter } from "@kinetiq/agent";
import { withUserContext, type Database } from "@kinetiq/db";
import { saveMorningAdvice, saveProactiveAlerts } from "./advice-store.js";
import { buildDayAdvice } from "./day-advice.js";

const MEMBER = "member" as const;

const VN_OFFSET = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Ho_Chi_Minh", timeZoneName: "longOffset" });

/** Thời điểm ISO có độ lệch giờ Việt Nam, ví dụ `2026-12-12T06:17:04+07:00`. */
export function vietnamIso(at: Date): string {
  const offset = VN_OFFSET.formatToParts(at).find((p) => p.type === "timeZoneName")?.value.replace("GMT", "") || "+00:00";
  const sign = offset.startsWith("-") ? -1 : 1;
  const [hh, mm] = offset.slice(1).split(":").map(Number);
  const local = new Date(at.getTime() + sign * ((hh ?? 0) * 60 + (mm ?? 0)) * 60_000);
  return `${local.toISOString().slice(0, 19)}${offset}`;
}

export interface MorningAdviceResult {
  date: string;
  source: AdviceSource;
  fallback: AdviceFallbackReason | null;
  /** Mã cảnh báo chủ động đã upsert. */
  alerts: ProactiveAlertCode[];
}

export interface MorningAdviceOptions {
  writer: AdviceWriter | null;
  now?: Date;
  log?: (message: string) => void;
}

/**
 * Sinh và upsert bản sáng của `date`. Chạy lại cùng ngày ghi đè một dòng `recommendations` và mỗi mã một dòng
 * `proactive_alerts`. Ngày lời khuyên là ngày của tin sáng, có thể khác ngày giờ server (tin 00:10, mốc 23:55).
 */
export async function generateMorningAdvice(
  db: Database,
  userId: string,
  date: string,
  { writer, now = new Date(), log = () => {} }: MorningAdviceOptions,
): Promise<MorningAdviceResult> {
  const built = await withUserContext(db, { userId, role: MEMBER }, (tx) =>
    buildDayAdvice(tx, userId, { date, window: "morning", availableWindows: ["morning"], today: date, generatedAt: vietnamIso(now) }),
  );
  const facts = built.recommendation.facts;
  const composed = await composeMorningAdvice(built.advice, facts, writer, log);
  const alerts = await withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    await saveMorningAdvice(tx, userId, composed.advice, facts, composed.model);
    return saveProactiveAlerts(tx, userId, date, facts.alerts);
  });
  return { date, source: composed.advice.source, fallback: composed.fallback, alerts };
}
