# Báo cáo luồng `be-source` (#33, phần gói và máy chủ giả lập)

Ngày 08/12/2026 · nhánh `feat/e2-be-source` · trạng thái: xong, commit cục bộ, chưa merge.

## Đã giao

| Tệp | Việc |
|---|---|
| `packages/sources/src/health-source.ts` | `HealthSource`, `SourceCredentials`, `FetchWindow`, `RawSourcePayload`, `ConnectionCheckOutcome`, `SourceError` |
| `packages/sources/src/registry.ts` | `HealthSourceRegistry` (`register`, `get`, `has`, `list`), `UnknownSourceError`, `createDefaultRegistry(env)` |
| `packages/sources/src/garmin/endpoints.ts` | 5 endpoint cho `daily_metrics`, `sleeps`, `hr_samples`, `activities` |
| `packages/sources/src/garmin/personal-api-adapter.ts` | `GarminPersonalApiAdapter`, `createGarminPersonalApiAdapter(options)`, `createGarminPersonalApiAdapterFromEnv(env)` |
| `packages/sources/src/scripts/check-garmin.ts` | Lệnh `pnpm --filter @kinetiq/sources check:garmin` |
| `tools/garmin-fake/` | Gói `@kinetiq/garmin-fake`: máy chủ giả lập, `README.md`, `.env.example` |
| `*.test.ts` | 78 `it.todo` trong `packages/sources`, 46 trong `tools/garmin-fake` |
| [manual-tests/33-health-source.md](../manual-tests/33-health-source.md) | MT-33-01 … MT-33-10 |

`packages/sources/package.json` thêm `exports` (điều kiện `@kinetiq/source` như `@kinetiq/db`) và phụ
thuộc `@kinetiq/contracts` (chỉ import kiểu `SourceErrorCode`). Không sửa `packages/contracts`,
`packages/db`, `apps/*`.

## Chữ ký cho luồng khác

```ts
import {
  createDefaultRegistry, HealthSourceRegistry, SourceError, isSourceError,
  type HealthSource, type SourceCredentials, type RawSourcePayload, type ConnectionCheckOutcome,
} from "@kinetiq/sources";

interface SourceCredentials { apiKey: string; previouslyActive?: boolean }
interface FetchWindow { from: string; to: string }            // YYYY-MM-DD, gồm hai đầu, ≤ 30 ngày
interface RawSourcePayload { endpoint: string; windowStart: string; windowEnd: string; payload: unknown }
type ConnectionCheckOutcome =
  | { ok: true }
  | { ok: false; errorCode: SourceErrorCode; message: string; retryAfterSec?: number };

interface HealthSource {
  readonly source: string;                                     // "garmin"
  checkConnection(c: SourceCredentials): Promise<ConnectionCheckOutcome>;   // không ném SourceError
  fetchWindow(c: SourceCredentials, w: FetchWindow): Promise<RawSourcePayload[]>; // ném SourceError, RangeError
}

class SourceError extends Error { code: SourceErrorCode; messageVi: string; retryAfterSec?: number; toOutcome(): ConnectionCheckOutcome }

const registry = createDefaultRegistry(process.env);         // đọc GARMIN_PERSONAL_API_BASE_URL
registry.get("garmin");                                        // UnknownSourceError nếu chưa đăng ký
registry.register(adapter, { replace: true });                 // đổi sang adapter dự phòng
```

Hành vi cần biết:

- **Mã lỗi:** đổi token bị 401/403 → `INVALID_KEY`, hoặc `KEY_EXPIRED` khi `previouslyActive: true`
  (`be-connect` truyền `true` khi kết nối đang `active`, theo quyết định `needs_reauth` của plan);
  429 → `RATE_LIMITED`, `retryAfterSec` đọc từ `Retry-After` (số giây hoặc ngày giờ HTTP; Garmin
  thật thường không gửi nên có thể `undefined`, `#45` tự chọn thời gian lùi); 5xx, 4xx lạ, lỗi mạng,
  quá 60 giây, thân không phải JSON → `UPSTREAM_UNAVAILABLE`.
- **Lời tiếng Việt** đã kèm cách khắc phục, dùng thẳng cho `ConnectionCheckResult.message`. API dựng
  `checkedAt` và `connection` (không nằm trong gói).
- **Token** cache trong bộ nhớ của tiến trình theo SHA-256 của key, tới `exp` của JWT trừ 5 phút
  (không đọc được `exp` thì 24 giờ). `checkConnection` luôn đổi token mới. 401 ở endpoint dữ liệu: bỏ
  cache, đổi token một lần, gọi lại; vẫn 401 thì lỗi key. Nên dùng **một** instance adapter mỗi tiến
  trình (registry tạo một lần) để cache và giãn cách có tác dụng.
- **Giãn cách** ≥ 2 giây giữa hai lời gọi của cùng một key (kể cả đổi token), lời gọi song song cùng
  key xếp hàng; key khác không chờ nhau. Kéo 1 ngày = 1 + 5 lời gọi ≈ 10 giây; 7 ngày = 1 + 23 ≈ 46 giây.
- **`fetchWindow`** gọi: `daily-summaries` (một payload cho cả khoảng), `sleep-daily`, `hrv-daily`,
  `heart-rate-daily` (mỗi ngày một payload, `windowStart = windowEnd = ngày`), `activities-search`
  (mọi trang gộp thành một payload mảng cho cả khoảng). Ngày không có dữ liệu (204, rỗng) thì không có
  phần tử. `endpoint` khớp cột `raw_payloads.endpoint`; mỗi phần tử ứng đúng một khoá
  `(endpoint, window_start)`. Lỗi giữa chừng ném ngay, payload đã kéo của lần đó bị bỏ: `#39` chia khúc
  nhỏ (7 ngày) để tiếp tục được.
- **Bí mật:** lỗi không gắn `cause`, lõi adapter không ghi log, không giữ key gốc (chỉ băm).

## Máy chủ giả lập

`pnpm --filter @kinetiq/garmin-fake start`, biến `GARMIN_FAKE_DATA_DIR`, `GARMIN_FAKE_VALID_KEYS`,
`GARMIN_FAKE_PORT` (4639), `GARMIN_FAKE_MODE`. Chế độ `expire-after-token`, `rate-limit=N`,
`retry-after=S|none`, `fail-after=N`, `server-error-after=N`, đặt qua biến hoặc
`POST /__fake/mode {"mode": "...", "key": "<tuỳ chọn>"}`; `GET /__fake/requests` cho giờ từng lời gọi
và mã key (8 ký tự SHA-256). Chi tiết: `tools/garmin-fake/README.md`. Dữ liệu spike có 16/10–14/11/2026;
ngày ngoài khoảng trả rỗng (worker sẽ thấy 0 payload), muốn dữ liệu thì dùng ngày trong khoảng.

## Kiểm chứng

- Chạy thật với máy chủ giả lập (cổng 4639): key đúng (5 payload ngày 14/11, giãn cách đo được
  2004–2019 ms, một lần đổi token), key sai, key hết hạn (`KEY_EXPIRED`/`INVALID_KEY` theo
  `previouslyActive`, cả đường `checkConnection` lẫn token cache bị 401 giữa chừng), 429 có và không có
  `Retry-After`, 503, đứt kết nối, chế độ theo key không ảnh hưởng key khác, nguồn thứ hai và adapter
  dự phòng nạp bằng `--extra-adapter` không sửa code gọi, chặn base URL không phải localhost. Log máy
  chủ và đầu ra không chứa key hay token (`grep` đếm 0).
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` xanh ở gốc worktree.
- Không gọi Garmin thật. Máy chủ giả lập đã dừng, cổng 4639 trống.

## Lưu ý cho phiên điều phối

- `apps/worker` typecheck báo `Cannot find module '@kinetiq/db'` nếu chạy `pnpm typecheck` trên
  worktree mới chưa build (worker không bật `customConditions`). Có sẵn từ trước, không do luồng này;
  chạy `pnpm build` một lần thì xanh. Luồng sở hữu `apps/worker` nên thêm `customConditions`.
- `apps/api` và `apps/worker` khi dùng gói cần thêm `"@kinetiq/sources": "workspace:*"`.
- `.env.example` mới: `packages/sources/.env.example`, `tools/garmin-fake/.env.example`.
