---
title: "E5: Chỉ số chi tiết và xu hướng"
description: "36 story của Epic #79: chuẩn hoá trường Garmin còn lại, metric_catalog, API theo màn và getTrend, thư viện biểu đồ, sáu màn Chỉ số, chi tiết hoạt động, Căng thẳng và Năng lượng tự tính."
status: in-progress
priority: P1
effort: "6 đợt agent"
issue: 79
branch: feat/e5-metrics
tags: [backend, frontend, design, database, scoring]
blockedBy: []
blocks: []
created: 2026-12-12
---

# E5: Chỉ số chi tiết và xu hướng

Epic [#79](https://github.com/thientrinhcoder/Kinetiq/issues/79) có 8 feature và 36 story (đính chính 13/12/2026: GitHub có 36 story dưới 8 feature; con số 38 ban đầu là đếm sai). Chỉ #106 và #107 là P0. Phân tích số story, ưu tiên, phụ thuộc:
[báo cáo PM](../reports/pm-261212-1556-e5-metrics-story-order.md).

Quyết định gốc: [kế hoạch tổng](../261114-1052-family-health-tracker/plan.md),
[phase 3 Chỉ số](../261114-1052-family-health-tracker/phase-03-metrics-and-trends.md),
[backlog](../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md) (tiêu chí chấp nhận chung
DS/FE, "F5.6 chặn mọi màn E5"), [đặc tả công thức](../../docs/health-metrics-formula-spec.md) §2.2, §9,
§10.6, §12.3, §16, §17, [danh mục dữ liệu Garmin](../../docs/garmin-connect-data-catalog.md) (§11 các
trường gói Personal không có), [plan E4](../261211-2118-70-e4-today/plan.md) (quy ước worktree, test case,
manual test, evidence), [design guidelines](../../docs/design-guidelines.md).

## Hợp đồng

- **Outcome:** nhánh `feat/e5-metrics` (cắt từ `origin/main` `2d08d01`) có đủ 36 story. Sync Garmin kéo
  thêm các endpoint còn thiếu của danh mục mục 4–9, lưu vào bảng chuẩn hoá có RLS, lấp lịch sử từ
  `raw_payloads`. `METRIC_CATALOG` là nguồn tên, đơn vị, nguồn, thiết bị duy nhất cho giao diện và trợ lý.
  API theo màn `GET /api/metrics/:screen?date=`, `GET /api/metrics/trend?metric=&range=7|30|90&end=`,
  `GET /api/activities/:id`; trường thiếu trả `status: "unsupported"` hoặc `"no_data"`, không bỏ vắng.
  Tab **Chỉ số** có sáu màn (Giấc ngủ, Strain, Hồi phục, Stress và năng lượng, Thể lực, Sinh hoạt và
  cơ thể) và chi tiết hoạt động, dùng thư viện biểu đồ SVG chung, mỗi chỉ số có xu hướng 7/30/90.
  Căng thẳng (§16) và Năng lượng (§17) tự tính theo bước 2 phút, lưu theo ngày, tính lại khi dữ liệu
  về muộn; `GET /api/today` trả năng lượng lúc dậy và căng thẳng trung bình hôm qua; thẻ Năng lượng
  trên Hôm nay.
- **Ràng buộc:** mỗi luồng một worktree ở `.worktrees/e5-<luồng>` của worktree điều phối, nhánh
  `feat/e5-<luồng>` cắt từ đầu `feat/e5-metrics`; database riêng `kinetiq_e5_<luồng>` trên
  `kinetiq-postgres:5433`; cổng dải 49xx (bảng dưới); sao lưu database trước migration; chỉ commit cục
  bộ, không push, không PR khi chủ dự án chưa cho phép; conventional commit không nhắc AI, không mã story
  trong tên test, comment, migration; không in key, token, cookie, mật khẩu ra log hay evidence; không
  thêm thư viện mới (biểu đồ là SVG tự viết như `ScoreRing`); không gọi Garmin thật trong dev, dùng
  `tools/garmin-fake`; dữ liệu thật chỉ đọc từ bản sao của `kinetiq_e3_real`.
- **Ngoài phạm vi:** đường chạy GPS và bản đồ (#89 chốt không vẽ, không tải FIT); quy tắc tắt cảnh báo
  hoặc Strain mục tiêu theo chu kỳ, thai kỳ (#103 chờ người có chuyên môn y tế); cảnh báo "khuyên đi
  khám" `rhr_very_high`, `spo2_low` (F6.3); `temp_high` (gói Personal không có nhiệt độ da); Endurance
  Score, Hill Score, dự đoán thành tích, Training Readiness (không có trong gói Personal, hiện
  "Thiết bị không hỗ trợ"); trợ lý AI viết lời (E8, chỉ thêm `facts` và công cụ đọc); nền sáng.
- **Tiêu chí hoàn thành:** trên `feat/e5-metrics` bốn lệnh `pnpm lint`, `pnpm typecheck`, `pnpm test`,
  `pnpm build` xanh và `pnpm --filter @kinetiq/db rls:check` qua; mỗi story có test case `it.todo`
  tiếng Việt cạnh code (ca thường, biên, lỗi), không viết thân unit test; test vector §17.3 và AC từng
  story chứng minh bằng manual test do agent QA chạy; evidence ở [evidence/](./evidence/): JSON
  request/response cho API, `.txt` cho SQL, lệnh, log, số đo; `.png` 402×874 và 430×932 cho UI; số đo
  thời gian tải mỗi màn dưới 2 giây với 90 ngày dữ liệu.

## Quyết định (12/12/2026)

| Quyết định | Lý do |
|---|---|
| Một nhánh tích hợp `feat/e5-metrics`, sáu đợt; đợt sau chỉ mở khi đợt trước đã merge, bốn lệnh xanh và `code-reviewer` không còn lỗi chặn | Chủ dự án giao điều phối, yêu cầu guardrail để không hỏng chức năng (12/12) |
| Hợp đồng `packages/contracts` (catalog, màn, trend, hoạt động, Căng thẳng, Năng lượng, mở rộng Hôm nay) và đường dẫn trong `apps/web/src/lib/api/endpoints.ts` viết ở đợt 0 trước mọi luồng | Các luồng song song dùng chung kiểu; luồng sau chỉ được **thêm**, ghi trong báo cáo |
| #89: **không vẽ đường chạy**, không tải FIT, không lưu toạ độ; ô đường chạy ghi `Chưa hỗ trợ bản đồ`; bỏ `start_lat/lon` khỏi chuẩn hoá | Chủ dự án chọn (12/12). AC "toạ độ không rời máy chủ" đạt vì không có toạ độ |
| #94, #222, #230: phiên điều phối soạn trong [phase-00](./phase-00-contracts-and-po.md), giữ nguyên tham số Spec §16, §17 v1.1.0; duyệt plan là chốt | Chủ dự án chọn (12/12) |
| #103: chỉ hiển thị lớp giai đoạn chu kỳ (#104); quy tắc tắt cảnh báo và Strain mục tiêu ghi "chờ người có chuyên môn y tế duyệt" | Chủ dự án chọn (12/12); cùng hướng F6.3 |
| `METRIC_CATALOG` là hằng số trong `packages/contracts/src/metric-catalog.ts`, phục vụ qua `GET /api/metrics/catalog`; **không** làm bảng database | Dữ liệu tĩnh, không theo người, đổi cùng phiên bản code; web, API, trợ lý (E8) cùng import một nguồn. Kế hoạch tổng ghi "bảng", ý định là "một nguồn duy nhất" |
| Chuỗi trong ngày lưu theo ngày dạng mảng (`jsonb` `[[phút, giá trị], …]`), không mỗi mẫu một dòng | Kế hoạch tổng phase 3 "Architecture" |
| Căng thẳng và Năng lượng lưu bảng mới `derived_days` (`user_id, metric_date, kind stress|energy, algo_version, summary jsonb, series jsonb, calibration`); bảng `scores` giữ nguyên | Không đổi CHECK và ngữ nghĩa vòng điểm của E3; chuỗi 2 phút không hợp `scores.value` |
| Năng lượng tính tuần tự theo ngày (số dư mang sang): tính lại ngày D thì tính lại D…hôm nay | §17 "số dư mang sang ngày sau" |
| Gói Personal không có hypnogram theo phút: màn Giấc ngủ vẽ **cột giai đoạn** theo tổng thời lượng; chạm cột hiện `Sâu · 1g05p` | Danh mục §11; AC #86 giữ được ý |
| Gói Personal không có chuỗi stress theo giờ: đường 24 giờ trên màn Stress là Căng thẳng tự tính; số ngày của Garmin hiện phụ để đối chiếu | Spec §10.6, §16 |
| Trường không có trong gói Personal và trường tài khoản không ghi: API trả `unsupported` hoặc `no_data`, màn hiện `Thiết bị không hỗ trợ` hoặc `Không có dữ liệu` | Phase 3 kế hoạch tổng, AC #83, #101 |
| #108 đo bằng Playwright WebKit giả lập iPhone 16 (402×874, DPR 3), CPU chậm 4×, Fast 4G trên bản `pnpm build`; đo trên iPhone thật để chủ dự án làm, ghi trong manual test | Agent không điều khiển được máy thật |
| #87 đối chiếu số trên màn với giá trị gốc trong `raw_payloads`; đối chiếu app Garmin Connect 3 ngày do chủ dự án làm | Agent không mở được app Garmin Connect |
| #226, #232 chạy trên bản sao `kinetiq_e5_real` của `kinetiq_e3_real` (84 ngày thật); không gọi Garmin; báo cáo chỉ số tổng hợp; không đổi tham số | Giống spike E3 `docs/spikes/score-calibration-30d.md` |
| Mã chỉ số theo khoá chuẩn của danh mục dữ liệu (`hrv.night_avg`, `hr.resting`, `sleep.stage.deep`…), không theo ví dụ ở phase-00; danh sách đủ ở [contracts-report](./reports/contracts-report.md) | Một bộ tên với danh mục Garmin (đợt 0) |
| Mã `supported` mà người dùng **chưa từng** có giá trị (ví dụ VO2 max với tài khoản chỉ Cirqa) trả `unsupported` (`Thiết bị không hỗ trợ`); đã có lịch sử nhưng ngày đó trống trả `no_data` | AC #101 |
| Luật "chưa từng có giá trị → `unsupported`" chỉ áp cho mã nguồn Garmin (`source` G). Mã Kinetiq tự tính (Căng thẳng, Năng lượng, độ lệch nền) khi thiếu nhịp tim trả `no_data`, không hiện `Thiết bị không hỗ trợ` | Điều phối, sau báo cáo be-metrics-api |
| Cửa sổ Năng lượng ngày D: từ `sleep_start` của giấc chính ngày D (đi ngủ tối D−1) tới `sleep_start` của giấc chính ngày D+1 (thiếu dòng ngủ thì 04:00); `charged`, `drained`, `min` tính trong cửa sổ này; `atWake` = E tại `sleep_end` ngày D | Khớp test vector §17.3 (charged 65,1) và điểm kết thúc của Strain §2.1 (review đợt 0) |
| Chuỗi trong ngày luôn đi qua hàm chuẩn hoá của `@kinetiq/contracts` (làm tròn phút giờ VN, sắp tăng, bỏ trùng, bỏ giá trị không hữu hạn) trước khi kiểm schema; dữ liệu xấu thành `no_data`, không 500 | Spike thật có mốc trùng, sai thứ tự, lẻ giây (review đợt 0) |
| `illness` giữ theo §9 (dấu hiệu tính theo ngày, ≥ 2 dấu hiệu); AC #95 "không cảnh báo từ dữ liệu một đêm" áp cho cảnh báo chuỗi `hrv_low_streak`, `rhr_high_streak`, `resp_high` | Đặc tả là nguồn chuẩn; `alerts.ts` không đổi |
| `MetricBaseline` có thêm `low`, `high` | Dải HRV trên thang log không đối xứng quanh `mean` |
| Màu dải Căng thẳng `stress-low` `#f2d38c`, `stress-high` `#f5743a` (khác hex Hồi phục, 135/135 cặp tương phản đạt); bộ chọn khoảng mặc định `30 ngày`, giữ trên URL `?khoang=`; module dịch nhãn Garmin lúc chạy do `fe-charts` làm ở `apps/web/src/lib/metrics/` và nối vào `metric-dictionary.mjs --check` | Kết quả `ds-charts` (đợt 1) |
| Khung chung sáu màn Chỉ số theo `docs/design/metrics-sleep.md` §1 (tiêu đề và bộ chọn ngày **một hàng**, bộ chọn khoảng dính); `metrics-stress-energy.md` theo khung này | Hai hàng làm màn Giấc ngủ, Hồi phục mất AC màn đầu (ds-screens-a) |
| Cảnh báo `illness` thêm `signCount` tuỳ chọn; câu `Hôm nay có {n} …` khi xem hôm nay, `Ngày 09/12 có {n} …` khi xem ngày khác; giữ `bpm` như màn Hôm nay E4 | Bổ sung lời văn #94 |
| Ngủ trưa: kéo `sleep-summaries`, lưu từng giấc trưa vào `day_series` `kind = 'nap'` dạng `[[phút bắt đầu, phút kết thúc], …]` (phút từ 00:00 giờ VN của ngày); §16, §17 dùng giấc trưa này; thiếu thì coi là thức | Review đợt 1: luật ngủ trưa §16.1, §17.1 không chạy được |
| Tên buổi tập giữ nguyên văn như Garmin (có thể chứa địa danh do Garmin tự đặt); E8 không gửi tên buổi tập cho trợ lý khi chưa bỏ địa danh | Dữ liệu ở máy chủ của mình, người dùng thấy như trên Garmin; ràng buộc cho E8 |
| Dọn toạ độ trong `raw_payloads` cũ bằng script chạy một lần, chạy lại không đổi gì; bắt buộc chạy trước khi deploy beta có E5 | Review đợt 1 |
| 13/12/2026: vòng Năng lượng trên Hôm nay là Body Battery của Garmin (`TodayResponse.energy`, như `main`); Năng lượng Kinetiq ở thẻ riêng `Năng lượng (Kinetiq)` dưới hàng vòng (`TodayResponse.kinetiqEnergy`); một bộ dải `full/ok/low/drained` và token `energy-*` cho cả hai | Chủ dự án chốt khi merge `main` (#269) vào nhánh E5; tránh hai bộ tên dải và hai tên `energy` |
| Ngưỡng vận động của Căng thẳng và Năng lượng giữ 0,30 riêng (`STRESS.activityMinReserve`), không theo ngưỡng TRIMP 0,20 của Strain 1.2.0; `ALGO_VERSION` chung là 1.2.0 | Spec §16.1, §17.1 ghi "tạm giữ 0,30"; test vector §16 không đổi |
| Cảnh báo lệch nền (#95): lịch sử 90 ngày cho màn Hồi phục và dải nền cá nhân μ±σ cho biểu đồ, dùng `alerts.ts`, `baseline.ts` của E3/E4; không có mã cảnh báo mới | Không mở rộng enum đóng `RecommendationAlertSchema` |

## Quy ước kiểm thử

Giống E4 (chủ dự án chọn 11/12, nhắc lại 12/12): chỉ viết test case `it.todo("…")` tiếng Việt trong
`*.test.ts` cạnh code, không viết thân unit test. Test sẵn có của repo phải tiếp tục xanh; test sẵn có
bị đổi hợp đồng thì sửa cho khớp. Công thức §16, §17 chứng minh bằng script
`pnpm --filter @kinetiq/scoring stress-energy:demo` chạy đủ test vector §17.3 và ca biên. Mỗi story viết
`manual-tests/<story>-<slug>.md` (mã ca `MT-<story>-NN`, chuẩn bị, bước, dữ liệu, kết quả mong đợi);
story DS và FE có ca chụp 402×874 và 430×932. Agent QA chạy kịch bản, lưu `evidence/<story>/`:
`MT-<story>-NN.json` cho API (method, URL, header đã che, body gửi, status, body nhận), `.txt` cho SQL,
lệnh, log, số đo, `.png` cho UI. Lỗi QA tìm thấy giao lại cho luồng sở hữu tệp rồi QA chạy lại ca đó.

## Thứ tự theo phụ thuộc

| Đợt | Luồng | Story | Phụ thuộc | Database, cổng |
|---|---|---|---|---|
| 0 | điều phối + `contracts` | PO #89, #94, #103, #222, #230; hợp đồng; #82 dữ liệu catalog | — | — |
| 1 | `ds-charts` | #106, #84 | đợt 0 | web 4931 |
| 1 | `be-ingest` | #81 | đợt 0 | `kinetiq_e5_ingest`, api 4921, fake 4941 |
| 1 | `be-formulas` | #223, #231 (hàm thuần), #95 phần tính | đợt 0 | — |
| 2 | `fe-charts` | #107 | #106 | web 4932 |
| 2 | `be-metrics-api` | #83, #82 API catalog, #95 API | #81 | `kinetiq_e5_api`, api 4922 |
| 2 | `be-derived` | #224, #225 | #223, #231, #81 | `kinetiq_e5_derived`, api 4923 |
| 2 | `ds-screens-a` | #86, #90, #96 | #106, #84 | web 4933 |
| 2 | `ds-screens-b` | #99, #227, #234 | #106, #84 | web 4934 |
| 3 | `fe-sleep-strain` | #87, #91, #92 | #86, #90, #107, #83 | `kinetiq_e5_fess`, api 4924, web 4935 |
| 3 | `fe-recovery-body` | #97, #101, #102, #104, trang `/chi-so` | #96, #99, #107, #83 | `kinetiq_e5_ferb`, api 4925, web 4936 |
| 3 | `fe-stress-energy` | #100, #228, #235 | #99, #227, #234, #107, #224 | `kinetiq_e5_fese`, api 4926, web 4937 |
| 3 | `be-today-spikes` | #233, #226, #232 | #224 | `kinetiq_e5_today`, `kinetiq_e5_real`, api 4927 |
| 4 | `perf` | #108, seed 90 ngày, đo từng màn | đợt 3 | `kinetiq_e5_perf`, api 4951, web 4952 |
| 5 | `qa-api` | manual test BE và PO | đợt 4 | `kinetiq_e5_qa`, api 4953 |
| 5 | `qa-ui` | manual test DS và FE, ảnh chụp | đợt 4 | `kinetiq_e5_qaui`, api 4954, web 4955 |

Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/e5-metrics`, chạy bốn lệnh và `rls:check`, giao
`code-reviewer` đọc diff của đợt; chỉ mở đợt sau khi không còn lỗi chặn.

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | [Hợp đồng, chốt PO, catalog](./phase-00-contracts-and-po.md) | Pending |
| 1 | [Thiết kế biểu đồ, nạp dữ liệu, công thức](./phase-01-charts-ingest-formulas.md) | Pending |
| 2 | [Thư viện biểu đồ, API theo màn, lưu Căng thẳng và Năng lượng, thiết kế màn](./phase-02-chart-lib-api-derived-screens.md) | Pending |
| 3 | [Các màn Chỉ số, thẻ Năng lượng, Hôm nay, spike](./phase-03-screens-today-spikes.md) | Pending |
| 4 | [Hiệu năng 90 ngày](./phase-04-performance.md) | Pending |
| 5 | [Manual test và evidence](./phase-05-manual-test-and-evidence.md) | Pending |

## Sở hữu tệp dùng chung

| Tệp | Ai được sửa |
|---|---|
| `packages/contracts/src/{metric-catalog,metrics,activity-detail,derived}.ts`, `today.ts`, `fixtures/*` | đợt 0; sau đó chỉ thêm, ghi trong báo cáo luồng |
| `apps/web/src/lib/api/endpoints.ts` | đợt 0 |
| `packages/sources/src/garmin/*`, `tools/garmin-fake/*`, `apps/worker/src/sync/*` | `be-ingest` |
| `packages/db/drizzle/*`, `packages/db/src/schema/health.ts` | `be-ingest` (0014); `be-derived` (0015); không luồng nào khác |
| `packages/scoring/src/stress/*`, `energy/*`, `baseline-deviation.ts`, `scripts/stress-energy-demo.ts` | `be-formulas`; `index.ts` mỗi luồng thêm đúng một dòng `export` |
| `packages/scoring/src/recommend/*` | `be-derived` (gợi ý thở §10.6) |
| `apps/worker/src/derived/*`, `apps/worker/src/queues.ts` | `be-derived` |
| `apps/api/src/metrics/*`, `apps/api/src/activities/*`, `app.module.ts` | `be-metrics-api` |
| `apps/api/src/today/*` | `be-today-spikes` |
| `apps/web/src/components/charts/*`, `apps/web/src/app/thu-bieu-do/*` | `fe-charts` |
| `apps/web/src/app/chi-so/{giac-ngu,strain,hoat-dong}/*`, `components/metrics/{sleep,strain,activity}/*` | `fe-sleep-strain` |
| `apps/web/src/app/chi-so/{page.tsx,hoi-phuc,the-luc,sinh-hoat}/*`, `components/metrics/{recovery,fitness,body,cycle}/*` | `fe-recovery-body` |
| `apps/web/src/app/chi-so/stress/*`, `components/metrics/stress/*`, `components/today/energy-card.tsx`, `(today)/page.tsx` | `fe-stress-energy` |
| `apps/web/src/lib/metrics/*` (loader dùng chung) | `fe-charts` dựng; luồng đợt 3 chỉ thêm tệp |
| `docs/design/charts.md`, `metric-dictionary.md` | `ds-charts` |
| `docs/design/metrics-{sleep,strain,recovery}.md` | `ds-screens-a` |
| `docs/design/metrics-{stress-energy,fitness,body}.md` | `ds-screens-b` |
| `docs/database-schema.md`, `docs/garmin-connect-data-catalog.md` | `be-ingest`, `be-derived` (mỗi luồng mục của mình) |
| `docs/spikes/stress-energy-calibration-30d.md` | `be-today-spikes` |

## Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Thêm endpoint làm sync chậm, vượt giới hạn Garmin (khoảng cách 2 giây) | Endpoint khoảng ngày gọi một lần mỗi cửa sổ; chi tiết hoạt động chỉ gọi cho hoạt động chưa có chi tiết; đo số request trên `garmin-fake` |
| Hai luồng tạo migration cùng số | Số migration gán sẵn: 0014 `be-ingest` (đợt 1), 0015 `be-derived` (đợt 2) |
| Năng lượng sai khi dữ liệu về muộn | Tính lại từ ngày sớm nhất thay đổi tới hôm nay, một job theo người dùng, khoá theo `user_id` |
| Màn chậm với 90 ngày | Truy vấn tổng hợp theo ngày; EXPLAIN trên seed 90 ngày; chỉ mục chỉ thêm khi đo thấy cần |
| Agent bịa số cho trường Garmin không có | Catalog ghi rõ `unsupported`; QA kiểm từng màn với tài khoản chỉ có Cirqa |
| Hai luồng FE cùng sửa trang `/chi-so` hoặc `(today)/page.tsx` | Sở hữu tệp ở bảng trên |

## Câu hỏi còn mở

- Đo trên iPhone thật (#108) và đối chiếu app Garmin Connect 3 ngày (#87) cần chủ dự án tự làm sau khi
  QA xong.

<!-- slug: e5-metrics -->
