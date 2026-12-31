import type { AdviceWindow } from "@kinetiq/contracts";

/*
 * Dấu "lần tự gọi nhận định AI đã hỏng" của phiên này, để mở lại màn Hôm nay không tự gọi lần hai. Gắn với người
 * dùng; chỉ chứa mã người dùng, ngày, khung và lý do; không có số liệu hay chữ nhận định. `sessionStorage` có thể bị chặn: khi đó coi như không có dấu.
 */

export const INSIGHT_FAILURES = ["error", "quota", "key"] as const;
export type InsightFailure = (typeof INSIGHT_FAILURES)[number];

const PREFIX = "kinetiq.aiInsight.";

/** Lần tự gọi mà dấu nói tới: của ai, ngày nào, khung nào. */
export interface InsightMarkOwner {
  userId: string;
  date: string;
  window: AdviceWindow;
}

const keyOf = ({ userId, date, window }: InsightMarkOwner) => `${PREFIX}${userId}.${date}.${window}`;

let epoch = 0;

/** Tăng mỗi lần xoá dấu. Kết quả giữ trong bộ nhớ từ lượt trước không còn giá trị. */
export const insightEpoch = (): number => epoch;

export function readInsightMark(owner: InsightMarkOwner): InsightFailure | null {
  try {
    const value = sessionStorage.getItem(keyOf(owner));
    return INSIGHT_FAILURES.find((failure) => failure === value) ?? null;
  } catch {
    return null;
  }
}

export function writeInsightMark(owner: InsightMarkOwner, failure: InsightFailure | null): void {
  try {
    if (failure === null) sessionStorage.removeItem(keyOf(owner));
    else sessionStorage.setItem(keyOf(owner), failure);
  } catch {
    // Không ghi được thì lần mở sau gọi lại một lần.
  }
}

/** Quên mọi dấu và kết quả khi đăng nhập, đăng xuất, đổi khoá, mô hình hay sự đồng ý: lý do hỏng cũ có thể đã hết. */
export function clearInsightMarks(): void {
  epoch += 1;
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
  } catch {
    // Bỏ qua.
  }
}
