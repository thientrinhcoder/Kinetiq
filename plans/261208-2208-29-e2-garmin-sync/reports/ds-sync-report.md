# Báo cáo luồng `ds-sync` (#48): nút "Đồng bộ ngay"

Ngày 08/12/2026 · nhánh `feat/e2-ds-sync` · worktree `.worktrees/ds-sync` · web 4632 (đã dừng).

## Kết quả

AC "đủ bốn trạng thái" đạt trên trang thử `/thu-dong-bo`: `idle` ("Cập nhật lúc 14:02"), `running`
("Đang đồng bộ…"), `cooldown` ("Thử lại sau 04:12" đếm lùi mỗi giây), `failed` (khối lỗi
"Chưa đồng bộ được" + lời máy chủ, nút "Thử lại"). Không sửa `packages/contracts` hay
`apps/web/src/components/garmin/`.

| Giao | Tệp |
|---|---|
| Tài liệu thiết kế | `docs/design/sync-button.md` |
| Thành phần trình bày | `apps/web/src/components/sync/sync-button.tsx` (`SyncButton`, `SyncButtonState`) |
| Hàm thuần mm:ss | `apps/web/src/components/sync/countdown.ts` (`formatCountdown`, `describeCountdown`, `remainingSeconds`) |
| Lời, dòng "Cập nhật lúc", câu vùng sống | `apps/web/src/components/sync/sync-messages.ts` |
| Đồng hồ đếm lùi | `apps/web/src/components/sync/use-countdown.ts` |
| Trang thử | `apps/web/src/app/thu-dong-bo/page.tsx`, `sync-demos.tsx` |
| Test case `it.todo` | `countdown.test.ts`, `sync-messages.test.ts`, `use-countdown.test.ts`, `sync-button.test.ts`, `app/thu-dong-bo/page.test.ts` (53 ca) |
| Kịch bản manual test | `manual-tests/48-sync-button-design.md` (MT-48-01 … 12) |
| Tài liệu sửa kèm | `docs/design-guidelines.md` (bảng nguồn, mục 4.11), `docs/design/app-frame.md` (vị trí nút) |

## Quyết định thiết kế

| Quyết định | Lý do |
|---|---|
| Nút đặt dưới `h1` "Hôm nay", không ở đầu trang | Đầu trang thuộc `layout.tsx` dùng chung mọi tab; `IconButton` không chứa được "Thử lại sau 04:12" và lời lỗi. Đã sửa `app-frame.md` và mục 4.11 của `design-guidelines.md` cho khớp |
| Biến thể `secondary` cỡ `sm`, rộng tối thiểu 176px | Dữ liệu tự đồng bộ 6 lần/ngày; con số là nhân vật chính. Bề rộng cố định để nút không co giãn khi đổi chữ |
| Dòng "Cập nhật lúc …" thuộc thành phần, thay chữ cạnh `h1` ở `page.tsx` | Màn chỉ có một mốc thời gian; ngày khác thì thêm ngày: "Cập nhật lúc 22:45, 07/12/2026" |
| Xong thì về "Đồng bộ ngay", chỉ hiện đếm lùi khi bấm lại trong 5 phút | Khớp AC #50; vừa xong mà thấy "Thử lại sau 04:57" dễ hiểu nhầm là lỗi |
| Đếm theo `retryAfterSec` từ lúc nhận `state`, tính lại ở `visibilitychange` | Không lệch khi giờ điện thoại khác máy chủ; iOS dừng bộ hẹn giờ của PWA ở nền |
| Chờ dùng `aria-disabled`, không `disabled` | Người dùng bàn phím không mất focus khi `running` → `cooldown` (đã đo: focus giữ nguyên) |
| Vùng sống `role="status"` đọc một lần mỗi lần đổi trạng thái; lỗi do `role="alert"` | Không đọc từng nhịp đếm, không đọc trùng lỗi |
| `failed` nhận thêm `retryAfterSec` tuỳ chọn | Lần chạy lỗi nhanh vẫn còn thời gian chờ (`cooldownRemainingSec`); nút đếm lùi thay vì để bấm rồi nhận 429 |
| Khối lỗi dùng lại `AuthNotice` | Cặp màu đã đo, `role="alert"`, có biểu tượng; không viết thành phần thông báo thứ hai |

## Kiểm tra

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (toàn bộ `todo`, không lỗi), `pnpm build` xanh ở gốc
  worktree. `/thu-dong-bo` dựng tĩnh. Lưu ý: `pnpm typecheck` cần `pnpm build` chạy trước một lần vì
  `apps/worker` đọc kiểu từ `packages/db/dist`.
- Chạy thật trên Chromium giả lập 402×874 và 430×932: `scrollWidth === clientWidth` (402, 430), không
  phần tử bấm được nào dưới 44×44, đúng một `h1`. Luồng bản thật: `Đang đồng bộ…` →
  `Cập nhật lúc 22:21` (vùng sống "Đồng bộ xong. Cập nhật lúc 22:21.") → bấm lại →
  `Thử lại sau 04:56` (vùng sống "Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút 57 giây."), focus
  giữ trên nút; mẫu lỗi hiện khối lỗi, vùng sống rỗng.
- Đã sửa trong lúc thử: khoảng `gap` của nút chen giữa "Thử lại sau" và số (thành hai khoảng trắng).
- Chưa làm: ảnh chụp evidence ở hai kích thước, ca giảm chuyển động, ca app về từ nền, nghe bằng
  VoiceOver thật; để agent QA (`qa-ui`) chạy theo kịch bản.

## Cho story #50 (`fe-sync`)

- Gắn `SyncButton` vào `apps/web/src/app/page.tsx` ngay dưới `h1`, bỏ chữ "Cập nhật lúc" cạnh `h1`.
- Ánh xạ: `latestRun.status` `queued`/`running` → `running`; `succeeded` → `idle` với
  `lastSucceededAt`; `failed` → `failed` với `errorMessage` và `retryAfterSec: cooldownRemainingSec`;
  429 → `cooldown` với `error.retryAfterSec`; lỗi mạng → `failed` không `message`.
- Giữ `state` trong `useState`; mỗi đối tượng mới có `retryAfterSec` bắt đầu đếm lại.

## Rủi ro, câu hỏi mở

- Mốc "hôm nay" của dòng "Cập nhật lúc" chốt lúc thành phần dựng (luật `react-hooks/purity` cấm đọc
  đồng hồ khi vẽ). App để mở qua nửa đêm thì lần đồng bộ sau sẽ kèm ngày dù là hôm nay, tới khi màn
  dựng lại. Chấp nhận được; #50 có thể dựng lại màn khi đổi ngày.
- Quyết định đặt nút dưới tiêu đề và dùng `secondary` lệch với ví dụ cũ trong `design-guidelines.md`
  (đã sửa tài liệu); chủ dự án nên xác nhận khi duyệt #50.
