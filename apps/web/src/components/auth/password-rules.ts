/*
 * Quy tắc 4 trong docs/auth-account-rules.md: ít nhất 10 ký tự, có ít nhất một chữ cái và một chữ
 * số. Máy chủ vẫn là nơi quyết định (`WEAK_PASSWORD`); hàm này chỉ để báo sớm trên giao diện.
 */

export const PASSWORD_MIN_LENGTH = 10;

export type PasswordCheck = {
  /** Đủ 10 ký tự trở lên. */
  length: boolean;
  /** Có ít nhất một chữ cái, kể cả chữ có dấu như "ệ". */
  letter: boolean;
  /** Có ít nhất một chữ số 0–9. */
  digit: boolean;
  /** Đạt cả ba điều kiện. */
  ok: boolean;
};

export function checkPassword(password: string): PasswordCheck {
  // Đếm theo điểm mã Unicode để "ệ" là một ký tự dù gõ dựng sẵn hay tổ hợp.
  const length = Array.from(password.normalize("NFC")).length >= PASSWORD_MIN_LENGTH;
  const letter = /\p{L}/u.test(password);
  const digit = /[0-9]/.test(password);
  return { length, letter, digit, ok: length && letter && digit };
}
