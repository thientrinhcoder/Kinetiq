---
title: "E3: Điểm số cốt lõi"
description: "13 story của Epic #51: nền cá nhân, Hồi phục, Giấc ngủ, Strain, tải, lưu và tính lại điểm, màn giải thích điểm."
status: in-progress
priority: P0
effort: "7 đợt agent"
issue: 51
branch: feat/e3-core-scores
tags: [backend, frontend, design, database, worker, scoring]
blockedBy: []
blocks: []
created: 2026-12-10
---

# E3: Điểm số cốt lõi

Epic [#51](https://github.com/thientrinhcoder/Kinetiq/issues/51) có 5 feature và 13 story:

| Feature | Story |
|---|---|
| F3.1 Nền cá nhân và ngày sinh lý (#52) | #53 PO, #54 PO, #55 BE, #56 DS |
| F3.2 Hồi phục (#57) | #58 BE, #59 DS |
| F3.3 Giấc ngủ (#60) | #61 BE |
| F3.4 Strain và tải (#62) | #63 BE, #64 BE |
| F3.5 Lưu và tính lại (#65) | #66 BE, #67 BE (P1), #68 BE spike (P1), #69 FE |

Quyết định gốc: [kế hoạch tổng](../261114-1052-family-health-tracker/plan.md) (điểm do công thức cố
định tính, `algo_version`, tính lại toàn bộ lịch sử khi đổi công thức),
[phase 2](../261114-1052-family-health-tracker/phase-02-foundation-and-today.md),
[đặc tả công thức](../../docs/health-metrics-formula-spec.md) (nguồn chuẩn duy nhất cho mọi con số),
[quy tắc nhiều thiết bị](../../docs/garmin-multi-device-rules.md),
[backlog](../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md) (tiêu chí chấp nhận chung
cho DS và FE), [lược đồ DB](../../docs/database-schema.md), [design guidelines](../../docs/design-guidelines.md).
Quy ước worktree, kiểm thử và evidence kế thừa từ [E2](../261208-2208-29-e2-garmin-sync/plan.md).

## Hợp đồng

- **Outcome:** nhánh `feat/e3-core-scores` (cắt từ `origin/main` tại `250cdee`) có đủ 13 story.
  `packages/scoring` tính Hồi phục, Giấc ngủ (kèm chỉ số phụ, giờ nên đi ngủ), Strain ngày và từng
  buổi, tải cơ bắp, Strain mục tiêu, tải 7/28 ngày, vùng nhịp tim bằng hàm thuần, qua mọi test vector
  Spec §13. Handler `recompute-scores` đọc bảng chuẩn hoá, ghi `scores` với `algo_version` `1.1.0` và
  thành phần giải thích; chạy hai lần cho cùng kết quả. Đổi `algo_version` thì tính lại toàn bộ lịch sử
  theo lô, chạy tiếp được khi hỏng giữa chừng, điểm phiên bản cũ vẫn đọc được. `GET /api/scores/:date`
  trả điểm và thành phần; màn giải thích điểm có phần "Vì sao". Bảng `profiles` và
  `GET/PUT /api/me/profile`. Đặc tả có mục ca biên và checklist duyệt. Báo cáo spike 30 ngày dữ liệu thật.
- **Ràng buộc:** mỗi luồng một worktree ở `.worktrees/<luồng>` của worktree điều phối; mỗi luồng cần
  DB một database `kinetiq_e3_<luồng>` trên `kinetiq-postgres:5433` và cổng riêng dải 47xx (E2 đã dùng
  46xx, phiên khác 41xx–45xx); chỉ commit cục bộ, không push, không PR; conventional commit không nhắc
  tới AI, không mã story trong tên test hay comment; không in key, token, cookie, mật khẩu ra log hay
  evidence; evidence dữ liệu thật chỉ chứa số đếm, ngày và điểm tổng hợp, không chép chuỗi số đo thô.
- **Ngoài phạm vi:** Căng thẳng (§16), Năng lượng (§17), Tuổi Kinetiq (§15), khuyến nghị §10 và
  `GET /api/today` (E4), màn Hôm nay đầy đủ (E4), màn nhập hồ sơ (UI), cảnh báo §9 ngoài phần cần cho
  trần an toàn, nhật ký "ốm/mệt" (chưa có bảng nhật ký nên trần đó nhận cờ đầu vào, mặc định không).
- **Tiêu chí hoàn thành:** trên `feat/e3-core-scores` bốn lệnh `pnpm lint`, `pnpm typecheck`,
  `pnpm test`, `pnpm build` xanh; test vector §13 là test chạy thật; story còn lại có test case
  `it.todo` (ca thường, biên, lỗi); AC 13 story chứng minh bằng kịch bản manual test do agent QA chạy;
  evidence ở [evidence/](./evidence/): JSON request/response cho API, `.txt` cho SQL và log, ảnh
  402×874 và 430×932 cho UI; chủ dự án ký checklist duyệt đặc tả (#53) trước khi mở PR.

## Quyết định thiết kế (10/12/2026)

| Quyết định | Lý do |
|---|---|
| `ALGO_VERSION = "1.1.0"` trong `packages/scoring/src/params/v1.ts`; mọi hằng số §11 nằm ở tệp này | Chủ dự án chọn theo đặc tả (10/12); chưa code nào chạy 1.0.0 (changelog §14) |
| PO (#53, #54): agent soạn mục ca biên trong đặc tả và checklist duyệt `reports/po-spec-signoff.md`; chủ dự án ký | Agent không ký thay PO; BE làm tiếp trên bản nháp, PR chờ chữ ký |
| Bảng `profiles` (`user_id` PK, `birth_year`, `sex` `male/female/unspecified`, `sleep_need_base_min` 390–570, RLS) và `GET/PUT /api/me/profile`, không UI | Chủ dự án chọn (10/12). Thiếu thì mặc định: `b` 1,80, nền ngủ 450 phút, HRmax xem dòng 11/12 bên dưới |
| Cột `scores.components jsonb` ghi thành phần lúc tính | Lời giải thích luôn khớp điểm đã lưu, kể cả khi dữ liệu về muộn sau đó |
| Hàm thuần nhận đầu vào chéo qua tham số: Hồi phục nhận `sleepPct`, Giấc ngủ nhận `strainYesterday`, Strain mục tiêu nhận `recovery` và chuỗi TRIMP ngày | Bốn luồng công thức làm song song; thứ tự tính trong ngày do `recompute-scores` sắp |
| Thứ tự tính một ngày D: Strain D−1 → Giấc ngủ D → Hồi phục D → Strain D; tải 7/28 từ chuỗi TRIMP | Theo phụ thuộc trong §4.1, §5.1 |
| Kiểu đầu vào chuẩn hoá và kiểu kết quả ở `packages/scoring/src/types.ts`, chốt ở đợt 0 | Hợp đồng chung cho bốn luồng đợt 3 và luồng `recompute` |
| Hợp đồng API ở `packages/contracts/src/scores.ts` (`ScoreDay`, `ScoreComponent`, `Calibration`, `Profile`), có fixture | FE làm song song bằng fixture từ đợt 1 |
| `confidence` giữ hai giá trị đã có `provisional` (n 7–13), `full` (n ≥ 14); n 0–6 không ghi dòng `scores`, API trả `calibration.learning` kèm `n/14`. Cờ chất lượng ("Thiếu dữ liệu đeo", "Chỉ tính buổi tập", "Thiếu HRV đêm qua", trần an toàn đã áp) nằm trong `components.flags` | Spec §2.2, §3.1; không đổi ràng buộc CHECK đã có; trạng thái "Độ tin cậy thấp" của #56 đọc từ `flags` |
| Tính lại lịch sử (#67): hàng đợi `recompute-history` mỗi job một lô 14 ngày của một người, xong lô xếp lô kế tiếp với con trỏ ngày; upsert theo khoá tự nhiên nên chạy lại an toàn | Không cần bảng mới; điểm phiên bản cũ giữ nguyên vì khoá có `algo_version` |
| Đọc điểm: API trả phiên bản hiện hành nếu có, không thì phiên bản mới nhất đã có, kèm `algoVersion` | "Điểm cũ vẫn xem được" trong lúc tính lại |
| Spike #68: dữ liệu thật của chủ dự án trên `kinetiq_e3_real`, so Spearman với `sleeps.vendor_score` và Body Battery; tệp mẫu `cam-nhan.csv` để chủ dự án tự điền năng lượng 1–5 | Chủ dự án chọn (10/12); nhật ký chưa có |
| HRmax và vùng nhịp tim từ Garmin `heart-rate-zones` (`maxHeartRateUsed`, `restingHeartRateUsed`, `zone1..5Floor`), đồng bộ mới và bảng `source_hr_profiles` (migration 0010, luồng `be-hrzones`); thiếu thì `208 − 0,7 × tuổi`, thiếu tuổi thì nhịp cao nhất 28 ngày kèm cờ `default_profile_used` | Chủ dự án chọn (11/12); `daily_metrics.max_hr_bpm` là nhịp cao nhất trong ngày, không phải HRmax |
| Giấc ngủ chính của ngày D là bản `sleeps` Garmin chọn gắn ngày dậy D, không lọc khung 03:00–14:00; không có thì ranh giới 04:00 | Chủ dự án (11/12): "không có làm ca đêm nhé, nên giấc ngủ chính là theo garmin thôi"; giữ 1.1.0 vì chưa có điểm nào lưu |
| `scores.value`, `scores.confidence` được null (migration 0011, luồng `be-nullable`): ngày không tính được Hồi phục vẫn lưu dòng kèm cờ lý do; Giấc ngủ, Strain khi nền HRV đang học lưu `confidence` null; sửa hồ sơ xếp tính lại 28 ngày | Chủ dự án chọn (11/12) |
| Strain ngày D cắt ở `sleep_start` của bản `sleeps` D+1, không có thì 04:00 D+1 | Theo Spec §2.1; chủ dự án không đổi (11/12) |
| Xếp dải trên số đã làm tròn; ranh giới mức Strain < 6 · < 10 · < 14 · < 18 · ≥ 18; ACWR Tối ưu 0,8–1,3 gồm biên, Cao ≤ 1,5 | Chủ dự án duyệt (11/12) |

## Quy ước kiểm thử

Test vector Spec §13 viết thành test chạy thật (sai số: Hồi phục ±0,5, Strain ±0,05, phút ±1), cùng
test idempotent của #66. Phần còn lại ghi `it.todo("…")` tiếng Việt trong `*.test.ts` cạnh code.
Mỗi story viết `manual-tests/<story>-<slug>.md` (mã ca `MT-<story>-NN`, chuẩn bị, bước, dữ liệu, kết
quả mong đợi). Story DS/FE có ca chụp 402×874 và 430×932. Agent QA chạy kịch bản, lưu evidence ở
`evidence/<story>/`: `MT-<story>-NN.json` cho API (method, URL, header đã che, body gửi, status, body
nhận), `.txt` cho SQL, lệnh và log, `.png` cho UI.

## Thứ tự theo phụ thuộc

| Đợt | Luồng (worktree, nhánh) | Story | Phụ thuộc | Database, cổng |
|---|---|---|---|---|
| 0 | điều phối, `feat/e3-core-scores` | plan, `types.ts`, `params/v1.ts`, `contracts/scores.ts` | — | — |
| 1 | `po-spec`, `feat/e3-po-spec` | #53, #54 | — | — |
| 1 | `ds-calibration`, `feat/e3-ds-calibration` | #56 | hợp đồng | web 4731 |
| 1 | `ds-score-bands`, `feat/e3-ds-score-bands` | #59 | hợp đồng | web 4732 |
| 1 | `be-profile`, `feat/e3-be-profile` | hồ sơ, migration 0009 (phục vụ #55, #61, #63) | hợp đồng | `kinetiq_e3_profile`, api 4721 |
| 2 | `be-baseline`, `feat/e3-be-baseline` | #55 | #53, #54 (nháp) | `kinetiq_e3_baseline` |
| 2 | `be-hrzones`, `feat/e3-be-hrzones` | đồng bộ `heart-rate-zones`, migration 0010 (phục vụ #63, #64) | 0009 | `kinetiq_e3_hrzones`, giả lập 4729 |
| 2 | `fe-explain`, `feat/e3-fe-explain` | #69 (giao diện bằng fixture) | #56, #59 | web 4734 |
| 3 | `be-recovery`, `feat/e3-be-recovery` | #58 | #55 | — |
| 3 | `be-sleep`, `feat/e3-be-sleep` | #61 | #55 | — |
| 3 | `be-strain`, `feat/e3-be-strain` | #63 | #55 | — |
| 3 | `be-load`, `feat/e3-be-load` | #64 | #55 | — |
| 4 | `be-recompute`, `feat/e3-be-recompute` | #66 | đợt 3, 0009 | `kinetiq_e3_recompute` |
| 4 | `be-scores-api`, `feat/e3-be-scores-api` | `GET /api/scores/:date` (phục vụ #69), nối #69 vào API | 0009, #69 | `kinetiq_e3_scoresapi`, api 4722, web 4735 |
| 5 | `be-history`, `feat/e3-be-history` | #67 | #66 | `kinetiq_e3_history` |
| 5 | `be-spike`, `feat/e3-be-spike` | #68 | #66 | `kinetiq_e3_real` |
| 5 | `be-nullable`, `feat/e3-be-nullable` | #66, #69 | #66, #69 | `kinetiq_e3_nullable` |
| 6 | `qa-api`, HEAD tách rời | manual test BE | đợt 5 | `kinetiq_e3_qa`, api 4751 |
| 6 | `qa-ui`, HEAD tách rời | manual test DS, FE, ảnh chụp | đợt 5 | `kinetiq_e3_qaui`, api 4752, web 4753 |

Sau mỗi đợt, phiên điều phối merge các nhánh vào `feat/e3-core-scores`, chạy lại bốn lệnh kiểm tra,
rồi mới mở đợt sau từ đầu nhánh tích hợp.

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | [Hợp đồng và nhánh tích hợp](./phase-00-contracts.md) | Done |
| 1 | [Đặc tả, thiết kế, hồ sơ](./phase-01-spec-design-profile.md) | Done (chờ chủ dự án ký #53) |
| 2 | [Nền cá nhân, giao diện giải thích](./phase-02-baseline-explain-ui.md) | Done |
| 3 | [Bốn công thức](./phase-03-formulas.md) | Done |
| 4 | [Lưu điểm và API điểm](./phase-04-recompute-and-api.md) | Done |
| 5 | [Tính lại lịch sử, spike 30 ngày](./phase-05-history-and-spike.md) | Done |
| 6 | [Manual test và evidence](./phase-06-manual-test-and-evidence.md) | Done (chờ chủ dự án ký #53, điền cam-nhan.csv) |

## Sở hữu tệp dùng chung

| Tệp | Ai được sửa |
|---|---|
| `packages/scoring/src/types.ts`, `params/v1.ts` | đợt 0; sau đó chỉ thêm, ghi trong báo cáo luồng |
| `packages/scoring/src/index.ts` | mỗi luồng thêm đúng một dòng `export`; phiên điều phối gộp |
| `packages/contracts/src/*` | đợt 0; sau đó chỉ thêm |
| `packages/db/drizzle/*`, `schema/health.ts` | `be-profile` (0009), `be-hrzones` (0010); số khác cần phiên điều phối cấp |
| `docs/health-metrics-formula-spec.md` | chỉ `po-spec` |
| `apps/api/src/app.module.ts` | `be-profile` sửa `MeModule`, `be-scores-api` thêm `ScoresModule` |
| `apps/worker/src/queues.ts`, `handlers/index.ts` | `be-recompute` (đợt 4), `be-history` thêm `recompute-history` (đợt 5) |

## Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Test vector §13 làm tròn trung gian khác cách tính số thực | Tính bằng số thực, so với sai số cho phép; lệch thật thì ghi vào báo cáo, không sửa tham số |
| Hàm `Φ` sai số | A&S 26.2.17 có test sai số < 1e−7 ở các điểm 0, ±1, ±2, ±3 |
| Người dùng chưa đặt vùng nhịp tim trên Garmin, `heart-rate-zones` trống | Chuỗi dự phòng 208 − 0,7 × tuổi, rồi nhịp cao nhất 28 ngày kèm cờ `default_profile_used` |
| Dữ liệu thật dưới 30 ngày hoặc thiếu nền 28 ngày cho spike | Nạp sâu nhất cho phép; báo cáo ghi số ngày thật có điểm đầy đủ |
| Chủ dự án chưa ký #53 | Không mở PR; mọi luồng vẫn chạy trên bản nháp |

<!-- slug: e3-core-scores -->
