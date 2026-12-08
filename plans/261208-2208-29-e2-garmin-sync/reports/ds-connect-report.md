# Báo cáo luồng ds-connect (#31)

Ngày 08/12/2026 · nhánh `feat/e2-ds-connect` · worktree `.worktrees/ds-connect`.

## Kết quả

Luồng kết nối Garmin bốn màn đã có tài liệu thiết kế, thành phần trình bày, trang thử `/thu-garmin`,
test case `it.todo` và kịch bản manual test. AC #31: trạng thái key sai (`INVALID_KEY`, màn 4 và màn 2
quay lại), đang nạp lịch sử ("Đang nạp lịch sử 12/28 ngày" kèm `progressbar`), và mỗi lỗi có cách khắc
phục từng bước (bốn `SourceErrorCode` cộng hai lỗi phía Kinetiq: ngoại tuyến, máy chủ lỗi).

| Giao | Tệp |
|---|---|
| Tài liệu thiết kế | `docs/design/garmin-connect-screens.md` |
| Lời và cách khắc phục theo `SourceErrorCode` | `apps/web/src/components/garmin/garmin-messages.ts` |
| Chọn màn từ `SourceConnection` / `ConnectionCheckResult` (hàm thuần) | `apps/web/src/components/garmin/garmin-state.ts` |
| Màn 1 hướng dẫn tạo key | `apps/web/src/components/garmin/garmin-key-guide.tsx` |
| Màn 2 dán key (ô mật khẩu, nút "Hiện key"/"Ẩn key", tắt tự điền) | `apps/web/src/components/garmin/garmin-key-form.tsx` |
| Màn 3 đang kiểm tra | `apps/web/src/components/garmin/garmin-checking.tsx` |
| Màn 4 kết quả, `GarminBackfillProgress` | `apps/web/src/components/garmin/garmin-connect-result.tsx` |
| Đầu bước "Bước N/4 · …", liên kết "Mở Garmin Connect" | `garmin-step-header.tsx`, `garmin-connect-link.tsx` |
| Trang thử | `apps/web/src/app/thu-garmin/page.tsx`, `garmin-demos.tsx` |
| Test case `it.todo` | `*.test.ts` cạnh từng tệp trên (8 tệp thành phần + `page.test.ts`) |
| Kịch bản manual test | `plans/261208-2208-29-e2-garmin-sync/manual-tests/31-garmin-connect-design.md` (MT-31-01 … MT-31-17) |

Trang thử lấy các mẫu 12/28, đã kết nối, key sai, key hết hạn từ fixture của `@kinetiq/contracts`
qua `toGarminScreen`/`screenFromCheckResult`, nên đi đúng đường ánh xạ màn thật sẽ dùng. Khối "Thử bản
thật" đi hết bốn màn không gọi máy chủ (key bắt đầu "sai" → key sai, "ban" → Garmin bận, khác → nạp
0→28 ngày rồi đã kết nối).

## Kiểm chứng

- `pnpm lint`, `pnpm typecheck`, `pnpm test` (web: 73 tệp, 1.247 todo), `pnpm build` (có `/thu-garmin`
  tĩnh): đều xanh trong worktree. `typecheck` của `apps/worker` cần `pnpm build` chạy trước (thiếu
  `dist` của `@kinetiq/db`), không liên quan thay đổi này.
- Chạy `/thu-garmin` trên cổng 4631: ở 402×874 và 430×932 `scrollWidth === clientWidth`, đúng một `h1`,
  không phần tử bấm được nào dưới 44×44. Bản thật: ô trống báo "Dán key Garmin vào ô này.", key "sai…"
  qua màn 3 ra "Garmin không nhận key này", "Nhập lại key" về màn 2 có khối đỏ. Ô key `type=password`,
  `autocomplete=off`, `name=garmin-api-key`. Đã dừng dev server (cổng 4631 trống).
- Chưa chạy: Safari iOS thật có hỏi lưu key hay không (MT-31-12), VoiceOver (MT-31-13). Để agent QA.

## Quyết định

- Giao diện dùng lời trong `GARMIN_ERROR_MESSAGES` theo mã, không hiện `message` máy chủ trả, để mỗi mã
  một lời ở mọi màn.
- `needs_reauth` mở ra màn 4 lỗi `KEY_EXPIRED` kèm lần đồng bộ cuối; "Nhập key mới" về màn 2 trạng thái
  `needs-reauth`.
- `unverified` kèm `errorCode` (Garmin bận, bị giới hạn) ra màn lỗi thay vì kẹt ở "đang kiểm tra".
- Thêm trạng thái `backfill-failed` cho `historyBackfill.status = "failed"` của hợp đồng.
- Dùng lại `AuthNotice` và `useOnStateChange` của `components/auth/` (chỉ import, không sửa).

## Thiếu ở hợp đồng (không sửa `packages/contracts`)

1. `RATE_LIMITED` của lần kiểm tra không có thời gian chờ (`retryAfterSeconds`) trong
   `ConnectionCheckResult`, nên lời chỉ nói "Đợi vài phút". Có trường này thì nên hiện số phút cụ thể.
2. Lời `message` của `garminCheckInvalidKeyFixture` cùng ý nhưng không trùng chữ với
   `GARMIN_ERROR_MESSAGES.INVALID_KEY`; BE (#33) nên lấy lời từ một nguồn hoặc chấp nhận giao diện
   không hiện `message`.

## Việc còn lại cho luồng khác

- FE #35: gọi API, thăm dò tiến độ nạp lịch sử, điều hướng giữa bốn màn, đưa focus tới màn mới, lời
  nhắc `needs_reauth` trên màn Hôm nay.
- Ô tích "Tài liệu thiết kế, thành phần, trang thử" của mục ds-connect trong `phase-01-foundations.md`
  để luồng điều phối đánh dấu khi gộp (tránh xung đột khi nhiều luồng cùng sửa tệp phase).

Status: DONE
