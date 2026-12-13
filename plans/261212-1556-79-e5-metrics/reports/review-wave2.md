# Review đợt 2 E5: lưu Căng thẳng và Năng lượng, API Chỉ số, thư viện biểu đồ

Phạm vi: `git diff 1aeeae5..HEAD -- . ':(exclude)plans' ':(exclude)docs'` trên `feat/e5-metrics` (121 tệp,
gồm be-derived, fe-charts, be-metrics-api và `a3e9c69`). Review chỉ đọc mã. Ngoài báo cáo này, chỉ ghi một
probe vitest vào thư mục tạm của phiên, không ghi vào repo.

## Đã kiểm

| Việc | Kết quả |
|---|---|
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | Cả ba xanh. Lint còn 1 cảnh báo có từ trước ở `apps/web`. Test không có ca nào bị `skip` |
| `stress-energy:demo`, `recommend:demo`, `rls:check` | 93/93 đạt; 78 ca, 0 FAIL; đủ 18 bảng |
| RLS `derived_days` (0015) | Theo đúng mẫu 0003: ENABLE + FORCE và 4 policy. CHECK `carry`: bắt buộc ở `energy`, null ở `stress`. FK cascade |
| Cách ly API | Policy SELECT cho admin đọc mọi dòng, nên mọi truy vấn phải lọc `user_id`. Đã kiểm `screen-reads.ts`, `metric-columns.ts`, `build-trend.ts`, `derived-days.ts`, `recovery-baselines.ts`, `screen-context.ts`, `build-activity-detail.ts`: truy vấn nào cũng lọc `user_id` của phiên. `sql.raw` chỉ nhận hằng (`c${i}`, tên cột cố định) |
| `GET /api/activities/:id` | Mã sai dạng, không có, hoặc của người khác: cả ba trả cùng một 404 và cùng câu (`activities.service.ts:21-26`). Không có toạ độ. `splitSummaries` chỉ lấy các trường có trong schema |
| Luật `status` | Có ba nhánh, đều đúng như plan: `applyNeverSeen` chỉ áp cho mã nguồn G; mã T thiếu dữ liệu ra `no_data`; người chưa có dữ liệu nào ra `no_data`. Giá trị thiếu là `null` (`num`, `valuesFromRow`), không phải 0 |
| Cửa sổ Năng lượng | `derivedWindow` (`derived-compute.ts:153-164`) khớp quyết định: từ `sleep_start` D tới `sleep_start` D+1, thiếu thì 04:00 |
| Tính lại Căng thẳng P và P+1 | `stressDatesFor` khớp ngày sinh lý `[giờ dậy P, giờ dậy P+1)` trong `changed-days.ts` |
| Carry khi trống trên 24 giờ | `energySeries` đặt lại E = 50 khi `gapMin > 1440` |
| Job worker | Khoá `pg_advisory_xact_lock` theo người dùng nằm trong transaction `withUserContext`. Id job cố định `<user>:<id job điểm>`. Gửi job lỗi thì job điểm thử lại, upsert theo khoá tự nhiên. Người dùng bị xoá thì không thử lại |
| `maxRollingMean` (`a3e9c69`) | Mỗi cửa sổ được cộng lại từ đầu. `max` được kẹp để `max ≥ avg`; lập luận đúng vì mỗi cửa sổ phân hoạch đều là một cửa sổ trượt. Đã xoá `settleStressFloat` |
| Frontend | SVG `aria-hidden`; `figure` có `aria-labelledby` và câu tóm tắt `sr-only`. Khối trạng thái cao bằng phần thân. Thành phần không đọc đồng hồ: chỉ `vnNow()` có giá trị mặc định `Date.now()`, và trang server gọi nó. Không có `fetch` hay URL ngoài trong `components/charts`, `lib/metrics` |

## Phát hiện

| # | Mức | Vị trí | Vấn đề |
|---|---|---|---|
| 1 | Nên sửa | `apps/worker/src/derived/derived-store.ts:37-62`, `recompute-user-derived.ts:55-58` | Tính tiếp từ số dư của một ngày chưa đóng |
| 2 | Nên sửa | `apps/worker/src/handlers/recompute-scores.ts:31` (nơi duy nhất xếp `recompute-derived`); `derived-store.ts:148-158` | Đổi `ALGO_VERSION` để lại Năng lượng tính với Hồi phục mặc định 50 |
| 3 | Ghi nhận | `derived-store.ts:65-71`, `recompute-user-derived.ts:58` | Lượt đầu tiên đọc toàn bộ lịch sử nhịp tim trong một transaction |
| 4 | Ghi nhận | `derived-compute.ts:218-225` | Ngày có mẫu mà không chọn được nhịp thì giữ số dư nhưng không cộng khoảng thiếu |
| 5 | Ghi nhận | `build-activity-detail.ts:182-194` | Truy vấn hoạt động không lọc `source` và không sắp thứ tự trước `limit(1)` |

### Chặn

Không có.

### Nên sửa

**1. Năng lượng tính tiếp từ số dư của ngày chưa đóng, nên mất một khoảng đêm.**

- **Lỗi:** `readCarryBefore` lấy dòng `energy` gần nhất trước `energyFrom` mà không xét ngày đó đã đóng chưa.
  Ngày chưa đóng là ngày có `atBed = null`: cửa sổ bị cắt ở `dataUntil` trước giờ đi ngủ.
- **Kịch bản:**
  - Đồng bộ lúc 22:00 ngày D. Ngày D được ghi với cửa sổ cắt ở 22:00.
  - Đêm đó người dùng tháo đồng hồ để sạc, nên không có giấc ngủ và không có mẫu.
  - 07:00 D+1 đeo lại. Mẫu mới thuộc ngày sinh lý D+1, nên job có `dates = [D+1]`.
  - `begin = D+1` tính từ số dư lúc 22:00 D. Khoảng 22:00 tới 04:00 (6 giờ thiếu, rút −2/giờ) không bao
    giờ được tính. Dòng D giữ `atBed = null` mãi.
  - Ngày D chỉ được tính lại khi tình cờ có dòng khác của D đổi, ví dụ bản tổng ngày Garmin.
- **Bằng chứng:** probe gọi `computeDerived` thật, dữ liệu như kịch bản trên.

  | | Tính hai lượt (như job) | Tính lại cả D và D+1 |
  |---|---|---|
  | Số dư D (`level`, `gapMin`) | 28, 0 | 16, 360 |
  | `atBed` của D | `null` | 16 |
  | `current` của D+1 lúc 09:00 | 19 | 7 |

  Lệch 12 điểm. `gapMin` cũng sai, nên luật đặt lại khi trống trên 24 giờ có thể bỏ sót.
- **Cách sửa:** trong `readCarryBefore`, chỉ nhận dòng đã đóng, thêm điều kiện
  `(summary->>'atBed') is not null`. Dòng gần nhất chưa đóng thì lùi `begin` về ngày đó. Cách này không
  cần migration.

**2. Đổi `ALGO_VERSION` thì Năng lượng của lịch sử bị tính với Hồi phục mặc định và không được tính lại.**

- **Lỗi:** chỉ `recompute-scores` xếp `recompute-derived`; `recompute-history` thì không. Khi phiên bản đổi,
  không còn dòng `derived_days` nào của phiên bản mới.
- **Kịch bản:**
  - Job đồng bộ đầu tiên sau khi đổi phiên bản tính lại cả chuỗi từ ngày có mẫu đầu tiên.
  - `loadDerivedDataset` chỉ đọc `scores` của `ALGO_VERSION` mới. Nếu `recompute-history` chưa chạy tới các
    ngày cũ, Hồi phục và nhu cầu ngủ rơi về mặc định (`recovery ?? null` thành 50, `sleepNeed` dự phòng).
  - Kết quả được ghi lại. Các ngày trước `energyFrom` của job sau không bao giờ được tính lại.
- **Mức ảnh hưởng:** chưa xảy ra ở E5, vì phiên bản vẫn là 1.1.0.
- **Cách sửa:** chọn một trong hai:
  - lô cuối của `recompute-history` xếp `recompute-derived` từ `cursorDate` đầu;
  - ghi vào runbook đổi phiên bản rằng phải chạy `derived:recompute --from <ngày đầu>` sau khi tính lại lịch sử.

### Ghi nhận

3. **Lượt đầu tiên tính cả lịch sử.** Lượt đầu là khi chưa có số dư: deploy beta lần đầu, hoặc sau khi đổi
   phiên bản. `begin` lấy ngày có mẫu đầu tiên, không có giới hạn dưới. `loadDerivedDataset` đọc mọi
   `hr_samples` từ ngày đó vào bộ nhớ trong một transaction, hạn 600 giây và không có heartbeat. Với 84 ngày
   thật thì ổn. Cần đo với tài khoản nhiều tháng ở đợt 4 (perf).
4. **Ngày có mẫu nhưng không chọn được nhịp nghỉ hoặc HRmax.** Số dư giữ nguyên, nhưng khoảng 24 giờ đó không
   cộng vào `gapMin` và không rút −2/giờ. Comment đã ghi ý này. Hiếm gặp, vì cần cả hồ sơ lẫn nền 28 ngày cùng
   thiếu.
5. **Tra hoạt động theo mã.** `buildActivityDetail` lọc theo `user_id` và `source_activity_id`, nhưng không lọc
   `source` và không `orderBy` trước `limit(1)`. Hiện chỉ có nguồn Garmin nên chưa lỗi. Khi có nguồn thứ hai
   thì cần thêm `eq(activities.source, …)`.

## Đề xuất cho đợt 3

- Sửa phát hiện 1 trước khi `be-today-spikes` dựa vào `energy.atWake` và `atBed`. Chỗ sửa thuộc `be-derived`,
  khoảng 5 dòng.
- Ghi phát hiện 2 vào việc còn mở của E5, hoặc thêm vào runbook đổi phiên bản.
- Spike #232 chạy `derived:recompute` trọn khoảng trong một lượt, nên không bị phát hiện 1 ảnh hưởng.

## Câu hỏi còn mở

Không có.
