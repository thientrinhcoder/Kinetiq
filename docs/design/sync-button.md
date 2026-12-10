# Nút "Đồng bộ ngay"

Vị trí, bốn trạng thái, chuyển trạng thái, lời cho trình đọc màn hình và bản giảm chuyển động của
nút đồng bộ thủ công trên màn Hôm nay. Quy tắc giãn cách và hình dạng dữ liệu nằm ở
`packages/contracts/src/sync.ts` (`SyncRun`, `SyncStatus`, `SyncCooldownError`,
`SYNC_COOLDOWN_SEC = 300`); tệp này chỉ nói giao diện thể hiện chúng thế nào.

| Nội dung | Nguồn |
|---|---|
| Thành phần trình bày | `apps/web/src/components/sync/sync-button.tsx` (`SyncButton`, `SyncButtonState`) |
| Định dạng thời gian chờ `mm:ss`, lời đọc | `apps/web/src/components/sync/countdown.ts` (`formatCountdown`, `describeCountdown`, `remainingSeconds`) |
| Lời hiển thị, dòng "Cập nhật lúc", câu vùng sống | `apps/web/src/components/sync/sync-messages.ts` (`SYNC_MESSAGES`, `describeLastSync`, `syncAnnouncement`) |
| Đồng hồ đếm lùi | `apps/web/src/components/sync/use-countdown.ts` (`useCountdown`) |
| Trang thử mọi trạng thái | `/thu-dong-bo` (chạy `pnpm --filter @kinetiq/web dev`) |

`SyncButton` chỉ trình bày: nhận `state` và callback, không gọi API, không tự hỏi trạng thái. Nơi dùng
(màn `/`, story #50) gọi `POST /api/sync`, hỏi `GET /api/sync/status` và ánh xạ kết quả sang `state`.

## 1. Vị trí trên màn Hôm nay

Hàng ngay dưới `h1` "Hôm nay", trên ba thẻ điểm, cách hai bên `gap-3` như các khối khác của màn:

```text
┌ px-gutter 16 ─────────────────────────────── 370 pt ─┐
│ Hôm nay                                    (h1)      │
│ Cập nhật lúc 14:02            [⟳ Đồng bộ ngay]       │  ← SyncButton
│ ┌ Hồi phục ┐ ┌ Giấc ngủ ┐ ┌ Gắng sức ┐               │
```

- Dòng "Cập nhật lúc …" bên trái (`text-caption text-text-muted`), nút bên phải. Dòng này **thay**
  chữ "Cập nhật lúc" đang nằm cạnh `h1` trong `apps/web/src/app/page.tsx`; màn chỉ có một mốc thời gian.
- Khi lỗi, khối lỗi chiếm cả bề rộng ngay dưới hàng đó, đẩy thẻ điểm xuống; không che dữ liệu đang có.
- Nút `secondary` cỡ `sm` (cao 44px), rộng tối thiểu 176px (`min-w-44`) để chữ "Thử lại sau 04:12"
  vừa và nút không co giãn khi đổi trạng thái. Dòng trạng thái co lại và xuống dòng (`min-w-0`).

**Vì sao không đặt ở đầu trang (`IconButton`) như bản trước của `app-frame.md` và mục 4.11 của
`design-guidelines.md`:** đầu trang nằm trong `layout.tsx` dùng chung mọi tab, và một nút chỉ
có biểu tượng không chứa được "Thử lại sau 04:12" hay lời lỗi. **Vì sao `secondary` chứ không
`primary`:** dữ liệu tự đồng bộ 6 lần một ngày và trước tin sáng; con số mới là nhân vật chính của
màn, nút thủ công là đường phụ. Hai tài liệu trên nên cập nhật theo quyết định này khi #50 gộp.

## 2. Bốn trạng thái

```tsx
<SyncButton
  state={state}                  // SyncButtonState, giữ tham chiếu ổn định (useState)
  onSync={() => …}               // bấm "Đồng bộ ngay" hoặc "Thử lại"
  onCooldownEnd={() => …}        // tuỳ chọn, gọi một lần khi thời gian chờ về 0
/>
```

Mọi trạng thái mang `lastSucceededAt` (ISO, `SyncStatus.lastSucceededAt`) để dòng mốc thời gian luôn
nói dữ liệu đang hiện là của lúc nào.

| `state.kind` | Khi nào | Dòng trái | Nút | Thêm |
|---|---|---|---|---|
| `idle` | Mặc định; lần chạy mới nhất `succeeded`; chưa chạy lần nào | "Cập nhật lúc 14:02" (hoặc "Chưa đồng bộ lần nào") | "Đồng bộ ngay", biểu tượng `RefreshCw` | — |
| `running`, `retryNotice?` | Vừa bấm, hoặc `latestRun.status` là `queued`/`running` (kể cả lần do lịch) | Giữ "Cập nhật lúc 14:02" của dữ liệu đang hiện; có `SyncRun.retryNotice` (Garmin trả 429, worker đã hẹn thử lại) thì thêm dòng phụ `text-subtle`, ví dụ "Garmin đang giới hạn số lần gọi. Kinetiq sẽ tự thử lại sau 20 giây (lần 1/3)." | "Đang đồng bộ…" có vòng xoay, `aria-busy`, chặn bấm lặp, giữ focus | — |
| `cooldown`, `retryAfterSec` | Bấm trong 5 phút kể từ lần bấm trước (429 `SyncCooldownError`) | "Cập nhật lúc 14:02" và dòng phụ "Đồng bộ thủ công cách nhau 5 phút." (`text-subtle`) | "Thử lại sau 04:12", biểu tượng `Clock`, trông như vô hiệu, đếm lùi mỗi giây | Về 00:00 thì tự trở lại `idle` |
| `failed`, `message`, `retryAfterSec?` | `latestRun.status` là `failed`, hoặc gọi API lỗi (mạng, 5xx) | Giữ "Cập nhật lúc 14:02" | "Thử lại" (`RefreshCw`); còn thời gian chờ thì "Thử lại sau 03:45" tới khi hết | Khối lỗi đỏ "Chưa đồng bộ được" + lời |

Dòng mốc thời gian (`describeLastSync`, giờ `Asia/Ho_Chi_Minh`):

| `lastSucceededAt` | Hiện |
|---|---|
| Cùng ngày với hôm nay | `Cập nhật lúc 14:02` |
| Ngày khác | `Cập nhật lúc 22:45, 07/12/2026` |
| `null` hoặc không hợp lệ | `Chưa đồng bộ lần nào` |

Thời gian chờ: `formatCountdown(252)` = `04:12`, `300` = `05:00`, số lẻ làm tròn lên nên không bao giờ
hiện `00:00` khi vẫn phải chờ. Chữ số dùng `font-numeric tabular-nums` nên nút không rung khi đếm.

Khối lỗi dùng `AuthNotice tone="danger"`: nền `recovery-low-soft`, viền `danger`, biểu tượng vòng tròn
chấm than, chữ `text` (6,01:1), `role="alert"`. Tiêu đề "Chưa đồng bộ được", câu dưới là
`SyncRun.errorMessage` (ví dụ "Garmin tạm thời từ chối yêu cầu, hệ thống sẽ thử lại sau."). Không có
lời từ máy chủ thì dùng "Máy chủ Kinetiq chưa phản hồi. Dữ liệu đang hiện vẫn an toàn, hãy thử lại sau
ít phút." Cách thử lại: nút "Thử lại" ngay trên khối lỗi; nếu máy chủ còn bắt chờ thì nút đếm lùi.

Nút trong thời gian chờ dùng `aria-disabled` chứ không `disabled`: người dùng bàn phím vừa bấm vẫn giữ
được focus trên nút, bấm không gọi `onSync`. Màu giống trạng thái vô hiệu của `Button`
(`text-subtle` trên `surface-raised`, 5,73:1, viền `border`), không dùng độ đục.

## 3. Chuyển trạng thái

```text
idle ──bấm──▶ running ──xong──▶ idle ("Cập nhật lúc 14:05")
  │              └──lỗi──▶ failed ──Thử lại──▶ running
  └──bấm trong 5 phút (429)──▶ cooldown ──về 00:00──▶ idle
```

| Từ | Sự kiện | Nơi dùng đặt `state` | Ghi chú |
|---|---|---|---|
| `idle` | Bấm "Đồng bộ ngay" | `running` ngay khi bấm, trước khi API trả | Phản hồi tức thì |
| `idle` | `POST /api/sync` trả 429 | `cooldown` với `error.retryAfterSec` | Có thể dùng `SyncStatus.cooldownRemainingSec` để khỏi gọi API, nhưng vẫn phải xử lý 429 |
| `running` | Hỏi trạng thái thấy `succeeded` | `idle` với `lastSucceededAt` mới | Màn tải lại dữ liệu Hôm nay cùng lúc |
| `running` | Thấy `failed`, hoặc lỗi mạng | `failed` với `errorMessage`, `retryAfterSec: cooldownRemainingSec` | |
| `failed` | Bấm "Thử lại" | `running` | Khối lỗi biến mất, lần lỗi sau được chèn lại nên đọc lại |
| `cooldown` | Đồng hồ về 0 | Không bắt buộc; thành phần tự hiện như `idle` và gọi `onCooldownEnd` | |

Sau khi đồng bộ xong nút trở về "Đồng bộ ngay", **không** tự chuyển sang đếm lùi: vừa xong mà thấy
"Thử lại sau 04:57" dễ bị hiểu là lỗi. Đếm lùi chỉ hiện khi người dùng bấm lại trong 5 phút (AC #50).

Đồng hồ đếm theo đồng hồ máy từ lúc nhận `state` (không theo `nextAllowedAt`, để không lệch khi giờ
điện thoại khác giờ máy chủ), và tính lại khi app quay về từ nền (`visibilitychange`), vì iOS dừng bộ
hẹn giờ khi PWA ở nền. Mỗi đối tượng `state` mới có `retryAfterSec` bắt đầu đếm lại.

## 4. Trình đọc màn hình

Một vùng `role="status"` ẩn (`sr-only`, lịch sự) đọc **một lần** khi trạng thái nhìn thấy đổi;
lần mở màn không đọc gì. Không đọc từng nhịp đếm lùi.

| Chuyển | Câu đọc |
|---|---|
| → `running` | "Đang đồng bộ dữ liệu Garmin…" |
| `running` → `idle` | "Đồng bộ xong. Cập nhật lúc 14:05." |
| → `cooldown` 252 giây | "Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút 12 giây." |
| `cooldown` → hết giờ | "Đã có thể đồng bộ lại." |
| → `failed` | Không đọc qua vùng sống; khối lỗi `role="alert"` tự đọc "Chưa đồng bộ được. Garmin tạm thời…" |

- Tên nút luôn là chữ nhìn thấy: "Đồng bộ ngay", "Đang đồng bộ…", "Thử lại sau 04:12", "Thử lại".
  Biểu tượng `aria-hidden`.
- `running`: nút `aria-busy="true"` và `aria-disabled="true"`. Chờ: `aria-disabled="true"`.
- Thứ tự Tab: nút là điểm dừng duy nhất của khối; khối lỗi không bấm được.
- Vùng chạm: nút cao 44px, rộng ≥ 176px.

## 5. Chuyển động và bản giảm chuyển động

| Chuyển động | Bình thường | `prefers-reduced-motion: reduce` |
|---|---|---|
| Vòng xoay khi `running` (`animate-sync-spin`) | Xoay 900ms mỗi vòng | Đứng yên; chữ "Đang đồng bộ…" mang trạng thái |
| Khối lỗi hiện (`animate-fade-in`) | Mờ dần 160ms | Giữ mờ dần 160ms (không gây chóng mặt) |
| Nhấn nút | Thu 0,97 trong 100ms | Chỉ đổi nền `surface-pressed` |
| Số đếm lùi | Đổi chữ mỗi giây, không hoạt ảnh | Như bình thường |

Nút trong thời gian chờ không thu khi nhấn. Nội dung đủ khi chuyển động tắt hoặc JavaScript chưa chạy
(bản dựng máy chủ hiện đúng chữ của `state`).

## 6. Ngoài phạm vi thành phần

Gọi `POST /api/sync`, hỏi trạng thái mỗi 2 giây, dừng hỏi khi rời màn, tải lại dữ liệu Hôm nay khi
xong, ánh xạ mã lỗi sang `state`, và gắn vào `apps/web/src/app/page.tsx` thuộc story #50. Thông báo khi
lâu chưa đồng bộ (F7.2) và trạng thái `needs_reauth` của kết nối Garmin thuộc màn kết nối (#31, #35).
