// Sinh, lưu bản lời khuyên buổi sáng của một người cho một ngày (Spec §10.8): dựng bản luật trong một transaction, gọi
// Claude (nếu có khoá) ngoài transaction để không giữ kết nối trong lúc chờ mạng, rồi upsert `recommendations` và
// `proactive_alerts` trong transaction thứ hai. Bất biến khi ghi: bản sáng `ready` giữ cố định cả ngày, bản lùi được
// thay khi dữ liệu về; hồ sơ an toàn đổi trong lúc chờ Claude thì không ghi bản dựng theo hồ sơ cũ. Log chỉ có mã
// người, ngày, nguồn và lý do; không có chữ hay số sức khoẻ.
import type { AdviceSource, ProactiveAlertCode } from "@kinetiq/contracts";
import { composeMorningAdvice, type AdviceFallbackReason, type AdviceWriter } from "@kinetiq/agent";
import { withUserContext, type Database } from "@kinetiq/db";
import { readMorningAdviceStatus, saveMorningAdvice, saveProactiveAlerts, type SaveMorningMode } from "./advice-store.js";
import { buildDayAdvice, readSafetyProfileVersioned } from "./day-advice.js";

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

/** Lý do không ghi bản sáng: đã có bản đủ dữ liệu (sinh lại không cần), hay hồ sơ an toàn vừa đổi. */
export type MorningAdviceSkip = "already_ready" | "profile_changed";

export interface MorningAdviceResult {
  date: string;
  source: AdviceSource;
  fallback: AdviceFallbackReason | null;
  /** Mã cảnh báo chủ động đã upsert. */
  alerts: ProactiveAlertCode[];
  /** Trạng thái dữ liệu của bản vừa dựng. */
  dataStatus: "ready" | "insufficient_data";
  /** `null` khi đã ghi bản sáng. */
  skipped: MorningAdviceSkip | null;
}

export interface MorningAdviceOptions {
  writer: AdviceWriter | null;
  now?: Date;
  log?: (message: string) => void;
  /** `upgrade`: lượt sinh lại khi dữ liệu về muộn, chỉ thay bản thiếu dữ liệu. Mặc định `replace`. */
  mode?: SaveMorningMode;
}

/**
 * Sinh và upsert bản sáng của `date`. Chạy lại cùng ngày ghi đè một dòng `recommendations` (theo `mode`) và mỗi mã một
 * dòng `proactive_alerts`. Ngày lời khuyên là ngày của tin sáng, có thể khác ngày giờ server (tin 00:10, mốc 23:55).
 * Cảnh báo chủ động luôn được ghi (chỉ phụ thuộc số đo), kể cả khi bản sáng bị bỏ ghi.
 */
export async function generateMorningAdvice(
  db: Database,
  userId: string,
  date: string,
  { writer, now = new Date(), log = () => {}, mode = "replace" }: MorningAdviceOptions,
): Promise<MorningAdviceResult> {
  const built = await withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    if (mode === "upgrade" && (await readMorningAdviceStatus(tx, userId, date)) === "ready") return null;
    return buildDayAdvice(tx, userId, { date, window: "morning", availableWindows: ["morning"], today: date, generatedAt: vietnamIso(now) });
  });
  if (built === null) return { date, source: "rules", fallback: null, alerts: [], dataStatus: "ready", skipped: "already_ready" };

  const facts = built.recommendation.facts;
  const dataStatus = built.recommendation.status;
  const composed = await composeMorningAdvice(built.advice, writer, log);
  return withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    const alerts = await saveProactiveAlerts(tx, userId, date, facts.alerts);
    const base = { date, source: composed.advice.source, fallback: composed.fallback, alerts, dataStatus };
    // Hồ sơ an toàn đổi sau lúc dựng (người dùng lưu hồ sơ trong lúc chờ Claude): bỏ ghi, lần đọc sau dựng theo hồ sơ mới.
    const { version } = await readSafetyProfileVersioned(tx, userId);
    if (version !== built.profileVersion) return { ...base, skipped: "profile_changed" as const };
    const saved = await saveMorningAdvice(tx, userId, composed.advice, facts, composed.model, dataStatus, mode);
    return { ...base, skipped: saved ? null : ("already_ready" as const) };
  });
}
