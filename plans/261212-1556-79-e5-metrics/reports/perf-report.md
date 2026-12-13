# Báo cáo hiệu năng màn Chỉ số với 90 ngày (#108)

## Kết luận

Ngưỡng tải dưới 2 giây **không đạt** trên mọi màn: 2,05 đến 2,16 giây dưới Fast 4G và CPU chậm 4×, đo bằng Chromium.
Ba ngưỡng còn lại đạt: khung hình khi chạm và kéo dưới 50 ms (đo 16,8 ms), API p95 mọi route dưới 500 ms
(cao nhất 183,8 ms, route Hồi phục), và mọi truy vấn `EXPLAIN ANALYZE` dưới 1 ms. Chưa tối ưu mã sản phẩm vì nguyên nhân
tải chậm chưa được chứng minh (xem mục Vượt ngưỡng).

## Số đo đối chiếu mục tiêu

Điều kiện: Chromium (xem mục Môi trường), iPhone 402×874 DPR 3 cảm ứng, Fast 4G 150 ms, 1,6 Mb/s xuống, 750 kb/s
lên, CPU chậm 4×. Mỗi màn đo 3 lần, lấy trung vị. Ca mở ở `?khoang=7` rồi chọn 90 ngày.

| Màn | Tải tới khi sẵn sàng (ms) | LCP (ms) | 7 → 90 ngày (ms) | Chạm/kéo khung hình dài nhất (ms) | Đạt tải 2 s |
|---|---|---|---|---|---|
| `/` (Hôm nay) | 2050 | 2052 | không có nhóm chọn | — | Không |
| `/chi-so/giac-ngu` | 2105 | 2112 | 309 | 16,8 / 16,8 | Không |
| `/chi-so/strain` | 2140 | 2140 | 300 | 16,8 / 16,8 | Không |
| `/chi-so/hoi-phuc` | 2138 | 2144 | 320 | 16,8 / 16,8 | Không |
| `/chi-so/stress` | 2159 | 2160 | 597 | 16,8 / 16,8 | Không |
| `/chi-so/the-luc` | 2071 | 2072 | 249 | 16,8 / 16,8 | Không |
| `/chi-so/sinh-hoat` | 2093 | 2092 | 358 | 16,8 / 16,8 | Không |
| `/thu-bieu-do` (trang mẫu) | 1888 | 652 | không có nhóm chọn đơn | 16,8 / 16,8 | Trang mẫu, xem ghi chú |
| `/chi-so/hoat-dong/seed-7-2026-12-12` | 2026 | 2068 | không có | — | Không |

Ghi chú bảng:

- "Tải tới khi sẵn sàng" là lúc không còn `aria-busy`, không còn thẻ `loading`, và biểu đồ đã có SVG.
- Trang `/thu-bieu-do` là trang trình bày các trạng thái, có thẻ `loading` cố định nên dùng điều kiện nới lỏng (tài liệu
  xong và có SVG). Số này không so được với màn thật.
- Khung hình đo bằng rAF trong lúc chạm và kéo. Giá trị 16,8 ms là một khung 60 Hz, nên không có khung nào vượt 50 ms.
- Chỉ đo trình duyệt, không đo iPhone thật. Ca thật nằm trong [manual test 108](../manual-tests/108-chart-performance.md) (MT-108-06).

## Bảng API (p95, 100 request, 10 đồng thời, 90 ngày, dữ liệu seed)

| Route | p95 (ms) | Không 2xx |
|---|---|---|
| `GET /api/today?date=2026-12-12` | 176,1 | 0 |
| `GET /api/metrics/sleep` | 17,0 | 0 |
| `GET /api/metrics/strain` | 29,5 | 0 |
| `GET /api/metrics/recovery` | 183,8 | 0 |
| `GET /api/metrics/stress` | 22,7 | 0 |
| `GET /api/metrics/fitness` | 15,1 | 0 |
| `GET /api/metrics/body` | 17,2 | 0 |
| `GET /api/metrics/trend` hrv.night_avg, range 90 | 15,4 | 0 |
| `GET /api/metrics/trend` hr.resting, range 90 | 13,5 | 0 |
| `GET /api/metrics/trend` nap.total, range 90 | 18,0 | 0 |
| `GET /api/metrics/trend` stress.self_avg, range 90 | 10,2 | 0 |
| `GET /api/activities/seed-7-2026-12-12` | 14,8 | 0 |

Mọi route đều dưới 500 ms. Số p50 và max của từng route nằm trong `metrics-screens.json` (trường `p50Ms`, `maxMs`).

## EXPLAIN ANALYZE

Chạy dưới vai `kinetiq_app` với RLS (`SET ROLE` và `app.user_id`), kết quả đầy đủ ở
[evidence/108/explain-analyze.txt](../evidence/108/explain-analyze.txt).

| Truy vấn | Thời gian thực thi | Ghi chú |
|---|---|---|
| Trend `nap` 90 ngày (sleeps + daily_metrics) | 0,53 ms | Seq scan trên 90 dòng |
| Trend `hrv.night_avg` 90 ngày | 0,10 ms | Seq scan trên 90 dòng |
| `derived_days` của Hôm nay, 36 ngày (stress, energy) | 0,16 ms | 72 dòng, seq scan |

Ở quy mô này planner chọn seq scan là hợp lý. Chưa có số đo ở quy mô nhiều người dùng, nên chưa kết luận về chỉ mục.

## Vượt ngưỡng

1. **Tải tới khi sẵn sàng khoảng 2,1 giây trên mọi màn.** Nguyên nhân chưa chứng minh. Ca đo bắt đầu ở `?khoang=7`, nên
   dữ liệu 90 ngày không nằm trong lần vẽ đầu. Các API đều dưới 200 ms, nên thời gian chủ yếu nằm ở phía trình duyệt
   (tải và chạy JS, hydrat hoá) dưới CPU chậm 4×. Chưa đo kích thước bundle hay thời gian hydrat hoá để xác nhận.
   Luồng sở hữu: giao diện Chỉ số (`fe-polish` đang sửa song song; `fe-sleep-strain`, `fe-recovery-body` là các luồng
   đã làm từng màn). Điều phối cần giao việc đo bundle và hydrat hoá, rồi đo lại.
2. **Đổi khoảng 7 → 90 ngày ở Căng thẳng mất 597 ms**, trong khi API trend `stress` chỉ 10 ms p95. Phần chênh nằm ở
   phía trình duyệt hoặc vòng RSC. Chưa xác định. Luồng sở hữu: `fe-stress-energy`.
3. **Trend Căng thẳng được đo trước thay đổi API trả dải nền cho `stress.self_avg`** (điều phối báo sẽ merge sau).
   Cần đo lại sau khi merge.

Không sửa mã sản phẩm trong lượt này.

## Thay đổi trong worktree

- `packages/db/src/scripts/seed-days.ts`: sinh giấc ngủ trưa (`day_series` kind `nap`, `sleeps.nap_seconds`, 26% số ngày,
  13:00 tới 14:30 giờ Việt Nam, 20 đến 40 phút) và bản thô `splitSummaries` (`raw_payloads` kiểu `activity-detail`, khoá
  `id` xác định theo người dùng và ngày, `activity_details.raw_payload_id` trỏ tới). Vùng nhịp tim đã có sẵn từ seed trước
  (`activities.hr_zone_*`, 55 buổi đều có), nên không cần sửa thêm.
- `packages/db/src/scripts/seed-days.test.ts`: thêm `it.todo` cho các hành vi mới.
- `tools/perf/metrics-screens.mjs` và `tools/perf/metrics-screens.test.mjs`: script đo (không thêm dependency; dùng
  Playwright từ scratchpad qua `--playwright`).
- `plans/.../manual-tests/108-chart-performance.md`, `plans/.../evidence/108/`.

## Môi trường

- Trình duyệt: Chromium 159.0.8154.6 qua Playwright (module ở scratchpad, không cài vào repo). WebKit không có trong máy
  nên không đo bằng WebKit; CPU chậm 4× áp dụng qua CDP.
- Dữ liệu: `kinetiq_e5_perf`, người dùng `perf.admin@kinetiq.local`, seed `--days 90 --seed 7 --end 2026-12-12`
  (14/09 tới 12/12/2026): 90 `daily_metrics`, 90 `sleeps`, 55 buổi tập, 64.654 mẫu nhịp tim.
- Tiến trình nền: API PID 48637 (cổng 4951), web PID 48981 (cổng 4952). Dừng khi kết thúc, xem mục cuối.
- Mã đo: gốc `feat/e5-perf` sau khi merge `feat/e5-metrics` (merge commit `3d83490`).
- Cổng chất lượng: `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` đều xanh
  (`apps/api` test: 12 ca pass, 806 todo). Không chạy `rls:check` vì luồng không có migration mới.

## Lệch so với đề bài

- Lệnh `seed:days -- --days 90` không đủ tham số: script bắt buộc `--email` và `--seed`. Dùng `--email perf.admin@kinetiq.local --days 90 --seed 7 --end 2026-12-12`, cùng seed với manual test 83.
- Chạy `db:setup` ghi lại mật khẩu role `kinetiq_owner`, `kinetiq_app` từ biến môi trường của worktree. Cùng cụm Postgres
  dùng chung nên các DB khác không đổi mật khẩu, nhưng cần biết khi đổi `.env`.
- Tên quản trị lúc đầu bị lệch do shell tách khoảng trắng trong tệp bí mật; đã sửa trực tiếp trong DB dev `kinetiq_e5_perf`.
- Không dùng WebKit, xem môi trường.
- Trang `/thu-bieu-do` dùng điều kiện sẵn sàng nới lỏng, xem ghi chú bảng.

## Câu hỏi còn mở

- Nguyên nhân tải 2,1 giây: bundle, hydrat hoá hay dữ liệu? Cần đo bundle và thời gian hydrat hoá; luồng nào nhận?
- Có chấp nhận ngưỡng 2 giây đo dưới CPU chậm 4× Chromium thay cho WebKit không? Ca iPhone thật (MT-108-06) mới là bằng chứng chính.
- Số đo API này đo trên dữ liệu seed đều đặn. Dữ liệu thật có thể lớn hơn; cần đo khi có tài khoản thật.
- `GET /api/today` kéo 36 ngày (ghi trong follow-up của điều phối, khoảng 700 KB) chưa đo kích thước phản hồi trong lượt này.

## Dọn dẹp

Dừng API (PID 48637) và web (PID 48981) khi báo cáo xong; các tiến trình này do luồng này khởi động.
