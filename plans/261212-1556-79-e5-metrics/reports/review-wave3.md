# Review đợt 3 E5: sửa nạp dữ liệu, sửa Năng lượng, khung và các màn Chỉ số, Hôm nay

Phạm vi: `git diff a60925d..HEAD -- . ':(exclude)plans' ':(exclude)docs'` trên `feat/e5-metrics` (175 tệp: be-ingest-fix,
sửa của be-derived, fe-frame, fe-sleep-strain, fe-recovery-body, fe-stress-energy, be-today-spikes, `99be3ce`). Chỉ đọc mã.
Probe và tệp tạm nằm ở thư mục tạm của phiên (`scratchpad/review3/`), không ghi vào repo. Không báo lại các mục đã có
trong [coordinator-followups.md](./coordinator-followups.md).

## Đã kiểm

| Việc | Kết quả |
|---|---|
| `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `rls:check` | Cả năm đều xanh. Lint còn 1 cảnh báo có từ trước (`garmin-key-form.tsx`). Build không đổi tệp nào đang được theo dõi. RLS đủ 18 bảng |
| Toạ độ trong bản thô | Đã quét payload thật `data/spike/owner/*`. Toạ độ chỉ có trong `activity-detail` và `activities-search`, ở các khoá `start/endLatitude`, `start/endLongitude`, `locationName`, `activityImages[].latitude/longitude`. `LOCATION_KEYS` phủ hết các khoá này. `sleep-summaries` không có trường vị trí |
| `raw-payloads:scrub` | Dùng đúng `stripLocationFields` của adapter. Tính lại hash bằng `canonicalHash`. Ghi dữ liệu trong ngữ cảnh `member` của chính chủ dòng. Nếu chạy lại, so sánh `canonicalJson` cho 0 dòng đổi. Log không in payload hay mã người dùng |
| Lọc `user_id` ở truy vấn mới | `readDerivedDays`, `readBodyBatteryLatest`, `napIntervals`/`loadDerivedDataset` (`own()`), `readKnownActivityDetailIds` đều lọc theo người. `getStressEnergy` không có route HTTP và chỉ đọc trong `withUserContext` của phiên |
| Ngủ trưa: phút tính từ 00:00 giờ VN, giấc qua nửa đêm | `napIntervals` (sources) và `napIntervals` (worker) dùng cùng một mốc 00:00 giờ VN của `metricDate`. Giấc 23:50 → 00:20 ra `[1430, 1460]` và vẫn nằm trong giới hạn 2880. `changed-days` khoá `day_series` theo `ngày|kind`, nên khi giấc trưa về muộn thì vẫn xếp tính lại |
| `readCarryBefore` chỉ nhận dòng đã đóng | Đúng. Lượt tính lùi về ngày chưa đóng và tính lại Căng thẳng của các ngày đó (`reopened`) |
| Job `full` sau `recompute-history` | Lô cuối luôn có `dates` khác rỗng (`historyBatch`). Id job cố định `<user>:<id job lịch sử>`. Chỉ xếp khi phiên bản là `ALGO_VERSION` |
| Refine `lowWear` nới ra | Trên `kinetiq_e5_today`, `_derived`, `_fese` có 0 dòng cũ bị refine mới loại |
| `?ngay=`/`?khoang=` | Cả 7 trang Chỉ số gọi `resolveScreenParams` trước khi tải dữ liệu. Đồng hồ chỉ được đọc ở trang server. Cả diff chỉ có một client component (`activity-error.tsx`) và nó không đọc giờ. Không có `fetch` hay URL ngoài trong `apps/web` của diff |
| Ngày cũ trên Hôm nay | `buildTodayEnergy` dùng `atBed ?? current` khi ngày xem khác hôm nay. Nhãn `Số cuối ngày dd/mm` khớp `today-screen.md` mục 10 |
| Hiệu năng `stressDays` 35 ngày | EXPLAIN trên `kinetiq_e5_today`: 0,57 ms. Parse schema 72 dòng: 5,5 ms mỗi yêu cầu. Lượng jsonb kéo về khoảng 700 KB mỗi lần gọi `GET /api/today` (xem phát hiện 5) |
| `99be3ce` | `TREND_BASELINE_KEYS` là nguồn chung cho API và biểu đồ; logic đúng |

## Phát hiện

| # | Mức | Vị trí | Vấn đề | Cách sửa đề xuất |
|---|---|---|---|---|
| 1 | **Chặn** | `apps/web/src/components/metrics/sleep/sleep-naps.tsx:14,24,28`; `apps/api/src/metrics/build-sleep-recovery.ts:66`; `apps/api/src/metrics/metric-columns.ts:52` | Màn Giấc ngủ (chế độ api) báo `Không có giấc ngủ trưa trong ngày này` cho ngày **có** ngủ trưa | Xem dưới |
| 2 | Nên sửa | `packages/sources/src/garmin/personal-api-adapter.ts:334-352` | Ba buổi tập lỗi vĩnh viễn liền nhau (403 hoặc JSON hỏng) làm cả lần đồng bộ thất bại, mọi lần sau cũng vậy | Xem dưới |
| 3 | Ghi nhận | `apps/web/src/components/today/energy-card.tsx:16,102` | Đang xem ngày 09/12 trên Hôm nay, chạm thẻ Năng lượng lại mở màn Stress của **hôm nay** (mất `?ngay=`) | Dựng href bằng `screenHref("/chi-so/stress", { date, today })` + `#nang-luong`. Thiết kế (`today-screen.md` mục 10) ghi href cố định, nên cần DS xác nhận |
| 4 | Ghi nhận | `apps/web/src/lib/metrics/metric-display.ts` và `metric-values.ts` | Hai bộ đọc `MetricValue` làm cùng một việc, do hai luồng viết song song. Mỗi bộ có hằng `NO_DATA_TEXT`/`UNSUPPORTED_TEXT` riêng. Ngữ nghĩa lệch nhau: mã nhãn có `text` null thì `viewMetric` cho `no_data`, còn `displayMetric` cho `ok` kèm chữ `Chưa có bản dịch` | Luồng đánh bóng chung gộp lại làm một bộ (giữ `viewMetric`) |
| 5 | Ghi nhận | `apps/api/src/today/today-derived.ts:72` | Mỗi lần gọi `GET /api/today` đọc đủ `series` 2 phút của 36 ngày (khoảng 700 KB jsonb, 5,5 ms parse), trong khi luật thở §10.6 chỉ cần chuỗi của 7 ngày gần nhất; 28 ngày nền chỉ cần `avg` và `durations` | Đợt 4 perf đo trên seed 90 ngày. Nếu cần thì chọn `series` chỉ cho 7 ngày cuối |
| 6 | Ghi nhận | `apps/web/src/components/metrics/frame/metrics-screen-frame.tsx:33` | Liên kết `‹ Chỉ số` thiếu `focusRing`, còn hai nút `‹` `›` bên cạnh thì có | Thêm `focusRing` |

### Chặn

**1. Ngủ trưa bị báo là không có, dù dữ liệu đã lưu.**

- **Nguyên nhân 1:** API luôn trả `naps: []`. Chú thích ở `build-sleep-recovery.ts:65` vẫn ghi "Gói Personal chưa có endpoint
  liệt kê từng giấc ngủ trưa", trong khi luồng be-ingest-fix đã lưu từng giấc vào `day_series` với `kind = 'nap'`.
- **Nguyên nhân 2:** `nap.total` chỉ đọc `daily_metrics.nap_seconds`. Theo `health.ts:259-263`, cột này **null ở mọi ngày có giấc
  ngủ chính**: ngủ trưa của những ngày đó nằm ở `sleeps.nap_seconds`, và `SLEEP_COLUMNS` không đọc cột này. Lỗi này có từ đợt 2,
  nhưng review đợt 2 chưa nêu và followups cũng chưa ghi.
- **Nguyên nhân 3:** `SleepNaps` ẩn cả tổng khi danh sách rỗng (`total.status === "ok" && !empty`). Thẻ rơi vào nhánh câu `Không có giấc
  ngủ trưa trong ngày này.`
- **Bằng chứng:** chạy SQL trên `kinetiq_e5_today` (dữ liệu từ garmin-fake):

  ```text
  metric_date | day_series nap      | sleeps.nap_seconds | daily_metrics.nap_seconds
  2026-10-17  | [[924, 988]]        | 3840               | (null)
  2026-10-23  | [[850, 881]]        | 1860               | (null)
  2026-10-25  | [[682,718],[814,892]] | 6840             | (null)
  ```

  Ngày 17/10 có một giấc 15:24–16:28, nhưng API trả `nap.total` là `no_data` và `naps: []`, nên màn hiện `—` kèm câu "không có giấc ngủ
  trưa". Mỗi ngày có ngủ trưa mà có giấc ngủ chính đều sai, tức gần như mọi ngày.
- **Cách sửa:**
  1. `buildSleepScreen` đọc `day_series` `nap` của ngày và đổi `[phút đầu, phút cuối]` thành `{ startAt, endAt, durationMin, source:
     null }`. Dùng mốc 00:00 giờ VN theo cùng cách với `instantAt`.
  2. `nap.total` lấy `sleeps.nap_seconds ?? daily_metrics.nap_seconds`.
  3. `SleepNaps` hiện tổng khi `total.status === "ok"`, kể cả khi danh sách rỗng.

  File thuộc be-metrics-api và fe-sleep-strain. Phiên điều phối giao cho một luồng sửa trước đợt 4: đợt 4 seed và đo màn Giấc ngủ,
  đợt 5 QA chụp màn này.

### Nên sửa

**2. Ngưỡng 3 lỗi liên tiếp coi lỗi riêng, vĩnh viễn của một buổi là "nguồn sập", và vứt bỏ cả lần kéo.**

- **Kịch bản:** cửa sổ đồng bộ có ba buổi tập liền nhau mà chi tiết luôn trả 403. Theo chú thích của chính adapter, đó là trường hợp
  "buổi riêng tư". JSON hỏng cũng cho kết quả như vậy.
  - Buổi thứ ba làm `fetchWindow` ném `UPSTREAM_UNAVAILABLE`.
  - Mọi payload đã kéo của lần đó bị bỏ: ngủ, nhịp tim, stress, các buổi khác.
  - Hai buổi lỗi trước đó cũng không có bản thô, nên lần sau lặp lại đúng như vậy.
  - Đồng bộ thường kỳ không nạp được gì cho tới khi ba buổi rời cửa sổ 3 ngày.
  - Lấp lịch sử thì kẹt hẳn ở khúc đó. Mỗi lần pg-boss thử lại tốn khoảng 154 lời gọi Garmin (khoảng 12 phút với độ trễ thật).
- **Probe:** gọi adapter thật với một `fetch` giả trả 403 cho buổi 1003, 1002, 1001. Lệnh chạy từ `apps/worker` bằng
  `node --input-type=module`, xem script ở thư mục tạm. Kết quả:

  ```text
  THROWN UPSTREAM_UNAVAILABLE | skipped before throw [1003, 1002] | detail calls 4 | total calls 22
  ```

  21 payload của các endpoint khác bị bỏ.
- **Bằng chứng mới so với quyết định "ngưỡng 3 lỗi liên tiếp" (đã chốt):** ngưỡng này vẫn hợp lý khi nguồn sập tạm thời. Vấn đề là
  hai điểm. (a) Lỗi 4xx của một buổi là lỗi vĩnh viễn. (b) Chạm ngưỡng thì ném cả lần kéo, thay vì chỉ dừng kéo chi tiết.
- **Cách sửa:** giữ ngưỡng 3 lỗi. Khi chạm ngưỡng thì `break` vòng chi tiết: gọi `onActivityDetailSkipped` cho các buổi còn lại (hoặc
  đếm gộp) và trả về các payload đã kéo, không ném lỗi. Có thể thêm: không tính 4xx vào bộ đếm. Lỗi key và 429 vẫn ném như hiện tại.
  Không đổi số lời gọi khi nguồn sập: vẫn dừng sau 3 lỗi.

## Kết luận

Có 1 lỗi chặn (#1, chỉ hiển thị, không ảnh hưởng dữ liệu hay công thức; Căng thẳng và Năng lượng đã đọc giấc trưa đúng) và 1 mục nên
sửa (#2, khả năng chịu lỗi của đồng bộ). Không có lỗi bảo mật hay rò dữ liệu giữa người dùng. Đợt 4 mở được sau khi sửa #1.
