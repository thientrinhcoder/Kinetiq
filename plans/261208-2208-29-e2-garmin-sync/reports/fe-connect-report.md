# Báo cáo luồng fe-connect (#35)

Ngày 08/12/2026 · nhánh `feat/e2-fe-connect` (cắt từ `feat/e2-garmin-sync`) · worktree `.worktrees/fe-connect`.

## Kết quả

Màn `/toi/garmin` chạy luồng bốn màn của #31 trên dữ liệu thật qua `DataSource`, có nút "Kiểm tra kết
nối" khi đã kết nối, ngắt kết nối có bước xác nhận, cảnh báo và đường nhập key mới khi `needs_reauth`,
tự hỏi lại trạng thái khi đang nạp lịch sử. `/toi` có hàng "Kết nối Garmin" trong thẻ "Hồ sơ và gia
đình" hiện trạng thái hiện tại. AC #35 (key sai hiện lỗi kèm hướng dẫn): key sai ra màn 4 "Garmin không
nhận key này" với khối "Cách khắc phục" ba bước, "Nhập lại key" về màn 2 có khối đỏ.

| Giao | Tệp |
|---|---|
| Endpoint `garminConnection` (GET), `garminConnect` (PUT), `garminCheck` (POST …/check), `garminDisconnect` (DELETE), `NoContentSchema` | `apps/web/src/lib/api/endpoints.ts` |
| `getGarminConnection`, `connectGarmin`, `checkGarminConnection`, `disconnectGarmin` | `apps/web/src/lib/data-source/types.ts`, `api.ts`, `mock.ts` |
| Bốn kịch bản mock `garmin-not-connected`, `garmin-backfilling`, `garmin-needs-reauth`, `garmin-invalid` | `apps/web/src/lib/data-source/config.ts`, ghi chú ở `apps/web/.env.example` |
| Màn `/toi/garmin` (liên kết "‹ Tôi", giữ `?kich-ban`) | `apps/web/src/app/toi/garmin/page.tsx`, `scenario-query.ts` |
| Điều phối luồng: gọi API, đổi màn, focus, hỏi lại, kiểm tra, ngắt kết nối | `apps/web/src/app/toi/garmin/garmin-connect-flow.tsx` |
| Tóm tắt trạng thái một dòng (hàm thuần) | `apps/web/src/app/toi/garmin/garmin-status.ts` |
| Hàng "Kết nối Garmin" ở `/toi` | `apps/web/src/app/toi/garmin-connection-row.tsx`, `apps/web/src/app/toi/page.tsx` |
| Test case `it.todo` (ca thường, biên, lỗi) | `garmin-connect-flow.test.ts`, `garmin-status.test.ts`, `scenario-query.test.ts`, `page.test.ts` (trong `app/toi/garmin/`), `app/toi/garmin-connection-row.test.ts`; bổ sung `lib/api/endpoints.test.ts`, `lib/data-source/{api,mock,config}.test.ts` |
| Kịch bản manual test | `plans/261208-2208-29-e2-garmin-sync/manual-tests/35-garmin-connect-screen.md` (MT-35-01 … MT-35-24: 18 ca mock, 6 ca API thật) |

Không sửa thành phần trong `components/garmin/`, không đụng `components/sync/`, trang Hôm nay hay
`packages/contracts`.

## Hành vi chính

- **Chọn màn** đi qua `toGarminScreen` / `screenFromCheckResult` của #31; `ok = false` của PUT/POST
  check (HTTP 200) ra màn lỗi theo mã. Lời lấy từ `GARMIN_ERROR_MESSAGES`, không hiện `message` thô.
- **Key**: chỉ nằm trong ô nhập (DOM, không điều khiển bằng state) tới lúc gửi; được truyền thẳng vào
  `connectGarmin` rồi bỏ. Màn 2 bị gỡ khi sang "Đang kiểm tra" nên giá trị ô mất theo. Không ghi
  localStorage, sessionStorage, URL. Lỗi máy chủ thì quay lại màn 2 với ô trống (phải dán lại); ngoại
  tuyến (`navigator.onLine === false`) thì không gửi, giữ màn 2 và key trong ô.
- **Hỏi lại**: màn 4 `backfilling` hoặc màn 3 mở từ kết nối `unverified` gọi lại `GET` mỗi 3 giây
  (`GARMIN_POLL_MS`), huỷ hẹn giờ khi rời màn hoặc khi màn đổi; lỗi tạm thì giữ màn, hỏi ở nhịp sau.
- **Focus**: đổi màn do người dùng bấm đưa focus tới phần tử bọc màn (`tabIndex=-1`); hỏi lại định kỳ
  và lần tải đầu không giành focus. Bước xác nhận ngắt: focus tới "Giữ kết nối", đóng thì về nút ngắt.
- **Khối "Quản lý kết nối"** (màn 4 khi đã có kết nối): "Kiểm tra lần cuối …", nút "Kiểm tra kết nối"
  chỉ khi `status = active`, "Ngắt kết nối Garmin" mọi trạng thái đã có key. POST check lỗi mạng hoặc 5xx
  thì về màn trước kèm khối đỏ "Chưa kiểm tra được kết nối".
- **`RATE_LIMITED`**: dùng `retryAfterSec` mới của hợp đồng, thêm dòng "Garmin cho kiểm tra lại từ
  22:49, 08/12/2026." dưới màn 4 (thành phần #31 vẫn nói "Đợi vài phút").
- **401** ở bất kỳ lời gọi nào: gọi `refresh()` của phiên để `AuthGate` chuyển về đăng nhập.
- **Mock**: kết nối giữ ở mức module theo kịch bản (đi `/toi` ↔ `/toi/garmin` thấy cùng trạng thái, tải
  lại trang thì về đầu kịch bản); tiến độ nạp tính theo thời gian (4 ngày mỗi 3 giây) để StrictMode gọi
  hai lần không làm nhảy số; tiền tố key `sai` / `ban` / `gioi-han` / `loi` ra key sai / Garmin bận /
  Garmin giới hạn / lỗi 500; mỗi lần hỏi Garmin giả mất 1,2 giây để thấy màn 3.

## Kiểm chứng

- Ở gốc worktree: `pnpm lint`, `pnpm build` (có `ƒ /toi`, `ƒ /toi/garmin`), `pnpm typecheck`, `pnpm test`
  (web 83 tệp, 1.406 todo): đều xanh.
- Chạy `next dev -p 4633` chế độ mock, đăng nhập mock, đi bằng trình duyệt ở 402×874 và 430×932:
  - `/toi?kich-ban=garmin-not-connected`: hàng "Kết nối Garmin" chip "Chưa kết nối"; `garmin-needs-reauth`:
    chip đỏ "Key đã hết hạn".
  - Luồng 1 → 2 → 3 → 4 với `sai-key-thu-nghiem-0001`: màn 3 không còn ô key, màn 4 "Garmin không nhận key
    này" kèm "Cách khắc phục"; "Nhập lại key" ra khối đỏ, ô trống. localStorage, sessionStorage, URL không
    chứa key. Focus sau mỗi lần đổi màn ở phần tử bọc màn.
  - Key đúng: 0 → 4 → 8 … 24 → "Lịch sử đã nạp xong", mỗi 3 giây, không tải lại trang.
  - "Kiểm tra kết nối" qua màn 3 về đã kết nối; "Ngắt kết nối Garmin" focus "Giữ kết nối", đóng thì về nút
    ngắt; xác nhận về màn 1 kèm "Đã ngắt kết nối Garmin".
  - `needs_reauth`: "Nhập key mới" ra "Nhập key Garmin mới"; giả `navigator.onLine = false` thì khối ngoại
    tuyến, key còn trong ô, focus ở ô; `gioi-han-…` ra màn giới hạn và "Garmin cho kiểm tra lại từ 22:39,
    08/12/2026."; "Kiểm tra lại" về đã kết nối. `loi-…` ra "Máy chủ Kinetiq chưa phản hồi"; key 5 ký tự ra
    "Key quá ngắn…".
  - `scrollWidth === clientWidth` ở cả hai cỡ trên các màn đã mở; không phần tử bấm được nào dưới 44×44 trên
    màn đã kết nối; nút xác nhận ngắt không bị thanh điều hướng che khi cuộn hết; Console không lỗi.
  - Đã dừng dev server (cổng 4633 không còn lắng nghe), đã trả khung nhìn trình duyệt về mặc định.
- Chưa chạy: chế độ API thật (API kết nối của #33/#34 chưa có trên nhánh này), VoiceOver, Safari iOS thật,
  `prefers-reduced-motion`, hành vi 401 → `/dang-nhap`. Để agent QA theo MT-35-14 … MT-35-24.

## Thiếu ở hợp đồng (không sửa `packages/contracts`)

1. `DELETE /api/sources/garmin` chưa có schema phản hồi. Web nhận thân rỗng (204) hoặc một
   `SourceConnection`; thân khác coi là lệch hợp đồng (`NoContentSchema` trong `endpoints.ts`). BE (#33)
   nên chốt một trong hai và ghi vào `sources.ts`.
2. Hợp đồng không nói ngắt kết nối có xoá dữ liệu đã đồng bộ không. Lời xác nhận chỉ nói "xoá key đã lưu
   và ngừng đồng bộ"; nếu BE xoá cả dữ liệu thì phải sửa lời.
3. `POST /api/sources/garmin/check` khi chưa kết nối: hợp đồng chưa nêu mã (mock trả 404 `NOT_FOUND`
   "Bạn chưa kết nối Garmin."). Giao diện không hiện nút kiểm tra khi chưa kết nối nên chỉ là ca phòng xa.

## Quyết định

- Lối vào là hàng riêng "Kết nối Garmin" đặt **trong** thẻ "Hồ sơ và gia đình" (thẻ đổi từ `div` sang
  `section` có `aria-labelledby`, chữ giữ nguyên), vì thẻ đã nói "Quản lý tài khoản Garmin đã kết nối".
- Lời nhắc key hết hạn hiện ở hàng `/toi` (chip đỏ) và màn `/toi/garmin`. Lời nhắc trên màn Hôm nay
  thuộc luồng khác (yêu cầu không đụng trang Hôm nay); `summarizeGarminConnection` dùng lại được cho việc đó.
- Lỗi mạng khi đang có mạng (máy chủ tắt) xếp vào `server-error` của màn 2, chỉ ngoại tuyến thật mới là
  `offline`, để lời "Bạn đang ngoại tuyến" không sai.
- Kịch bản mock Garmin thêm vào `MOCK_SCENARIOS` chung; kịch bản Hôm nay khác coi Garmin đã kết nối nạp
  xong, nên trang Hôm nay không đổi.

## Việc còn lại cho luồng khác

- QA (đợt 5): chạy `manual-tests/35-garmin-connect-screen.md`, đặc biệt sáu ca API thật sau khi gộp #33, #34.
- Luồng dựng trang Hôm nay: lời nhắc `needs_reauth` dẫn tới `/toi/garmin`.

Status: DONE_WITH_CONCERNS
