import { loadEncryptionKey } from "@kinetiq/db";

/**
 * Khoá mã hoá key nguồn cho API và lệnh dev. Gọi khi dựng module `sources`: thiếu hay sai thì API
 * dừng ngay lúc khởi động. Lời lỗi chỉ nêu tên biến và số byte, không bao giờ nêu giá trị.
 */
export function loadEncryptionKeyForApi(env: NodeJS.ProcessEnv = process.env): Buffer {
  try {
    return loadEncryptionKey(env);
  } catch (error: unknown) {
    throw new Error(
      `API không khởi động được: ${error instanceof Error ? error.message : String(error)}. Đặt biến này trong apps/api/.env, cùng giá trị với worker.`,
      { cause: error },
    );
  }
}
