# Manual test #108: hiệu năng màn Chỉ số với 90 ngày

Luồng `perf` trong [phase-04](../phase-04-performance.md); báo cáo [perf-report.md](../reports/perf-report.md);
số đo [evidence/108/metrics-screens.json](../evidence/108/metrics-screens.json) và
[evidence/108/explain-analyze.txt](../evidence/108/explain-analyze.txt). Script đo:
[tools/perf/metrics-screens.mjs](../../../../tools/perf/metrics-screens.mjs).

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng 5433, database **`kinetiq_e5_perf`**; API cổng **4951**; web cổng **4952**.
  `apps/api/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4957` (garmin-fake không cần cho ca này vì dữ liệu
  là seed) và `KINETIQ_RATE_LIMIT_PER_MIN=100000` chỉ cho ca p95.
- Dữ liệu: người dùng quản trị `perf.admin@kinetiq.local` (mật khẩu trong tệp tạm quyền 600 ngoài repo, không ghi
  vào tệp này). Seed 90 ngày kết thúc 12/12/2026:

```sh
pnpm --filter @kinetiq/db seed:days -- --email perf.admin@kinetiq.local --days 90 --seed 7 --end 2026-12-12
pnpm --filter @kinetiq/worker derived:recompute -- --user <id> --from 2026-09-14
pnpm build
pnpm --filter @kinetiq/api start        # cổng 4951
pnpm --filter @kinetiq/web exec next start -p 4952
```

- Kiểm cổng trước khi chạy: `lsof -ti :4951 -sTCP:LISTEN`, `lsof -ti :4952 -sTCP:LISTEN`. Cổng bận thì dừng đúng tiến trình
  cũ, không đổi cổng.

## Ca kiểm (trên trình duyệt giả lập)

| Mã | AC | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-108-01 | Mỗi màn tải dưới 2 giây (giả lập) | `node tools/perf/metrics-screens.mjs ... --runs 3`, đọc `screens[].readyMs` | Mọi màn `readyMs` dưới 2000 ms. Kết quả thực tế: **không đạt**, 2050–2159 ms (xem báo cáo) |
| MT-108-02 | Đổi khoảng 7 → 90 ngày | Mở `/chi-so/strain?khoang=7`, chọn `90 ngày` trong nhóm radio | URL có `khoang=90`, biểu đồ vẽ lại; `rangeSwitch7to90Ms` kết quả 300 ms, Căng thẳng 597 ms |
| MT-108-03 | Không khung hình nào dài hơn 50 ms khi chạm và kéo | Chạm cột và kéo trên biểu đồ 90 ngày ở `/chi-so/giac-ngu` | `tapMaxGapMs`, `dragMaxGapMs` dưới 50 ms (đo 16,8 ms) |
| MT-108-04 | API p95 dưới 500 ms với 90 ngày | `metrics-screens.mjs` phần `api`, 100 request đồng thời 10 | Mọi route `p95Ms` dưới 500; không có phản hồi non-2xx |
| MT-108-05 | Ảnh 402×874 màn 90 ngày | Xem `evidence/108/*.png` | Ảnh có đủ nội dung, không lệch bố cục ở 402 px |
| MT-108-06 | Ca iPhone thật (chủ dự án chạy) | Xem mục dưới | Ghi số đo và ảnh ở bảng dưới |

### MT-108-06: iPhone thật (chủ dự án)

Trên iPhone thật, kết nối Wi-Fi hoặc 4G thực, mở `http://<IP máy Mac>:4952` (web chạy bản `start`, cần
`KINETIQ_WEB_ORIGIN` trỏ đúng và đăng nhập `perf.admin@kinetiq.local`). Với mỗi màn trong bảng sau, đo bằng đồng hồ
hoặc Safari Web Inspector:

| Màn | Thời gian tới khi biểu đồ 90 ngày hiện đủ (giây) | Ghi chú |
|---|---|---|
| `/` | | |
| `/chi-so/giac-ngu`, `/chi-so/strain`, `/chi-so/hoi-phuc` | | |
| `/chi-so/stress`, `/chi-so/the-luc`, `/chi-so/sinh-hoat` | | |
| `/chi-so/hoat-dong/seed-7-2026-12-12` | | |

Ghi kết quả thực tế vào bảng và đánh dấu đạt hay không so với 2 giây.

## Kết quả mong đợi tổng

- MT-108-01 và MT-108-03 là ca quyết định việc luồng này đạt hay không. Số đo giả lập hiện **không đạt** ngưỡng tải 2 giây
  (xem [perf-report.md](../reports/perf-report.md)).
