# Sửa các phát hiện rà soát back-end E8 (15/12/2026)

Nhánh `feat/e8-review-fixes` (worktree `.worktrees/review-fixes`), tách từ `feat/e8-recommendations` @ `e092076`. Chưa push.

| Commit | Nội dung |
|---|---|
| `888a106` | fix(scoring,agent): trần Strain một nguồn, mô hình chỉ viết headline và lý do, bộ kiểm số |
| `24f4f0a` | feat(db): cột `recommendations.data_status`, migration `0024_advice_data_status.sql` |
| `4c6a695` | fix(worker,api): sinh lại bản sáng thiếu dữ liệu, job lời khuyên, log, tick tuần, script, env |
| `6caf509` | docs(spec): §10.8, §10.9 |

## Từng phát hiện

| Phát hiện | Sửa | File chính | Commit |
|---|---|---|---|
| H1 | Thêm `capStrainTarget`/`strainCapOf` (`safety.ts`) làm nguồn duy nhất. `buildAdvice` tính mục tiêu đã áp trần một lần (`ctx.target`), kể cả ở khung `evening`. Mục tiêu này dùng cho chip sáng, khung chiều, `summary.strain.target`, headline tối và tin Telegram. Đã kiểm với thai kỳ cộng tăng huyết áp, mục tiêu gốc 13,7–16,7: chip `≤ 10,0`, prescription `{null, 10}`, khung chiều "Còn 1,0 Strain", tối "Strain 11,0, trên mục tiêu 10,0", Telegram "Strain tối đa 10,0". Chỉ tăng huyết áp: `≤ 12,0` (mục 2 của QA). | `packages/scoring/src/recommend/{safety,advice}.ts`, `packages/agent/src/messages/morning-message.ts` | 888a106 |
| L1 | Khi cận dưới chạm hay vượt trần thì `min = null` và chỉ hiện một giá trị. `fmtTarget`, chip và `describePrescription` cũng chặn trường hợp `min >= max`. | như trên | 888a106 |
| H2 | `ModelSectionSchema` chỉ còn `kind` và `reasonText`. `mergeModelOutput` chỉ thay `headline` và `reason.text`, còn `lines`, kê bài và an toàn giữ nguyên bản luật. Prompt nói rõ điều này. Thêm bộ kiểm từ chỉ môn hay cường độ (lý do `changed_activity`). Đã kiểm: mô hình trả `lines` "Chạy bộ … vùng 5" thì `lines` bị bỏ qua và bản cuối giữ dòng đạp xe. Lý do có "Chạy bộ vùng 5" thì bị loại (`unknown_number`). | `packages/agent/src/daily/write-advice.ts` | 888a106 |
| M2 + QA mục 1 | Viết lại `number-guard.ts`. Giữ dấu (`−9` khác `9`) và gắn đơn vị (`%`, `ms`, `bpm`, `phút`, `giờ`, `vùng`, `strain`…). Đầu khoảng nhận đơn vị của cuối khoảng. Chuẩn hoá NFKC; chữ số hệ khác là số lạ. Đọc số viết bằng chữ (một…chín, mười, mươi, lăm, mốt, tư, trăm, nghìn). `addDeep` bỏ qua chuỗi ngày hay thời điểm ISO và các khoá `id`, `*Id`, `date`, `*Date`, `weekStart`, `*At`, `version`, `skipped`. Bản mô hình chỉ được so với số của bản luật mà mô hình thấy, không có `facts`: "Strain 14" bị loại. | `packages/agent/src/daily/number-guard.ts` | 888a106 |
| QA mục 6 | Tiêu chí: số trong tin Telegram phải nằm trên thẻ (chip, `lines`, kê bài, an toàn, cảnh báo, ngày). Có `cardNumbersOf`; test `morning-message.test.ts` dùng tiêu chí này. Ghi rõ trong comment và Spec §10.8. | `morning-message.ts`, `number-guard.ts`, spec | 888a106, 6caf509 |
| QA mục 3 | Có `rhr_very_high` thì `recommend()` không thêm dòng `rhr_high_streak` trùng chuỗi số. | `packages/scoring/src/recommend/recommend.ts` | 888a106 |
| QA mục 4 | Chip "Nền HRV" và "Nền nhịp nghỉ" dùng `baselineMean`, cùng hàm và cùng dữ liệu 28 ngày với chênh lệch của ô, hiển thị một chữ số. `baselineMean` chuyển sang `apps/worker/src/advice/tile-baseline.ts`; API re-export. `BuildAdviceInput.tileBaselines` là trường mới. | `advice.ts`, `day-advice.ts`, `tile-baseline.ts`, `apps/api/src/today/metric-tiles.ts` | 888a106, 4c6a695 |
| M1 | Migration `0024`: `data_status` (`ready`/`insufficient_data`, mặc định `insufficient_data`). API chỉ dùng bản lưu `ready`, còn lại dựng khi đọc. Upsert có điều kiện: lượt trước tin sáng (`replace`) không hạ `ready` xuống thiếu dữ liệu; lượt sinh lại (`upgrade`) chỉ thay bản thiếu dữ liệu. Sau mỗi lượt đồng bộ (lịch hay thủ công) có `recomputeJobId`, nếu bản hôm nay là `insufficient_data` thì xếp job `regenerate` với khoá `<user>:<ngày>:morning:<id job tính điểm>`. Đã kiểm guard trên DB thử. | `advice-store.ts`, `morning-advice.ts`, `generate-advice.ts`, `queues.ts`, `advice.service.ts`, `0024_*.sql`, `docs/database-schema.md` | 24f4f0a, 4c6a695 |
| M5 | Chờ cả `recompute-scores` và `recompute-derived` (id tính bằng `recomputeDerivedJobId`). Hàng đợi: `retryLimit 8`, `retryDelay 15`, `retryBackoff`, `retryDelayMax 300`. Lần thử cuối (`retryCount >= retryLimit`, đọc từ metadata) không ném nữa mà sinh từ dữ liệu đang có. `proactive_alerts` luôn được ghi, kể cả khi bỏ ghi bản sáng. | `generate-advice.ts`, `queues.ts`, `morning-advice.ts` | 4c6a695 |
| L2 | Đọc `agent_profiles.updated_at` lúc dựng và đọc lại trong transaction ghi; khác nhau thì bỏ ghi (`profile_changed`). PUT hồ sơ xoá bản sáng của hôm nay và ngày mai. | `day-advice.ts`, `morning-advice.ts`, `agent-profile.service.ts` | 4c6a695 |
| M3 | Thêm `apps/worker/src/error-text.ts` (tên lỗi và mã, không có `message`), dùng cho `weekly-summary`, `generate-advice` và tick tuần. | `handlers/weekly-summary.ts` | 4c6a695 |
| M4 | Thêm `apps/worker/src/advice/deviation-inputs.ts` (`readDeviationInputs`, `deviationInputsFrom`), có đọc `spo2SleepAvgPct`. `BaselineDeviationDayInput.spo2SleepAvgPct` đi vào `recentReadings`. API re-export; tổng kết tuần dùng chung. Đã sửa comment `baseline-deviation.ts`. | `deviation-inputs.ts`, `recovery-baselines.ts`, `weekly-summary-store.ts`, `baseline-deviation.ts` | 888a106, 4c6a695 |
| L3 | `WeeklyTickMemo` nhớ người đã xong trong tuần và giờ đặt trong 10 phút, nên không mở transaction cho mọi người mỗi phút. Lỗi của một người chỉ ghi log và vòng chạy tiếp; lỗi đọc danh sách người thì vẫn ném. | `apps/worker/src/schedule/fan-out.ts` | 4c6a695 |
| L4 | `dev`, `seed:admin`, `sources:connect-from-env` của api dùng `--filter "@kinetiq/worker..."`. Các script `dev`, `queue:migrate`, `schedule:*`, `spike:pgboss` của worker dùng `"@kinetiq/worker^..."` vì trước đó chỉ build `db`. | `apps/api/package.json`, `apps/worker/package.json` | 4c6a695 |
| L5 | `infra/beta/compose.yaml` truyền `ANTHROPIC_API_KEY` và `ADVICE_MODEL` cho `kinetiq-worker`. Env example của worker có `ADVICE_MODEL=`. Đã bỏ `ADVICE_MODEL` khỏi env example của API (API không gọi Claude cho lời khuyên). | infra, `.env.example` | 4c6a695 |
| L7 | `HabitImpactsService.now` dùng `serverNow()`. | `apps/api/src/me/habit-impacts.service.ts` | 4c6a695 |
| Dưới 18 | `minimumAge = max(0, năm − năm sinh − 1)`, tức `năm − năm sinh ≤ 18` là dưới 18. | `day-advice.ts`, spec §10.9 | 4c6a695 |
| QA mục 5 | Thân PUT thiếu trường thì trả câu `Thiếu trường injuries (chấn thương).`, không trả câu giới hạn. | `agent-profile-body.pipe.ts` | 4c6a695 |
| Ghi chú nhỏ | Thêm `boxing: "quyền anh"` vào nhãn môn. | `safety-copy.ts` | 888a106 |
| L6, L8, L9 | Không sửa, theo quyết định. Prompt vẫn ghi rõ phần dữ liệu không phải chỉ dẫn. | | |

Test mới dạng `it.todo` tiếng Việt nằm trong `advice.test.ts`, `safety.test.ts`, `recommend.test.ts`, `number-guard.test.ts`, `write-advice.test.ts`, `morning-message.test.ts`, `generate-advice.test.ts`, `fan-out.test.ts`, `weekly-summary.test.ts`, `advice.service.test.ts` (mới), `agent-profile-body.pipe.test.ts`, `habit-impacts.service.test.ts` và `recovery-baselines.test.ts`. Đã cập nhật hai test cũ có kỳ vọng `{12,12}` và `{10,10}`. Test của `write-advice` nay theo đầu ra chỉ có lý do.

## Nghiệm thu

- `pnpm -r build`, `pnpm -r typecheck`: xanh.
- `pnpm -r lint`: chỉ còn cảnh báo cũ ở `garmin-key-form.tsx`.
- Test từng gói đều xanh:

  | Gói | Số test qua |
  |---|---|
  | contracts | 101 |
  | db | 21 |
  | sources | 40 |
  | scoring | 240 |
  | agent | 31 |
  | worker | 82 |
  | api | 292 |
  | web | 552 |

- DB thử `kinetiq_e8_fixes`: migrate tới 25 migration, `queue:migrate` xong. `rls:check` báo đạt 27 bảng. `isolation:check` đạt 253/253.
  - Đã kiểm thứ tự upsert `replace`/`upgrade` bằng một test tạm rồi xoá test đó.
  - Đã xoá DB thử. Không có tiến trình nào còn chạy.

## Mục 7 (nhu cầu ngủ theo tuổi)

- Spec §5.1 có nền theo tuổi: 14–17 tuổi là 510 phút, 18–64 tuổi là 450, từ 65 tuổi là 420.
- Code có áp: `packages/scoring/src/sleep.ts:55-64` (`sleepNeedBaseMin` của người dùng thắng; không có thì tính theo `năm − birth_year`). Worker đọc `birthYear` ở `apps/worker/src/scores/score-store.ts:168`.
- 7g39p của QA nhiều khả năng là điểm `scores` đã lưu trước khi đổi `birth_year` bằng SQL, nên chưa được tính lại.
- Còn một chỗ lệch nhỏ chưa sửa vì không được đổi công thức điểm: nhu cầu ngủ tính tuổi theo hiệu năm (không bảo thủ), còn lớp an toàn dùng `≤ 18`.

## Câu hỏi còn mở

- `ensureQueues` chỉ tạo hàng đợi còn thiếu, nên option mới của `generate-advice` không áp cho hàng đợi đã có. Lần thử cuối vẫn đúng vì đọc `retryLimit` của chính job.
- `stop_grace_period: 40s` của worker vẫn ngắn hơn một lượt gọi Claude tối đa. Job bị dừng giữa chừng sẽ được pg-boss thử lại và ghi lại an toàn. Chưa đổi.
- Chưa chạy `drizzle-kit migrate` đối chiếu DB thật; theo yêu cầu, không đụng DB `kinetiq`.
