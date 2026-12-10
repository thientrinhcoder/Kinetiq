# Báo cáo luồng be-crypto (#32)

Ngày: 08/12/2026. Nhánh `feat/e2-be-crypto`. Story #32 "[BE] Mã hoá key bằng AES-256-GCM, khoá từ
KINETIQ_ENCRYPTION_KEY". AC: cột không chứa bản rõ; log không in key.

## Kết quả

| Hạng mục | Tệp |
|---|---|
| Mã hoá, đọc khoá | `packages/db/src/secret-cipher.ts` |
| Lưu, đọc key nguồn | `packages/db/src/source-keys.ts` |
| Xuất từ gói | `packages/db/src/index.ts` |
| Lệnh kiểm tra | `packages/db/src/scripts/check-secret-storage.ts`, script `secrets:check` trong `packages/db/package.json` |
| Test case `it.todo` | `secret-cipher.test.ts`, `source-keys.test.ts`, `scripts/check-secret-storage.test.ts` |
| Biến môi trường mẫu | `apps/api/.env.example` (thêm), `apps/worker/.env.example` (mới) |
| Tài liệu | `docs/database-schema.md`, mục "Mã hoá key API của nguồn" |
| Manual test | `manual-tests/32-key-encryption.md` (MT-32-01 … MT-32-05) |

Không thêm migration (cột `encrypted_key`, `key_iv`, `status`, `last_checked_at` đã có trong 0002).
Không sửa `packages/contracts`, `packages/sources`, `apps/worker/src`.

## Chữ ký hàm cho các luồng khác

Tất cả xuất từ `@kinetiq/db`.

```ts
const ENCRYPTION_KEY_ENV = "KINETIQ_ENCRYPTION_KEY";

interface EncryptedSecret { ciphertext: Buffer /* bản mã ‖ tag 16 byte */; iv: Buffer /* 12 byte */ }

/** Đọc base64 của đúng 32 byte; thiếu/sai base64/sai độ dài thì ném lỗi tiếng Việt, không nêu giá trị. */
function loadEncryptionKey(env?: NodeJS.ProcessEnv): Buffer;

/** AAD chuẩn của key nguồn: `${userId}:${source}`. */
function sourceKeyAad(userId: string, source: string): string;

function encryptSecret(plain: string, aad: string, key: Buffer): EncryptedSecret;
/** Sai khoá, sai AAD hay dữ liệu bị sửa: ném "Không giải mã được bí mật: …". */
function decryptSecret(secret: EncryptedSecret, aad: string, key: Buffer): string;

interface SourceKeyRef { userId: string; source: DataSource }
interface SaveSourceKeyInput extends SourceKeyRef { apiKey: string }
interface StoredSourceKey { apiKey: string; status: ConnectionStatus }

/** Upsert theo (user_id, source): IV mới, status 'unverified', last_checked_at null. Key được trim; rỗng thì ném. */
function saveSourceKey(tx: UserTransaction, input: SaveSourceKeyInput, encryptionKey: Buffer): Promise<void>;
/** null khi chưa có dòng (hoặc dòng không thuộc ngữ cảnh RLS hiện tại). */
function readSourceKey(tx: UserTransaction, ref: SourceKeyRef, encryptionKey: Buffer): Promise<StoredSourceKey | null>;
```

Cách dùng (API module `sources`, worker `sync-user`):

```ts
const encryptionKey = loadEncryptionKey(); // một lần lúc khởi động; lỗi thì dừng tiến trình
await withUserContext(db, { userId, role }, (tx) =>
  saveSourceKey(tx, { userId, source: "garmin", apiKey }, encryptionKey));
const stored = await withUserContext(db, { userId, role }, (tx) =>
  readSourceKey(tx, { userId, source: "garmin" }, encryptionKey));
```

Khác với bản phác thảo trong phase-01: các hàm nhận khoá ứng dụng làm tham số cuối (`key` /
`encryptionKey`) thay vì tự đọc `process.env` mỗi lần. Lý do: đọc và kiểm khoá một lần lúc khởi động
(lỗi cấu hình lộ ra sớm), hàm thuần dễ kiểm, không phụ thuộc biến toàn cục. Đổi `status` sang
`active`/`invalid` và đặt `last_checked_at` sau khi gọi thử Garmin là việc của luồng #33/#34 (cập
nhật thẳng bảng trong cùng `withUserContext`).

## Lệnh `secrets:check`

`pnpm --filter @kinetiq/db secrets:check` build gói rồi chạy bằng role `kinetiq_app`
(`KINETIQ_DATABASE_URL`), nạp `.env` gốc rồi `apps/api/.env`. 13 bước: lưu key giả, độ dài cột, tìm
bản rõ UTF-8/base64/hex trong `encrypted_key`/`key_iv`, quét 62 cột text/varchar/json/jsonb của 15 bảng
schema `public`, đối chứng độ nhạy của phép tìm, đọc lại, AAD đổi nguồn/đổi người và khoá khác làm giải
mã hỏng, RLS chặn B thấy dòng A, bản mã chép sang B hỏng, lưu lại giữ một dòng và đổi IV, dọn dữ liệu
tạm. Tuỳ chọn `-- --keep` giữ dữ liệu tạm và biến `KINETIQ_SECRETS_CHECK_FAKE_KEY` đặt key giả để QA
đọc cột bằng SQL (MT-32-02).

Kết quả chạy trên `kinetiq_e2_crypto` (5433): `secrets:check ĐẠT 13/13 bước`, mã thoát 0. Grep output
với khoá ứng dụng và key giả: 0 lần. Khoá 16 byte, khoá không phải base64, khoá trống: lỗi tiếng Việt,
mã thoát 1, không in giá trị, không tạo người dùng tạm. SQL `--keep`: `pos_plain = 0`, `len_key = 64`,
`len_iv = 12` ở cả hai dòng, sau đó đã xoá.

## Kiểm chất lượng (gốc worktree)

Theo thứ tự CI: `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` đều mã thoát 0
(`packages/db`: 187 todo, gồm các ca mới). Lưu ý: `pnpm typecheck` của `apps/web` chỉ xanh sau khi đã
`pnpm build` (cần `dist` của `@kinetiq/contracts`), giống CI; không do thay đổi này.

## Còn mở

- API và worker chưa có luồng nào dùng key (route kết nối Garmin ở phase 2), nên AC "log không in key"
  ở API/worker hiện chỉ kiểm hồi quy; MT-32-04 cần chạy lại khi phase 2 có log thật.
- Chưa có cấu hình kiểm biến môi trường của API (`KINETIQ_ENCRYPTION_KEY` chưa bắt buộc lúc khởi động
  API); luồng phase 2 nên gọi `loadEncryptionKey()` khi dựng module `sources` để thiếu khoá thì dừng sớm.
