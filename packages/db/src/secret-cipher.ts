// Mã hoá bí mật (key API của nguồn) bằng AES-256-GCM trước khi ghi vào Postgres.
// Khoá ứng dụng: 32 byte, base64 trong biến KINETIQ_ENCRYPTION_KEY. Mỗi lần mã hoá một IV 12 byte
// ngẫu nhiên; `ciphertext` = bản mã ‖ auth tag 16 byte (khớp cột `encrypted_key`). AAD gắn bản mã vào
// đúng dòng (`user_id:source`) nên chép bản mã sang dòng khác thì giải mã hỏng.
// Không lời lỗi nào ở đây chứa khoá, bản rõ hay bản mã.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export const ENCRYPTION_KEY_ENV = "KINETIQ_ENCRYPTION_KEY";

const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const KEY_HINT = "tạo bằng `openssl rand -base64 32`";

/** Bí mật đã mã hoá: `ciphertext` gồm bản mã nối auth tag 16 byte; `iv` 12 byte. */
export interface EncryptedSecret {
  ciphertext: Buffer;
  iv: Buffer;
}

/**
 * Đọc khoá ứng dụng từ `KINETIQ_ENCRYPTION_KEY` (base64 của đúng 32 byte). Thiếu, sai định dạng hay
 * sai độ dài thì ném lỗi tiếng Việt; lời lỗi chỉ nêu số byte, không bao giờ nêu giá trị.
 */
export function loadEncryptionKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  const raw = env[ENCRYPTION_KEY_ENV]?.trim();
  if (!raw) throw new Error(`Thiếu ${ENCRYPTION_KEY_ENV} (${KEY_HINT})`);
  if (raw.length % 4 !== 0 || !BASE64.test(raw)) {
    throw new Error(`${ENCRYPTION_KEY_ENV} không phải chuỗi base64 hợp lệ (${KEY_HINT})`);
  }
  const key = Buffer.from(raw, "base64");
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `${ENCRYPTION_KEY_ENV} phải là ${KEY_BYTES} byte sau khi giải base64, đang có ${key.length} byte (${KEY_HINT})`,
    );
  }
  return key;
}

/** AAD của key nguồn: `user_id:source`, gắn bản mã vào đúng người và đúng nguồn. */
export function sourceKeyAad(userId: string, source: string): string {
  if (!userId.trim()) throw new Error("Thiếu userId để tạo AAD cho key nguồn");
  if (!source.trim()) throw new Error("Thiếu source để tạo AAD cho key nguồn");
  return `${userId}:${source}`;
}

function assertKey(key: Buffer): void {
  if (key.length !== KEY_BYTES) {
    throw new Error(`Khoá mã hoá phải dài ${KEY_BYTES} byte, đang có ${key.length} byte`);
  }
}

function assertAad(aad: string): void {
  if (!aad) throw new Error("Thiếu AAD khi mã hoá hoặc giải mã bí mật");
}

/** Mã hoá `plain` bằng AES-256-GCM với IV ngẫu nhiên mới và AAD cho trước. */
export function encryptSecret(plain: string, aad: string, key: Buffer): EncryptedSecret {
  assertKey(key);
  assertAad(aad);
  if (!plain) throw new Error("Bí mật cần mã hoá đang trống");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return { ciphertext: Buffer.concat([body, cipher.getAuthTag()]), iv };
}

/**
 * Giải mã bí mật do `encryptSecret` tạo. Sai khoá, sai AAD (dòng của người khác, nguồn khác) hoặc
 * dữ liệu bị sửa thì ném lỗi tiếng Việt chung, không lộ chi tiết.
 */
export function decryptSecret(secret: EncryptedSecret, aad: string, key: Buffer): string {
  assertKey(key);
  assertAad(aad);
  const { ciphertext, iv } = secret;
  if (iv.length !== IV_BYTES) throw new Error(`IV phải dài ${IV_BYTES} byte, đang có ${iv.length} byte`);
  if (ciphertext.length <= TAG_BYTES) throw new Error("Bản mã quá ngắn, thiếu auth tag");
  const body = ciphertext.subarray(0, ciphertext.length - TAG_BYTES);
  const tag = ciphertext.subarray(ciphertext.length - TAG_BYTES);
  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    throw new Error("Không giải mã được bí mật: sai khoá, sai AAD hoặc dữ liệu đã bị sửa");
  }
}
