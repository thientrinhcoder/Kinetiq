import { checkPassword } from "@/components/auth/password-rules";

/*
 * Sinh mật khẩu tạm dễ đọc qua điện thoại: ba nhóm bốn ký tự nối bằng gạch ngang, ví dụ
 * `kq7m-tr4x-p9bz` (14 ký tự). Bỏ các ký tự dễ nhầm (0/o, 1/l/i). Luôn đạt quy tắc 4: ≥ 10 ký tự,
 * có chữ và số. Dùng `crypto.getRandomValues`, lấy mẫu loại bỏ để không lệch phân bố.
 */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const GROUPS = 3;
const GROUP_LENGTH = 4;

type RandomSource = Pick<Crypto, "getRandomValues">;

function randomIndex(source: RandomSource, size: number): number {
  const limit = Math.floor(256 / size) * size;
  const byte = new Uint8Array(1);
  for (;;) {
    source.getRandomValues(byte);
    if (byte[0]! < limit) return byte[0]! % size;
  }
}

export function generateTemporaryPassword(source: RandomSource = globalThis.crypto): string {
  for (;;) {
    const groups = Array.from({ length: GROUPS }, () =>
      Array.from({ length: GROUP_LENGTH }, () => ALPHABET[randomIndex(source, ALPHABET.length)]).join(""),
    );
    const password = groups.join("-");
    if (checkPassword(password).ok) return password;
  }
}
