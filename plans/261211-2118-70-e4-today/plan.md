---
title: "E4: Màn hình Hôm nay"
description: "6 story của Epic #70: tóm tắt ngày và GET /api/today, khuyến nghị bản luật cố định, chốt bộ chọn thành viên, thiết kế và giao diện màn Hôm nay."
status: in-progress
priority: P0
effort: "5 đợt agent"
issue: 70
branch: feat/e4-today
tags: [backend, frontend, design, database, scoring]
blockedBy: []
blocks: []
created: 2026-12-11
---

# E4: Màn hình Hôm nay

Epic [#70](https://github.com/thientrinhcoder/Kinetiq/issues/70) có 2 feature và 6 story, cả 6 đều P0:

| Feature | Story |
|---|---|
| F4.1 Tóm tắt ngày (#71) | #72 BE `GET /api/today`, #73 BE khuyến nghị bản luật cố định |
| F4.2 Giao diện Hôm nay (#74) | #75 PO bộ chọn thành viên, #76 DS màn Hôm nay và thẻ khuyến nghị, #77 FE bộ chọn ngày và ba vòng điểm, #78 FE thẻ khuyến nghị, bốn ô chỉ số, hoạt động, nút Ghi nhật ký |

Quyết định gốc: [kế hoạch tổng](../261114-1052-family-health-tracker/plan.md),
[phase 2](../261114-1052-family-health-tracker/phase-02-foundation-and-today.md) (bước 9 màn Hôm nay),
[backlog](../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md) (tiêu chí chấp nhận chung
cho DS và FE, mục "Thứ tự và phụ thuộc"), [đặc tả công thức](../../docs/health-metrics-formula-spec.md)
§9, §10, §11 (nguồn chuẩn cho mọi con số), [báo cáo 06/12/2026](../reports/brainstorm-261206-1256-self-signup-and-family-roles.md)
(chủ gia đình, không phải Admin, xem dữ liệu thành viên), [plan E3](../261210-1640-51-e3-core-scores/plan.md)
(điểm, `scores.components`, `GET /api/scores/:date`, quy ước worktree và evidence),
[app-frame](../../docs/design/app-frame.md), [score-bands](../../docs/design/score-bands.md),
[score-states](../../docs/design/score-states.md), [sync-button](../../docs/design/sync-button.md),
[design guidelines](../../docs/design-guidelines.md). Phân tích thứ tự: [báo cáo PM](../reports/pm-261211-2105-e4-today-story-order.md).

## Hợp đồng

- **Outcome:** nhánh `feat/e4-today` (cắt từ `origin/main` tại `c3985a7`, sau khi merge E3) có đủ 6 story.
  `GET /api/today?date=YYYY-MM-DD` trả trong một request ba điểm, khuyến nghị, bốn ô chỉ số, hoạt động
  trong ngày, trạng thái hiệu chỉnh và `updatedAt`; p95 dưới 300 ms với 90 ngày dữ liệu. Khuyến nghị
  là hàm thuần `recommend()` trong `packages/scoring` theo Spec §10, cùng dữ liệu cho cùng kết quả. Màn
  `/` có bộ chọn ngày, ba vòng điểm, thẻ khuyến nghị, lưới 2×2 chỉ số, danh sách hoạt động và nút
  **Ghi nhật ký**, lấy dữ liệu thật từ API; ba vòng điểm và đầu thẻ khuyến nghị nằm trong màn đầu ở
  402×874; LCP dưới 2 giây trên 4G giả lập.
- **Ràng buộc:** mỗi luồng một worktree ở `.worktrees/<luồng>` của worktree điều phối; database riêng
  `kinetiq_e4_<luồng>` trên `kinetiq-postgres:5433`; cổng riêng dải 48xx (E2 46xx, E3 47xx, phiên khác
  41xx–45xx); chỉ commit cục bộ, không push, không PR khi chủ dự án chưa cho phép; conventional commit
  không nhắc tới AI, không mã story trong tên test, comment hay tên migration; không in key, token,
  cookie, mật khẩu ra log hay evidence; không thêm thư viện mới khi đã có cách làm bằng công cụ sẵn có.
- **Ngoài phạm vi:** Căng thẳng §16 và Năng lượng §17 (§10.6), thói quen §10.7 (chưa có nhật ký),
  `agent_profiles` và chấn thương (ưu tiên 3 của §10.1, thuộc E8), câu "nên đi khám" và các ngưỡng
  `rhr_very_high`, `spo2_low`, `temp_high` (F6.3, chờ người có chuyên môn y tế duyệt), bộ chọn thành
  viên (E9), biểu mẫu nhật ký (E6), giao diện nhập hồ sơ, trợ lý AI viết lời (E8).
- **Tiêu chí hoàn thành:** trên `feat/e4-today` bốn lệnh `pnpm lint`, `pnpm typecheck`, `pnpm test`,
  `pnpm build` xanh; mỗi story có test case `it.todo` tiếng Việt (ca thường, biên, lỗi) cạnh code,
  không viết thân unit test (chủ dự án chọn 11/12); luật §10, cảnh báo §9 và giá trị biên vòng điểm
  được chứng minh bằng manual test chạy script hoặc giao diện thật; AC 6 story chứng minh bằng kịch bản manual test do agent QA chạy;
  evidence ở [evidence/](./evidence/): JSON request/response cho API, `.txt` cho SQL, lệnh, log và số đo
  p95, `.png` 402×874 và 430×932 cho UI, `.json` số đo LCP.

## Quyết định thiết kế (11/12/2026)

| Quyết định | Lý do |
|---|---|
| E4 bắt đầu sau khi E3 vào `main` (PR #256) | Chuỗi BE của backlog: F3.x → F4.1; chủ dự án merge E3 trước (11/12) |
| #75 chốt theo quyết định 06/12: bộ chọn thành viên chỉ hiện cho **chủ gia đình**, làm ở E9; E4 không có bộ chọn, `member`, người chưa có gia đình và Admin không thấy bộ chọn | Tên issue còn ghi "Admin" theo bản cũ; báo cáo 06/12 và backlog đã đổi |
| Cảnh báo §9 trong E4: dấu hiệu ốm cùng ngày (đã có ở E3), `hrv_low_streak`, `rhr_high_streak`, `resp_high` tính từ dữ liệu đã lưu; **không** có câu "nên đi khám" | Chủ dự án chọn (11/12); ngưỡng đi khám chờ F6.3 có chuyên gia duyệt |
| Thêm `profiles.weight_kg` (migration 0012, 30–250, null được), `PUT /api/me/profile` nhận `weightKg`, worker truyền cân nặng vào tải cơ bắp; thiếu cân nặng thì không hiện dòng nước | Chủ dự án chọn (11/12); §10.5 cần cân nặng, worker đang truyền `bodyWeightKg: null` |
| Khuyến nghị tính lúc đọc trong `GET /api/today`, không lưu bảng | Hàm thuần nhanh; luôn khớp điểm và dữ liệu mới nhất; không cần migration |
| `recommend(input)` trả `facts` có cấu trúc (cho E8 dùng lại) và câu tiếng Việt dựng theo mẫu cố định; thiếu đầu vào thì bỏ luật đó và ghi lý do trong `facts.skipped` | Spec §10: trợ lý chỉ viết lời từ `facts`, không đổi số |
| `TodayResponse` dùng `ScoreCalibration` (`learning`, `provisional`, `full`) của `scores.ts`; bỏ `CalibrationSchema` cũ trong `today.ts` | Màn cần trạng thái `Tạm tính`; một mô hình duy nhất. Chưa endpoint thật nào trả `CalibrationSchema` cũ |
| API làm tròn điểm (Hồi phục, Giấc ngủ số nguyên; Strain một chữ số) rồi mới xếp dải | Giống `roundScore` ở web và quy tắc E3 "xếp dải trên số đã làm tròn" |
| Hoạt động trong ngày lấy từ `scores.components.activities` của Strain ngày D (đã cắt theo cửa sổ §2.1), nối bảng `activities` để có tên, loại, giờ bắt đầu, thời lượng; ngày chưa có dòng Strain thì lấy `activities` theo ngày giờ Việt Nam, Strain từng buổi `null` | Một nguồn cửa sổ ngày với điểm Strain |
| `updatedAt` = thời điểm kết thúc lần đồng bộ thành công gần nhất của người dùng (`sync_runs`); chưa đồng bộ lần nào thì là thời điểm tạo dòng dữ liệu mới nhất | "Cập nhật lúc 14:02" phản ánh lần đồng bộ |
| `date` mặc định là hôm nay giờ `Asia/Ho_Chi_Minh`; ngày tương lai hoặc sai dạng trả 400 tiếng Việt; ngày không có dữ liệu trả điểm `null`, `calibration.learning` | Giống `GET /api/scores/:date` |
| Bộ chọn ngày dạng `‹ Hôm nay, 11/12 ›` theo [app-frame](../../docs/design/app-frame.md); URL `/?ngay=2026-12-10`; nút `›` tắt ở hôm nay | Chia sẻ được, quay lại được, render ở server |
| Trang `/` đọc API ở server component và chuyển cookie như `lib/scores/load-score-day.ts` | `createApiDataSource()` mặc định không chuyển cookie, gọi thật sẽ 401 |
| Nút Ghi nhật ký là liên kết tới `/nhat-ky` (trang hiện còn rỗng) | Biểu mẫu thuộc E6; phase 2 ghi "nút nhật ký (chưa hoạt động)" |
| Đo p95: script `tools/perf/today-p95.mjs` gọi song song bằng `fetch` của Node, 500 request sau 50 request khởi động, in p50/p95/p99; API chạy với giới hạn tần suất nới qua biến môi trường riêng cho máy đo | Không thêm thư viện; `ThrottlerGuard` 60 request/phút sẽ chặn máy đo |
| Seed 90 ngày: script dev `pnpm --filter @kinetiq/db seed:days -- --user --days 90` sinh dữ liệu chuẩn hoá xác định theo hạt giống cho database QA rồi chạy `scores:recompute` | Không có bộ 90 ngày; dữ liệu thử chỉ dùng cho database dev và QA, không vào sản phẩm |
| LCP đo bằng Playwright: Fast 4G (tải xuống 1,6 Mb/s, độ trễ 150 ms), CPU chậm 4×, `PerformanceObserver` `largest-contentful-paint`, bản `pnpm build` chạy `start` | Playwright đã dùng ở E3 QA; không cần Lighthouse |

## Quy ước kiểm thử

Chủ dự án chọn (11/12): chỉ viết test case, không viết thân unit test. Mỗi hàm và màn mới có
`it.todo("…")` tiếng Việt trong `*.test.ts` cạnh code (ca thường, biên, lỗi). Test đang chạy sẵn của
repo phải tiếp tục xanh; test sẵn có bị đổi hợp đồng thì sửa cho khớp. Luật §10 và cảnh báo §9 được
chứng minh bằng script `recommend:demo` chạy mọi dòng bảng §10.2 và mỗi luật §10.3–§10.5 (ca thường,
ca biên, thứ tự ưu tiên, cùng đầu vào cho cùng kết quả), kết quả lưu làm evidence. Mỗi story viết
`manual-tests/<story>-<slug>.md` (mã ca `MT-<story>-NN`, chuẩn bị, bước, dữ liệu, kết quả mong đợi).
Story DS và FE có ca chụp 402×874 và 430×932. Agent QA chạy kịch bản, lưu evidence ở
`evidence/<story>/`: `MT-<story>-NN.json` cho API (method, URL, header đã che, body gửi, status, body
nhận), `.txt` cho SQL, lệnh, log, số đo, `.png` cho UI.

## Thứ tự theo phụ thuộc

| Đợt | Luồng (worktree, nhánh) | Story | Phụ thuộc | Database, cổng |
|---|---|---|---|---|
| 0 | điều phối, `feat/e4-today` | plan, #75, hợp đồng `today.ts`, kiểu `recommend` | E3 | — |
| 1 | `ds-today`, `feat/e4-ds-today` | #76 | #75 | web 4831 |
| 1 | `be-recommend`, `feat/e4-be-recommend` | #73 (luật §10, cảnh báo §9) | hợp đồng | — |
| 1 | `be-weight`, `feat/e4-be-weight` | cân nặng, migration 0012 (phục vụ #73) | — | `kinetiq_e4_weight`, api 4821 |
| 2 | `be-today`, `feat/e4-be-today` | #72, seed 90 ngày, script p95 | #73, 0012 | `kinetiq_e4_today`, api 4822 |
| 2 | `fe-rings`, `feat/e4-fe-rings` | #77 (bằng fixture) | #76 | web 4832 |
| 2 | `fe-cards`, `feat/e4-fe-cards` | #78 (bằng fixture) | #76 | web 4833 |
| 3 | `fe-wire`, `feat/e4-fe-wire` | ghép #77, #78 vào `/`, đọc API thật, đo LCP | #72, #77, #78 | `kinetiq_e4_wire`, api 4823, web 4834 |
| 4 | `qa-api`, HEAD tách rời | manual test #72, #73, cân nặng, p95 | đợt 3 | `kinetiq_e4_qa`, api 4851 |
| 4 | `qa-ui`, HEAD tách rời | manual test #75, #76, #77, #78, ảnh chụp, LCP | đợt 3 | `kinetiq_e4_qaui`, api 4852, web 4853 |

Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/e4-today`, chạy lại bốn lệnh kiểm tra, rồi mới
mở đợt sau từ đầu nhánh tích hợp.

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | [Hợp đồng, chốt PO](./phase-00-contracts-and-po.md) | Done |
| 1 | [Thiết kế, luật khuyến nghị, cân nặng](./phase-01-design-rules-weight.md) | In progress |
| 2 | [API Hôm nay, giao diện bằng fixture](./phase-02-today-api-and-ui.md) | Todo |
| 3 | [Ghép màn với API thật](./phase-03-wire-today.md) | Todo |
| 4 | [Manual test và evidence](./phase-04-manual-test-and-evidence.md) | Todo |

## Sở hữu tệp dùng chung

| Tệp | Ai được sửa |
|---|---|
| `packages/contracts/src/today.ts`, `fixtures/today.ts` | đợt 0; sau đó chỉ thêm, ghi trong báo cáo luồng |
| `packages/contracts/src/scores.ts` | đợt 0 (chuyển `RecoveryZone` nếu cần); `be-weight` thêm `weightKg` vào `Profile` |
| `packages/scoring/src/recommend/*`, `alerts.ts`, `index.ts` | `be-recommend`; `index.ts` mỗi luồng thêm đúng một dòng `export` |
| `packages/db/drizzle/*`, `schema/health.ts` | `be-weight` (0012); `be-today` chỉ được thêm 0013 cho chỉ mục khi EXPLAIN chứng minh cần |
| `apps/api/src/app.module.ts` | `be-today` thêm `TodayModule` |
| `apps/api/src/me/*` | `be-weight` |
| `apps/worker/src/scores/score-store.ts` | `be-weight` (truyền cân nặng) |
| `apps/web/src/app/page.tsx`, `lib/data-source/*`, `lib/api/endpoints.ts` | `fe-rings` dựng khung trang; `fe-wire` nối API |
| `apps/web/src/components/today/*` | `fe-rings`: `date-stepper.tsx`, `score-row.tsx`; `fe-cards`: `recommendation-card.tsx`, `metric-grid.tsx`, `activity-list.tsx`, `journal-button.tsx` |
| `docs/design/today-screen.md` | `ds-today` |
| `docs/database-schema.md`, `docs/health-metrics-formula-spec.md` | `be-weight` (cột mới); `be-recommend` chỉ thêm ghi chú phạm vi E4 vào §10 nếu cần |

## Rủi ro

| Rủi ro | Xử lý |
|---|---|
| `GET /api/today` chậm vì đọc nhiều bảng | Một transaction, truy vấn song song có giới hạn ngày; EXPLAIN trên 90 ngày; chỉ mục `(user_id, metric_date)` chỉ thêm khi cần |
| Hai luồng FE cùng sửa `page.tsx` | `fe-cards` chỉ tạo component và trang mẫu; `fe-rings` sở hữu `page.tsx`; `fe-wire` ghép |
| Luật §10 thiếu đầu vào (stress, nhật ký, hồ sơ trợ lý) | Bỏ luật đó, ghi `facts.skipped`; câu mặc định "Chưa đủ dữ liệu để gợi ý" khi không có dải Hồi phục |
| LCP trên 2 giây do font hoặc JS client | Server component, ảnh không có, font đã tự host ở E10; đo trước khi tối ưu |
| Ghi đè quyết định "chủ gia đình" bằng tên issue cũ "Admin" | Ghi rõ ở quyết định #75, báo cáo PO |

<!-- slug: e4-today -->
