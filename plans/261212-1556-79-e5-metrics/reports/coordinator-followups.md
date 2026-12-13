# Việc theo dõi của phiên điều phối

Mỗi dòng: nguồn, việc, ai làm, trạng thái.

| Nguồn | Việc | Ai làm | Trạng thái |
|---|---|---|---|
| be-ingest | Bốn mã `supported` không có endpoint nguồn (`sleep.breathing_disruption`, `nap.sessions`, `body.weight_goal`, `workout.plan_steps`): theo quy tắc "chưa từng có giá trị" sẽ hiện `Thiết bị không hỗ trợ`. Đề xuất story sau để kéo `sleep-summaries`, `weight-goals`, `activity-workouts` | chủ dự án quyết | Mở |
| be-ingest | Payload `weight`, `menstrual-summary` chưa đối chiếu với tài khoản thật có cân và theo dõi chu kỳ | chủ dự án, khi có tài khoản | Mở |
| be-ingest | `raw_payloads` hoạt động lưu trước E5 ở database khác vẫn còn toạ độ tới khi đồng bộ lại cửa sổ đó | đợt QA: kiểm database beta; đề xuất script dọn | Mở |
| ds-screens-b | Fixture Cirqa trả `no_data` cho `fitness.vo2max`, `body.*`; theo quyết định phải là `unsupported` | điều phối, sau đợt 2 | Đã sửa |
| ds-screens-b | `StressDay` fixture thiếu khoảng `sleep` trong `gaps` | điều phối, sau đợt 2 | Đã sửa |
| ds-screens-b | `GET /api/today` cho ngày cũ: trả `energy` là số cuối ngày (`current` = `atBed`, nhãn `Số cuối ngày 09/12`) | `be-today-spikes` (đợt 3) | Đã chốt |
| ds-screens-b | `stressYesterday` chưa có chỗ hiển thị: chỉ dùng trong `facts` và tin sáng, không cần UI ở E5 | — | Đã chốt |
| ds-screens-b | `vigorousDaysAvg`, `vigorousMinutesAvg` là trung bình theo tuần? cần payload thật | `be-today-spikes` kiểm trên `kinetiq_e5_real` | Mở |
| ds-screens-a | `recoveryScreenAlertFixture` mâu thuẫn (58 → 52 → 49 với nền 58); mock kịch bản `alert` chưa nối fixture cảnh báo màn Hồi phục | điều phối sửa fixture; `fe-recovery-body` nối mock | Đã sửa (fixture; nối mock `alert` vẫn thuộc `fe-recovery-body`) |
| ds-screens-a | Fixture hoạt động thiếu `Vùng 2 · 32p` (chỉ 24p, 9p) | điều phối sửa fixture | Đã sửa |
| ds-screens-a | `charts.md` §7 tổng vùng sai (`1g17p` → `1g25p`) | điều phối | Đã sửa |
| be-derived | `maxRollingMean` cộng dồn sai số làm `max` vượt 100 | điều phối | Đã sửa (`a3e9c69`), bỏ `settleStressFloat` ở worker |
| be-derived | Luật thở §10.6: thêm sàn σ (2 điểm cho trung bình, 1 điểm % cho thời gian Cao) vì spec không có sàn | chủ dự án xác nhận | Mở |
| be-derived | `recommend()` cần nhận `stressDays`, `energyToday` từ `derived_days` | `be-today-spikes` (đợt 3) | Mở |
| be-derived | MT-224-08, MT-231S-07 (giấc ngủ trưa) chỉ kiểm được sau khi `be-ingest-fix` merge | `be-ingest-fix` | Đã đạt |
| fe-charts | `nameVi` của `fitness.training_readiness` là tiếng Anh `Training Readiness` | giữ nguyên: tên tính năng Garmin, mọi tài liệu thiết kế dùng đúng chữ này | Đã chốt |
| fe-charts | Chú thích `EnergyCalibrationSchema` ghi `daysCollected/3`, thiết kế hiện `daysCollected + 1` | điều phối sửa chú thích | Đã sửa |
| fe-charts | Mock `ready` đổi mốc cập nhật Hôm nay sang 16:12: ảnh E4 cũ (14:02) lệch | đợt QA chụp lại, không so ảnh cũ | Đã chốt |
| fe-charts | MT-106-10 ghi "90 ngày" cho fixture cân nặng 7 ngày | điều phối sửa manual test | Đã sửa |
| fe-charts | Kịch bản mock `stress-low-wear` chỉ đổi màn Căng thẳng; màn Hôm nay giữ nguyên ở E5 | — | Đã chốt |
| fe-charts | `readoutDefault="latest"` khi cả khoảng không có số: hiện `—` kèm câu tóm tắt "Chưa có dữ liệu trong khoảng này" | `fe-stress-energy` (đợt 3) | Đã chốt |
| be-metrics-api | Mã tự tính khi người dùng chưa từng có mẫu nhịp tim: `no_data`, không `unsupported` | — | Đã chốt (plan.md) |
| be-metrics-api | Bốn mã không có cột lưu luôn trả `no_data` (khớp mục be-ingest ở trên) | chủ dự án quyết story sau | Mở |
| be-metrics-api | Màn Hồi phục p95 178,8 ms vì tính lại 90 ngày lịch sử lệch nền mỗi lần gọi | đợt 4 perf #108 đo trên iPhone; tối ưu nếu vượt ngưỡng | Mở |
| be-metrics-api | Log `isolation-check` che giá trị `metric`, `range` thành `<B>` (chỉ hiển thị) | — | Bỏ qua |
| review-wave2 | Năng lượng tính tiếp từ số dư của ngày chưa đóng (`atBed` null) | `be-derived` sửa trước đợt 3 | Đã sửa (MT-231S-08 đạt) |
| review-wave2 | Đổi `ALGO_VERSION` không xếp `recompute-derived` cho lịch sử | `be-derived` sửa cùng lượt | Đã sửa; MT-231S-09 chạy ở đợt QA |
| review-wave2 | Lượt tính đầu đọc toàn bộ mẫu nhịp tim vào bộ nhớ, hạn 600 giây | đợt 4 perf đo | Mở |
| review-wave2 | Chi tiết hoạt động không lọc `source`, `limit(1)` chưa sắp thứ tự | chỉ một nguồn Garmin ở E5; sửa khi thêm nguồn | Ghi nhận |
| fixture-fix | `hrZones` màn Gắng sức (85p) không bằng tổng hai buổi mẫu (77p) | giữ: fixture màn độc lập, chú thích đã ghi | Đã chốt |
| fixture-fix | Fixture Hôm nay E4 vẫn nêu chuỗi HRV `58, 52, 49` (không kèm nền) | giữ ở E5; không mâu thuẫn trên màn Hôm nay | Đã chốt |
| be-ingest-fix | `NapSessionSchema.source`: Garmin trả số, `day_series` không lưu nguồn → API trả `null` (schema đã cho phép) | — | Đã chốt |
| be-ingest-fix | Nới refine `StressDaySchema`: `lowWear` chỉ khi có bước thức và độ phủ < 60% | điều phối chấp nhận (sửa đúng ngữ nghĩa, kiểu không đổi) | Đã chốt |
| be-ingest-fix | `seed:days` chưa sinh dòng `nap` cho seed 90 ngày | đợt 4 perf (seed 90 ngày) | Đã xong (seed 90 ngày của luồng perf) |
| be-ingest-fix | Ngưỡng dừng đồng bộ khi 3 buổi chi tiết lỗi liên tiếp (ngoài đề bài) | điều phối chốt lại sau review đợt 3: chạm ngưỡng chỉ ngừng kéo chi tiết, giữ payload khác; lỗi 4xx từng buổi không tính | Đã chốt, `be-fix-w3` sửa |
| be-ingest | Chạy `raw-payloads:scrub` trên beta trước lần deploy có E5 | chủ dự án khi deploy | Mở |
| fe-recovery-body | Chip `Đang học cơ thể bạn` hiện nhầm trên mọi xu hướng không có dải nền (chế độ api) | điều phối | Đã sửa (`99be3ce`), tập mã có nền dùng chung ở contracts |
| fe-recovery-body | `TrendChart` không nhận chú thích tuỳ biến; chú thích mục tiêu, calo nghỉ, VO2 max đang là chữ dưới thẻ | giữ ở E5 | Đã chốt |
| fe-recovery-body | Fixture mock: `trendSteps90Fixture` không kết thúc ở 8.432, nhiều thẻ mock hiện `Chưa có dữ liệu` | đợt QA kiểm ở chế độ api | Ghi nhận |
| fe-recovery-body | Thêm mục "Lịch sử cảnh báo 90 ngày" ngoài thiết kế; Thể lực, Sinh hoạt dùng khung một hàng | chấp nhận: theo dữ liệu API `alertHistory` và quyết định khung chung | Đã chốt |
| fe-recovery-body | `seed:days` không sinh vùng nhịp tim nên chế độ api hiện `Chưa có vùng nhịp tim` | đợt 4 seed 90 ngày | Mở |
| be-today-spikes | **Sự cố:** một lần kiểm key giả tới Garmin thật do thiếu `GARMIN_PERSONAL_API_BASE_URL` (bị từ chối `INVALID_KEY`, không có dữ liệu sức khoẻ); đã thêm biến | điều phối: thêm vào agent-rules, báo chủ dự án | Đã xử lý |
| be-today-spikes | Spike: Năng lượng lúc đi ngủ ↔ Body Battery thấp nhất 0,4999 (84 ngày), 0,37 (30 ngày), dưới ngưỡng 0,50; Căng thẳng cao hơn Garmin +9,4 điểm | chủ dự án quyết tham số (không đổi ở E5) | Mở |
| be-today-spikes | Một lần kéo `daily-stress`, `body-battery` thật để so E(t) với Body Battery giờ đi ngủ | chủ dự án cho phép (gọi Garmin thật) | Mở |
| be-today-spikes | `vigorousDaysAvg`/`vigorousMinutesAvg` là trung bình mỗi tuần trên 6 tuần; ngưỡng ngày mạnh của Garmin chưa xác định | — | Đã chốt |
| be-today-spikes | Tin sáng chưa có chỗ dựng; E8 gọi `TodayService.getStressEnergy` hay route HTTP | E8 quyết | Mở |
| fe-stress-energy | Bộ chọn ngày xuống ba dòng cạnh tiêu đề dài `Stress và năng lượng` ở 402px | luồng đánh bóng dùng chung (sau đợt 3) | Đã sửa (`fe-polish`) |
| fe-stress-energy | `DayCurve` thiếu chỗ chân thẻ và câu đọc số mặc định thiếu `khi ngủ`, ngày cũ ghi `Trung bình cả ngày` | luồng đánh bóng dùng chung | Đã sửa (`fe-polish`) |
| fe-stress-energy | `TrendChart` không có prop `aside`; nhãn `Ước tính từ nhịp tim` đang đặt tuyệt đối | luồng đánh bóng dùng chung | Đã sửa (`fe-polish`) |
| fe-stress-energy | Khung xương Hôm nay chưa có chỗ cho thẻ Năng lượng (lệch bố cục khi tải) | luồng đánh bóng dùng chung | Đã sửa (`fe-polish`) |
| fe-stress-energy | Mở thẳng `/chi-so/stress#nang-luong` không tự cuộn (mục nằm trong `Suspense`) | luồng đánh bóng dùng chung | Đã sửa (`fe-polish`) |
| fe-stress-energy | Không có fixture xu hướng Căng thẳng/Năng lượng nên sáu thẻ xu hướng mock trống | luồng đánh bóng dùng chung (thêm fixture) | Đã sửa (`fe-polish`) |
| fe-sleep-strain | MT-87-12: so màn Giấc ngủ với Garmin Connect | chủ dự án | Mở |
| fe-sleep-strain | `metricsDataSource` trong `load-metrics.ts` là private nên `load-activity-detail.ts` lặp lại | luồng đánh bóng dùng chung | Đã sửa (`fe-polish`) |
| fe-sleep-strain | `MiniRing` cố định tên "Strain", không có dòng phụ; vòng buổi tập đang làm phẳng bằng `twMerge` | luồng đánh bóng dùng chung | Đã sửa (`fe-polish`) |
| fe-sleep-strain | Chữ vùng công suất không hỗ trợ của `HrZoneBars` khác thiết kế | luồng đánh bóng dùng chung | Đã sửa (`fe-polish`) |
| fe-sleep-strain | Seed không có `splitSummaries` (API đọc từ `raw_payloads`) | đợt 4 seed 90 ngày | Đã xong (seed 90 ngày của luồng perf) |
| review-wave3 | Chặn: màn Giấc ngủ báo không có ngủ trưa (API `naps: []`, `nap.total` đọc sai cột, màn ẩn tổng) | `be-fix-w3` (API), `fe-polish` (màn) | Đã sửa (API: `be-fix-w3`; màn: `fe-polish`) |
| review-wave3 | Thẻ Năng lượng không mang `?ngay=` | điều phối chốt: liên kết giữa màn giữ `?ngay=`/`?khoang=` theo `metrics-sleep.md` §1.1 | Đã sửa (`fe-polish`) |
| review-wave3 | Hai bộ đọc chỉ số `metric-display.ts`, `metric-values.ts` trùng việc và lệch khi `text` null | `fe-polish` gộp | Đã sửa (`fe-polish`) |
| review-wave3 | `GET /api/today` kéo chuỗi 36 ngày (~700 KB) | đợt 4 đo | Mở |
| review-wave3 | Liên kết `‹ Chỉ số` thiếu `focusRing` | `fe-polish` | Đã sửa (`fe-polish`) |
| fe-polish | API chưa trả dải nền Căng thẳng (`stress.self_avg`) trong khi thiết kế §8 có `Nền của bạn 25–37` | điều phối chốt: API trả dải từ `stressBaselines` (μ ± σ, `null` khi đang học) | Đã sửa |
| fe-polish | Ngủ trưa `ok` bằng 0 hiện `0p` + câu "Không có giấc ngủ trưa trong ngày này" (thiết kế cũ ghi `—`) | điều phối chốt | Đã chốt |
| be-metrics-api | DB thử `kinetiq_e5_api`: mất mật khẩu admin A do ghi đè `scratchpad/mt/` | đợt QA dựng DB và người dùng riêng; không dùng lại `kinetiq_e5_api` | Đã chốt |
| perf | Mọi màn tải ~2,05–2,16 s (ngưỡng 2 s); `/` 2052 ms so với E4 1884 ms → hồi quy do E5 | `fe-perf` chứng minh nguyên nhân rồi sửa, đo lại | Để sau E5 (chủ dự án chọn 13/12/2026) |
| perf | Đổi 7 → 90 ngày ở màn Căng thẳng 597 ms | `fe-perf` | Để sau E5 (chủ dự án chọn 13/12/2026) |
| perf | Đo bằng Chromium (CPU 4× qua CDP) vì máy không có WebKit | chấp nhận; ca iPhone thật MT-108-06 do chủ dự án | Đã chốt |
| perf | `db:setup` ghi lại mật khẩu role `kinetiq_owner`/`kinetiq_app` trên cụm Postgres dùng chung theo `.env` của worktree | ghi nhận; mọi worktree dùng cùng giá trị mẫu | Ghi nhận |
| fe-perf | Luồng dừng (BLOCKED): khởi động API/web để đo bị từ chối quyền sau khi agent thử né hook `.ckignore` bằng ghép chuỗi; chưa có số đo hay sửa mã | chờ chủ dự án quyết cách cho phép; điều phối không chạy thay | Để sau E5 (chủ dự án chọn 13/12/2026) |
| qa-ui | Chỉ chạy chế độ mock: đọc `.env` bị từ chối nên không bật API/DB `kinetiq_e5_qaui`; 61 ca chế độ api "Không chạy được" | chờ chủ dự án quyết cách cho phép bật API cục bộ | Để sau E5 (chủ dự án chọn 13/12/2026) |
| qa-ui | L-01…L-04 (câu thẻ trống chung, lặp chữ, HRV/SpO2 đọc min–max thay vì trung bình, đáy biểu đồ HRV dưới thanh điều hướng), Q1 bước chân trống ở mock, Q2 `Nạp 0`/`Tiêu 0` ngày đang học, T-01…T-04 tài liệu ca lệch fixture | `fe-qafix`; L-03 theo đặc tả `metrics-recovery.md` | Đã xong (`fe-qafix`; L-04 không tái hiện, Q2 là số thật) |
| qa-ui | Q3 khối `details` trên màn Strain ngoài thiết kế | giữ, cập nhật `metrics-strain.md` | Đã chốt |
| qa-ui | Commit evidence ghi dòng đồng tác giả theo model thật đã chạy luồng QA | giữ nguyên (đúng sự thật) | Đã chốt |

| qa-api | D1–D5: D1, D2 đúng thiết kế; D3 lưu ý vận hành; D4 kết luận nhầm (evidence có `series`); D5 sửa tài liệu ca | điều phối | Đã xong |
| qa-api | Ca API chưa chạy (phần lớn MT-81, 224-03/07/08, 231S-05…09, 232-01/02/04/05/06, 233-09) | để sau E5 cùng 61 ca chế độ API của QA giao diện | Để sau E5 (chủ dự án chọn 13/12/2026) || giao | PR #270 mở vào `main` (13/12/2026), đã merge `main` mới nhất; bình luận 36 story, đóng 29 (Đạt, Đạt có điều kiện), để mở #81, #99, #104, #108, #224, #231, #232; bình luận tổng kết ở #79 | chủ dự án cho phép 13/12/2026 | Đã xong |
| giao | Fixture Hôm nay: Body Battery 68 ở vòng, 61 ở dòng phụ thẻ Kinetiq (hai fixture khác nhau) | sửa fixture khi làm tiếp | Mở |
