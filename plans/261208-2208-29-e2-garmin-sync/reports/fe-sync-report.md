# Báo cáo luồng `fe-sync` (#50): nút "Đồng bộ ngay" trên màn Hôm nay

Ngày 08/12/2026 · nhánh `feat/e2-fe-sync` · worktree `.worktrees/fe-sync` · web 4634 (đã dừng).

## Kết quả

Màn `/` có hàng `SyncButton` (#48) ngay dưới `h1` "Hôm nay", thay chữ "Cập nhật lúc" cũ cạnh `h1`. Lúc
mở màn đọc `GET /api/sync/status`; bấm thì `POST /api/sync`, hỏi `GET /api/sync/:runId` mỗi 2 giây tới khi
`succeeded`/`failed`, dừng khi rời màn hoặc tab ẩn, hết 90 giây thì báo lỗi; xong thì `router.refresh()`
và dòng "Cập nhật lúc HH:MM" đổi theo `finishedAt`; 429 hiện "Thử lại sau mm:ss" đếm lùi theo
`retryAfterSec` của thân lỗi. AC #50 ở chế độ mock: dòng "Cập nhật lúc" mới sau **4,0 giây** (< 60 giây);
`?kich-ban=sync-cooldown` bấm ra đúng **"Thử lại sau 04:12"**. Ca API thật để QA chạy (API #49 chưa có
trong nhánh này).

| Giao | Tệp |
|---|---|
| Endpoint `syncStatus` (GET `/api/sync/status`), `syncRun(runId)` (GET `/api/sync/:runId`, `runId` mã hoá) | `apps/web/src/lib/api/endpoints.ts`, kiểm kiểu ở `type-checks.ts` |
| 429 đọc `error.retryAfterSec` trong thân (ưu tiên), header `Retry-After` là dự phòng (`retryAfterFromBody`) | `apps/web/src/lib/api/errors.ts`, `client.ts`, `index.ts` |
| `getSyncStatus`, `getSyncRun` | `apps/web/src/lib/data-source/types.ts`, `api.ts`, `mock.ts`, `index.ts` |
| Đồng bộ giả lập và 3 kịch bản mới `sync-running`, `sync-cooldown`, `sync-stuck` | `apps/web/src/lib/data-source/mock.ts`, `config.ts`, ghi chú `apps/web/.env.example` |
| Ánh xạ `SyncRun`/`SyncStatus`/lỗi → `SyncButtonState` (hàm thuần, hằng 2 s / 90 s / 3 lần lỗi) | `apps/web/src/app/today-sync-state.ts` |
| Điều phối: đọc trạng thái, bấm, hỏi lại, dừng khi ẩn/rời màn, hết giờ, làm mới màn, 401 | `apps/web/src/app/today-sync.tsx` (`TodaySync`) |
| Gắn vào màn Hôm nay (cả nhánh lỗi `getToday`) | `apps/web/src/app/page.tsx` |
| Sửa `cn()` nhận khoảng cách token (xem mục Sửa ngoài phạm vi) | `apps/web/src/lib/utils.ts` |
| Test case `it.todo` | mới: `app/today-sync-state.test.ts` (24), `app/today-sync.test.ts` (23), `app/page.test.ts` (6); bổ sung: `lib/api/{errors,client,endpoints}.test.ts`, `lib/data-source/{api,mock,config}.test.ts`, `lib/utils.test.ts` |
| Kịch bản manual test | `manual-tests/50-sync-button.md` (MT-50-01 … 14 mock, MT-50-15 … 22 API thật) |

Không sửa `packages/contracts`, `components/sync/`, `components/garmin/`, `/toi/garmin`.

## Hành vi chính

- **Mở màn:** trạng thái đầu là `idle` với mốc dự phòng `TodayResponse.updatedAt` (bản dựng máy chủ có
  chữ ngay), rồi thay bằng `SyncStatus`: `latestRun` `queued`/`running` (kể cả lần do lịch) → "Đang đồng
  bộ…" và theo dõi `runId` đó; `failed` → khối lỗi kèm đếm lùi `cooldownRemainingSec`; `succeeded` hoặc
  chưa chạy → `idle`. **Không** đếm lùi khi lần cuối thành công dù còn thời gian chờ (theo thiết kế #48:
  vừa xong mà thấy "Thử lại sau 04:57" dễ hiểu là lỗi); đếm lùi chỉ hiện khi bấm và nhận 429, hoặc khi lần
  chạy lỗi. Trạng thái về sau khi người dùng đã bấm thì không ghi đè.
- **Bấm:** `running` ngay khi bấm (trước khi API trả). `POST` trả lần chạy chưa xong thì theo dõi; trả đã
  xong thì xử lý luôn. 429 có `retryAfterSec` → `cooldown`; hết giờ về `idle`. Lỗi khác → `failed`: mạng,
  ngoại tuyến, 401, 4xx dùng `userMessage`; 5xx và lệch hợp đồng dùng lời mặc định "Máy chủ Kinetiq chưa
  phản hồi…".
- **Hỏi lại:** `GET /api/sync/:runId` (không dùng `/status`, để không nhầm sang lần chạy khác) bằng hẹn giờ
  nối tiếp 2 giây, không chồng yêu cầu. Effect phụ thuộc lần chạy đang theo dõi và `visibilityState`
  (`useSyncExternalStore`), nên rời màn (unmount) hay tab ẩn đều huỷ hẹn giờ và bỏ kết quả đang bay; tab
  hiện lại thì hỏi tiếp sau 2 giây với cùng hạn chót. Hết 90 giây (tính từ lúc bấm, gồm thời gian ẩn) mà
  vẫn chưa xong → khối lỗi "Lần đồng bộ lâu hơn thường lệ…". Lỗi hỏi tạm thời được bỏ qua tới 3 lần liên
  tiếp; 401, 403, 404 dừng ngay.
- **Xong:** `succeeded` → `idle` với `lastSucceededAt = finishedAt`, vùng sống đọc "Đồng bộ xong. Cập nhật
  lúc HH:MM.", gọi `router.refresh()` một lần (màn tải lại `getToday` trên máy chủ, trạng thái nút giữ nguyên).
- **401** ở mọi lời gọi: gọi `refresh()` của phiên để `AuthGate` đưa về đăng nhập (như #35).
- **Nhánh lỗi `getToday`:** nút vẫn hiện dưới `h1`. Cần cho chế độ API thật vì `GET /api/today` chưa có.
- **Mock:** đồng bộ giữ ở mức module theo kịch bản, không gọi mạng; một lần chạy `queued` 1 giây, `running`
  tới giây 4; giãn cách 5 phút từ lần bấm; mốc đầu khớp fixture Hôm nay (14:02, 01/12/2026). `sync-cooldown`
  dời mốc bấm trước về đúng 48 giây ở lần bấm đầu, nên luôn ra 04:12. `runId` mock là UUID v4 tăng dần (không
  dùng `crypto.randomUUID` vì không có khi mở qua http bằng IP LAN). `requestSync` không còn trả thẳng
  `syncFailedFixture`; `sync-failed` giờ làm lần chạy kết thúc `failed` sau 4 giây.

## Kiểm chứng

- Ở gốc worktree: `pnpm lint`, `pnpm build` (có `ƒ /`), `pnpm typecheck`, `pnpm test` (web 86 tệp,
  1.492 todo) đều xanh.
- `next dev -p 4634` chế độ mock, đăng nhập mock, trình duyệt giả lập 402×874 và 430×932:
  - `/`: "Cập nhật lúc 14:02, 01/12/2026" + "Đồng bộ ngay". Bấm: 4 ms sau "Đang đồng bộ…"
    (`aria-busy`, `aria-disabled` true, vùng sống "Đang đồng bộ dữ liệu Garmin…"); 4.018 ms sau "Đồng bộ
    ngay" + "Cập nhật lúc 22:56", vùng sống "Đồng bộ xong. Cập nhật lúc 22:56."; Network có
    `GET /?_rsc=…` 200 (màn làm mới).
  - Bấm lại: "Thử lại sau 04:46" (≈ 300 − thời gian đã qua), dòng phụ "Đồng bộ thủ công cách nhau 5 phút.",
    focus giữ trên nút, nút cao 44.
  - `sync-cooldown` (430): bấm → "Thử lại sau 04:12", vùng sống "…sau 4 phút 12 giây.".
  - `sync-running`: 0,8 giây sau mở màn "Đang đồng bộ…", 4,4 giây "Cập nhật lúc 22:57" không cần bấm.
  - `sync-failed`: khối lỗi "Chưa đồng bộ được / Garmin tạm thời từ chối…", nút "Thử lại sau 04:56", vùng
    sống rỗng.
  - `sync-stuck` + giả lập tab ẩn sau 1 giây: ở giây 98 vẫn "Đang đồng bộ…" (không hỏi nên không hết giờ);
    hiện lại → 3 giây sau khối "Lần đồng bộ lâu hơn thường lệ…", nút "Thử lại sau 03:20".
  - `offline`: nút dưới `h1` trên khối "Chưa tải được dữ liệu"; bấm → "Bạn đang ngoại tuyến…", "Thử lại".
  - `scrollWidth === clientWidth` (402, 430) ở mọi trạng thái đã mở; Console không lỗi; `/toi` sau khi sửa
    `cn()` vẫn không cuộn ngang, không vùng chạm < 44.
- Chưa chạy: chế độ API thật (đếm request khi rời màn/ẩn tab, 429 thật có `Retry-After`, đo < 60 giây với
  worker), ảnh evidence, VoiceOver, `prefers-reduced-motion`, Safari iOS thật. Ở mock không đếm được request
  hỏi lại (không có mạng). Để QA theo MT-50-15 … 22.

## Sửa ngoài phạm vi

- `apps/web/src/lib/utils.ts`: `cn()` khai báo khoảng cách token (`touch`, `gutter`, `header`, `tabbar`,
  `frame`) cho tailwind-merge. Trước đó `min-w-touch` của `Button` và `min-w-44` mà `SyncButton` truyền vào
  cùng tồn tại, CSS cho `min-w-touch` thắng, nên nút rộng 162px và co giãn khi đổi chữ, trái thiết kế #48
  ("rộng tối thiểu 176px để nút không co giãn"). Đã đo sau khi sửa: 176px ở "Đồng bộ ngay" lẫn "Thử lại sau
  04:12". Sửa ở gốc thay vì trong `components/sync/` nên không cần đụng thành phần #48. Ảnh hưởng: mọi chỗ
  ghép một lớp token với lớp cùng nhóm truyền sau thì lớp sau thắng (đúng quy ước của `cn`); đã rà
  `button-variants.ts`, không có chỗ nào dựa vào hành vi cũ.

## Thiếu ở hợp đồng (không sửa `packages/contracts`)

1. Hợp đồng không nói lỗi của `GET /api/sync/:runId` khi `runId` không thuộc người đang đăng nhập hoặc không
   tồn tại. Web coi 404 là dừng hỏi và hiện lời máy chủ; BE (#49) nên chốt 404 `NOT_FOUND`.
2. `SyncRun` không có trường cho biết lần chạy do lịch hay do bấm. Không cần cho #50, ghi lại nếu sau này
   muốn hiện "Đang đồng bộ theo lịch".
3. Hợp đồng không nói `POST /api/sync` khi đang có lần chạy dở (do lịch) và chưa bấm lần nào trong 5 phút:
   trả lần chạy đang dở hay tạo lần mới? Giao diện chặn bấm khi thấy lần chạy dở nên chỉ là ca phòng xa.

## Quyết định

- Hỏi theo `runId` thay vì `/status`: chắc chắn theo đúng lần mình bấm; mốc "Cập nhật lúc" lấy từ
  `finishedAt` nên không cần gọi `/status` lần nữa.
- Hạn 90 giây, 3 lần lỗi liên tiếp là hằng trong `today-sync-state.ts`; đổi một chỗ.
- Lời nhắc key hết hạn (`summarizeGarminConnection` của #35) **chưa** đưa lên màn Hôm nay: không bắt buộc,
  và thêm một lời gọi `GET /api/sources/garmin` vào màn chính nên để luồng dựng màn Hôm nay (E4) quyết.

## Rủi ro, câu hỏi mở

- Khi không đọc được `/api/sync/status` ở nhánh lỗi `getToday` (ví dụ `offline`), dòng trái hiện "Chưa
  đồng bộ lần nào" dù có thể đã đồng bộ: `SyncButtonState` chỉ có `string | null`, không có "chưa rõ". Muốn
  sửa cần thêm trạng thái ở `components/sync/` (#48); chưa làm vì yêu cầu hạn chế sửa thành phần đó.
- Mock reset thời gian chờ khi tải lại trang (trạng thái nằm trong bộ nhớ của tab); API thật thì không.
- `docs/design/app-frame.md` và `design-guidelines.md` đã được #48 cập nhật vị trí nút; không cần sửa thêm.
