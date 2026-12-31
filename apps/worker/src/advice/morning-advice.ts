// Sinh, lưu bản lời khuyên buổi sáng của một người cho một ngày (Spec §10.8): dựng bản luật trong một transaction, gọi
// hãng AI (khi người đó cho phép và có khoá) ngoài transaction để không giữ kết nối trong lúc chờ mạng, rồi upsert
// `recommendations` và `proactive_alerts` trong transaction thứ hai. Bất biến khi ghi: bản sáng `ready` giữ cố định cả ngày, bản lùi được
// thay khi dữ liệu về; hồ sơ an toàn đổi trong lúc chờ hãng AI thì không ghi bản dựng theo hồ sơ cũ. Log chỉ có mã
// người, ngày, nguồn và lý do; không có chữ hay số sức khoẻ.
import type { AdviceSource, ProactiveAlertCode } from "@kinetiq/contracts";
import type { InsightFailure } from "@kinetiq/agent";
import { withUserContext, type Database } from "@kinetiq/db";
import { factsToStore, failedInputHash, prepareInsight, runInsight, settleInsight, type AdviceBase, type AiAdviceDeps, type InsightRevoked, type InsightSkip } from "./ai-advice.js";
import { readMorningAdviceStatus, saveAdvice, saveProactiveAlerts, type SaveMorningMode } from "./advice-store.js";
import { buildDayAdvice, readSafetyProfileVersioned } from "./day-advice.js";
import { localDateOf } from "../schedule/slots.js";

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

/** Vì sao bản sáng dùng chữ luật: không được gọi, quyền hay khoá đổi lúc chờ, chữ bị loại, hãng lỗi, hay phần AI của máy chủ hỏng. */
export type MorningAdviceFallback = InsightSkip | InsightRevoked | InsightFailure | "ai_error";

export interface MorningAdviceResult {
  date: string;
  source: AdviceSource;
  fallback: MorningAdviceFallback | null;
  /** Mã cảnh báo chủ động đã upsert. */
  alerts: ProactiveAlertCode[];
  /** Trạng thái dữ liệu của bản vừa dựng. */
  dataStatus: "ready" | "insufficient_data";
  /** `null` khi đã ghi bản sáng. */
  skipped: MorningAdviceSkip | null;
}

export interface MorningAdviceOptions {
  ai: AiAdviceDeps;
  now?: Date;
  log?: (message: string) => void;
  /** `upgrade`: lượt sinh lại khi dữ liệu về muộn, chỉ thay bản thiếu dữ liệu. Mặc định `replace`. */
  mode?: SaveMorningMode;
}

/**
 * Sinh và upsert bản sáng của `date`. Chạy lại cùng ngày ghi đè một dòng `recommendations` (theo `mode`) và mỗi mã một
 * dòng `proactive_alerts`. Ngày lời khuyên là ngày của mốc buổi sáng.
 * Cảnh báo chủ động luôn được ghi (chỉ phụ thuộc số đo), kể cả khi bản sáng bị bỏ ghi.
 */
export async function generateMorningAdvice(
  db: Database,
  userId: string,
  date: string,
  { ai, now = new Date(), log = () => {}, mode = "replace" }: MorningAdviceOptions,
): Promise<MorningAdviceResult> {
  const deps: AiAdviceDeps = { ...ai, log };
  const first = await withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    if (mode === "upgrade" && (await readMorningAdviceStatus(tx, userId, date)) === "ready") return null;
    const built = await buildDayAdvice(tx, userId, {
      date,
      window: "morning",
      availableWindows: ["morning"],
      today: date,
      generatedAt: vietnamIso(now),
    });
    const base: AdviceBase = {
      rules: built.advice,
      facts: built.facts,
      recommendationFacts: factsToStore(built) as unknown as Record<string, unknown>,
      dataStatus: built.recommendation.status,
      profileVersion: built.profileVersion,
      stored: null,
    };
    try {
      return { built, pending: await tx.transaction((sp) => prepareInsight(sp, userId, localDateOf(now), base, deps)) };
    } catch (err) {
      // Phần AI hỏng (khoá không giải mã được, cấu hình sai) không được làm mất bản sáng. Không ghi `message`.
      log(`không chuẩn bị được nhận định AI (${err instanceof Error ? err.name : "lỗi"})`);
      return { built, pending: "ai_error" as const };
    }
  });
  if (first === null) return { date, source: "rules", fallback: null, alerts: [], dataStatus: "ready", skipped: "already_ready" };

  const { built, pending } = first;
  const rules = built.advice;
  const { facts, status: dataStatus } = built.recommendation;
  const result = typeof pending === "string" ? null : await runInsight(db, userId, pending, deps);
  return withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    const alerts = await saveProactiveAlerts(tx, userId, date, facts.alerts);
    let fallback: MorningAdviceFallback | null = typeof pending === "string" ? pending : null;
    let row = { advice: rules, model: null as string | null, inputHash: null as string | null };
    if (typeof pending !== "string" && result !== null) {
      const revoked = await settleInsight(tx, userId, pending, result, deps);
      if (revoked !== null) fallback = revoked;
      else if (result.ok) row = { advice: result.advice, model: pending.credentials.model, inputHash: pending.inputHash };
      else {
        fallback = result.reason;
        row.inputHash = failedInputHash(result.reason, pending.inputHash);
      }
    }
    const base = { date, source: row.advice.source, fallback, alerts, dataStatus };
    // Hồ sơ an toàn đổi sau lúc dựng (người dùng lưu hồ sơ trong lúc chờ hãng AI): bỏ ghi, lần đọc sau dựng theo hồ sơ mới.
    const { version } = await readSafetyProfileVersioned(tx, userId);
    if (version !== built.profileVersion) return { ...base, skipped: "profile_changed" as const };
    const saved = await saveAdvice(tx, userId, { ...row, rules, facts: factsToStore(built), dataStatus }, mode);
    return { ...base, skipped: saved ? null : ("already_ready" as const) };
  });
}
