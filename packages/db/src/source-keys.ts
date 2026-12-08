// Lưu và đọc key API của nguồn trong `source_connections`, luôn ở dạng mã hoá AES-256-GCM.
// Gọi bên trong `withUserContext` của chính người sở hữu key: RLS chặn ghi hay đọc dòng của người khác.
import { and, eq, sql } from "drizzle-orm";
import { connectionStatuses, sourceConnections, type ConnectionStatus, type DataSource } from "./schema/health.js";
import { decryptSecret, encryptSecret, sourceKeyAad } from "./secret-cipher.js";
import type { UserTransaction } from "./with-user-context.js";

export interface SourceKeyRef {
  userId: string;
  source: DataSource;
}

export interface SaveSourceKeyInput extends SourceKeyRef {
  /** Key API bản rõ; chỉ tồn tại trong bộ nhớ, không bao giờ ghi log. */
  apiKey: string;
}

export interface StoredSourceKey {
  apiKey: string;
  status: ConnectionStatus;
}

/**
 * Mã hoá `apiKey` (đã cắt khoảng trắng hai đầu) rồi upsert theo `(user_id, source)`: dòng mới hoặc
 * dòng cũ đều về `status = 'unverified'`, `last_checked_at = null`, `last_error_code = null`, IV
 * mới. `encryptionKey` là khoá ứng dụng từ `loadEncryptionKey()`.
 */
export async function saveSourceKey(
  tx: UserTransaction,
  input: SaveSourceKeyInput,
  encryptionKey: Buffer,
): Promise<void> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) throw new Error("Key API đang trống");
  const { ciphertext, iv } = encryptSecret(apiKey, sourceKeyAad(input.userId, input.source), encryptionKey);
  const unverified: ConnectionStatus = "unverified";
  await tx
    .insert(sourceConnections)
    .values({
      userId: input.userId,
      source: input.source,
      status: unverified,
      encryptedKey: ciphertext,
      keyIv: iv,
      lastCheckedAt: null,
      lastErrorCode: null,
    })
    .onConflictDoUpdate({
      target: [sourceConnections.userId, sourceConnections.source],
      set: {
        status: unverified,
        encryptedKey: ciphertext,
        keyIv: iv,
        lastCheckedAt: null,
        lastErrorCode: null,
        updatedAt: sql`now()`,
      },
    });
}

/**
 * Đọc và giải mã key của `(userId, source)`. Chưa có dòng (hoặc dòng không thuộc ngữ cảnh hiện tại)
 * thì trả `null`; bản mã không khớp khoá hay AAD thì ném lỗi của `decryptSecret`.
 */
export async function readSourceKey(
  tx: UserTransaction,
  ref: SourceKeyRef,
  encryptionKey: Buffer,
): Promise<StoredSourceKey | null> {
  const [row] = await tx
    .select({
      encryptedKey: sourceConnections.encryptedKey,
      keyIv: sourceConnections.keyIv,
      status: sourceConnections.status,
    })
    .from(sourceConnections)
    .where(and(eq(sourceConnections.userId, ref.userId), eq(sourceConnections.source, ref.source)))
    .limit(1);
  if (!row) return null;
  if (!connectionStatuses.includes(row.status as ConnectionStatus)) {
    throw new Error(`source_connections có status không hợp lệ "${row.status}"`);
  }
  const apiKey = decryptSecret(
    { ciphertext: row.encryptedKey, iv: row.keyIv },
    sourceKeyAad(ref.userId, ref.source),
    encryptionKey,
  );
  return { apiKey, status: row.status as ConnectionStatus };
}
