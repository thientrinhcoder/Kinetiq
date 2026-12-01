// Hàm thuần cho trang thử /thu-pwa (spike PWA trên iOS).

import { EMPTY_VALUE } from "@/lib/format";

export const SPIKE_PERSISTENT_COOKIE = "kinetiq_thu_ben";
export const SPIKE_SESSION_COOKIE = "kinetiq_thu_phien";
export const SPIKE_STORAGE_KEY = "kinetiq.thu.phien";

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function readCookie(cookieString: string, name: string): string | null {
  for (const part of cookieString.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1 || part.slice(0, separator).trim() !== name) continue;
    const raw = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

export interface SpikeCookieOptions {
  readonly name: string;
  readonly value: string;
  /** `true`: cookie bền 30 ngày; `false`: cookie phiên, mất khi trình duyệt coi phiên đã kết thúc. */
  readonly persistent: boolean;
  readonly secure: boolean;
}

/** Chuỗi gán cho `document.cookie`. JavaScript không đặt được HttpOnly. */
export function buildSpikeCookie({ name, value, persistent, secure }: SpikeCookieOptions): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "SameSite=Lax"];
  if (persistent) parts.push(`Max-Age=${THIRTY_DAYS_SECONDS}`);
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function buildExpiredCookie(name: string): string {
  return `${name}=; Path=/; Max-Age=0`;
}

export function parseTimestamp(value: string | null, now: number): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const timestamp = Number(value);
  if (!Number.isSafeInteger(timestamp) || timestamp > now + ONE_DAY_MS) return null;
  return timestamp;
}

/** Tuổi dạng "2 giờ 10 phút"; dưới một phút là "vừa xong". */
export function formatAge(milliseconds: number): string {
  if (Number.isNaN(milliseconds)) return EMPTY_VALUE;
  const totalMinutes = Math.floor(Math.max(0, milliseconds) / 60_000);
  if (totalMinutes === 0) return "vừa xong";
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days} ngày ${hours} giờ` : `${days} ngày`;
  if (hours > 0) return minutes > 0 ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
  return `${minutes} phút`;
}
