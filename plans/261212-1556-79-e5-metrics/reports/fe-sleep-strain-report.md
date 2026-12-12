# Báo cáo luồng fe-sleep-strain (#87, #91, #92)

Nhánh `feat/e5-fe-sleep-strain`. Ba màn đã chạy được ở cả chế độ `mock` và `api`.

## Kết quả

- `/chi-so/giac-ngu` (#87), `/chi-so/strain` (#91), `/chi-so/hoat-dong/[id]` (#92).
- Bộ chọn 7/30/90 qua `?khoang=` (mặc định 30). Tải 7/28 (`load.chronic`, `load.acwr`) chỉ hiện khi API trả số; thẻ xu hướng ACWR chỉ dựng khi có số.
- Chi tiết hoạt động có lap/split, vùng nhịp tim, bài sức mạnh, kế hoạch và ô `Chưa hỗ trợ bản đồ`. Không request nào chứa toạ độ. Tên buổi tập hiển thị nguyên văn.
- `unsupported` hiện `Thiết bị không hỗ trợ`, `no_data` hiện `Không có dữ liệu`; số thiếu không bao giờ thành 0.

## Tệp

Mới, tất cả dưới `apps/web/src/`:

- `lib/metrics/`: `metric-display.ts`, `summary-ring-state.ts`, `load-activity-detail.ts` (+ `.test.ts` dạng `it.todo`).
- `components/metrics/sleep/`: thẻ tóm tắt, nhóm chi tiết dùng chung (`metric-summary.tsx`, `metric-detail-groups.tsx`), tối nay, ngủ trưa, xu hướng, `sleep-screen.tsx`, khung xương.
- `components/metrics/strain/`: tóm tắt, hoạt động, nhịp tim trong ngày, tải luyện tập, xu hướng, `strain-screen.tsx`, khung xương.
- `components/metrics/activity/`: nhãn, bố cục, tóm tắt, danh sách (đoạn, thời gian tốt nhất, sức mạnh, giáo án), `activity-screen.tsx`, lỗi, nút quay lại, khung xương.
- `app/chi-so/giac-ngu/page.tsx` (viết lại từ bản "Đang xây"), `app/chi-so/strain/page.tsx`, `app/chi-so/hoat-dong/[id]/page.tsx` + `page.test.ts`.

Manual test: `manual-tests/87-sleep-screen.md`, `91-strain-screen.md`, `92-activity-detail.md`.

## Lệch so với thiết kế

- Thành phần dùng chung của ba màn nằm ở `components/metrics/sleep/` (`metric-summary.tsx`, `metric-detail-groups.tsx`) vì không được sửa thư mục `frame`.
- `load-activity-detail.ts` lặp lại cách chọn nguồn dữ liệu của `load-metrics.ts` do `metricsDataSource` ở đó là private.
- `MiniRing` là một thẻ, tên cố định "Strain", không có chỗ cho dòng phụ: làm phẳng bằng `twMerge`, dòng "so với nền" và chip đang học do thẻ tóm tắt vẽ. Vòng của buổi tập tên là "Strain", không phải "Strain buổi tập". Chiều cao thẻ lệch nhẹ khi có chip dưới vòng.
- Văn bản vùng công suất không hỗ trợ của `HrZoneBars` khác thiết kế ("Đồng hồ này không đo công suất.").
- Không ghi log phía server cho mã split lạ; hiện `Chưa có bản dịch`.

## Việc cần luồng khác

- Luồng charts: xuất `metricsDataSource` từ `lib/metrics/load-metrics.ts` để bỏ bản lặp ở `load-activity-detail.ts`.
- Luồng charts/frame: cho `MiniRing` nhận dòng phụ và bỏ ràng buộc tên "Strain" để không phải làm phẳng bằng class.
- Dữ liệu seed không có `splitSummaries` (API đọc từ `raw_payloads`); chỉ người C (đồng bộ garmin-fake) có lap thật.

## Kiểm tra

- Gate: `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm typecheck`, `pnpm test`, `node docs/design/metric-dictionary.mjs --check` (KHỚP 196 mã) đều xanh. `pnpm lint` có 0 lỗi, 1 cảnh báo ở web (có sẵn, không thuộc tệp của luồng này).
- Chạy thật, `api` mode, DB `kinetiq_e5_fess`, Chromium headless 402×874 và 430×932, người A (seed 90 ngày, hôm nay 12/12/2026) và C (garmin-fake, 16/10-14/11): ba màn, `?khoang=7/30/90`, buổi chạy địa hình có lap, buổi sức mạnh, 404. Kết quả: `scrollWidth = clientWidth`, 0 vùng chạm < 44, 0 lỗi console, 0 request ra ngoài, 0 request có toạ độ.
- `mock` mode (`?kich-ban=learning|no-data`, ba buổi mock): cùng kết quả sạch.
- Đối chiếu `raw_payloads` 3 ngày (người C, 08/11, 12/11, 13/11): số API khớp tuyệt đối. Bảng ở `87-sleep-screen.md`.
- Ảnh chụp ở thư mục tạm, không commit.

## Tiến trình nền (đã dừng)

| Tiến trình | PID | Cổng |
|---|---|---|
| web `next dev` | 30294 | 4935 |
| API | 23607 | 4924 |
| garmin-fake | 21168 | 4945 |

Đã kiểm tra bằng `lsof`: không còn cổng nào nghe; Chromium headless đã thoát.

## Câu hỏi mở

- Ca MT-87-12 (so với Garmin Connect) cần chủ dự án thực hiện.
- Tôi từng ghi đè `scratchpad/mt/secrets.env` của luồng be-today-spikes; đã báo điều phối, luồng đó sinh lại ở thư mục riêng.
