# Báo cáo luồng `po-spec` (#53, #54)

Ngày 10/12/2026 · worktree `.worktrees/po-spec` · nhánh `feat/e3-po-spec` (cắt từ `4eeb872`) · chỉ
commit cục bộ.

## Kết quả

| Story | Giao | Trạng thái |
|---|---|---|
| #54 | Mục **3.2 Ca biên** trong `docs/health-metrics-formula-spec.md` (sau §3.1): 3.2.1 đêm thiếu dữ liệu (không đeo, thiếu HRV, giấc < 180 phút), 3.2.2 ngủ trưa (kể cả dài hơn giấc chính), 3.2.3 ca đêm (08:00–15:30, hai đoạn), 3.2.4 lệch múi giờ khi đi xa (v1 giữ `Asia/Ho_Chi_Minh`, ghi hạn chế), 3.2.5 đổi thiết bị giữa chừng, 3.2.6 đối chiếu với code. Mỗi ca có quy tắc, ví dụ giờ Việt Nam, điểm nào tính, nhãn | Xong, chờ chủ dự án duyệt cùng #53 |
| #54 | Changelog §14 thêm dòng "1.1.0 (làm rõ)" PATCH; dòng ngày cập nhật ở đầu tệp; tham chiếu từ §2.1, §2.2 tới 3.2 | Xong |
| #53 | `reports/po-spec-signoff.md`: checklist §2–§11 (đã đọc, khớp §11 và `params/v1.ts`, khớp cột `schema/health.ts`), 20 điểm cần quyết (Q1–Q20) có ví dụ và đề xuất, ghi chú AC "v1.0.0" → 1.1.0, bảng lựa chọn và dòng ký để trống | Xong, **chờ chủ dự án ký** |
| #53, #54 | `manual-tests/53-54-spec-review.md`: MT-53-01 … MT-53-06, MT-54-01 … MT-54-10, đối chiếu bằng `physiologicalDayWindow`, `napUnionSeconds`, `normalizeGarmin` và hằng số v1.ts, không cần DB hay mạng | Agent PO chạy thử: đạt |

Theo yêu cầu của phiên điều phối (giữa luồng), thêm hai quy tắc hiển thị vào đặc tả dưới dạng bổ sung
PATCH đánh dấu "chờ chủ dự án duyệt": dải xếp trên giá trị đã làm tròn (§2.5, Q4) và ranh giới mức
Strain < 6 · 6–< 10 · 10–< 14 · 14–< 18 · ≥ 18 (§6.3, Q20).

Không đổi tham số §11 (so byte với `4eeb872`), không đổi `algo_version` (1.1.0), không chép số đo thật
(mọi số là minh hoạ).

## Chỗ lệch phát hiện khi đối chiếu code

1. **HRmax (Q1, quan trọng).** Plan chọn `daily_metrics.max_hr_bpm`, nhưng cột này là nhịp cao nhất
   trong ngày (`heart-rate-daily: maxHeartRate`), không phải HRmax người dùng đặt
   (`heart-rate-zones: maxHeartRateUsed`) như §6.1. Ngày nghỉ có nhịp cao nhất 118 làm TRIMP đi bộ gấp
   gần 4 lần. Luồng `be-strain` (#63) cần quyết định này trước khi cài.
2. **Khung 03:00–14:00 (Q2).** `normalizeGarmin` lưu mọi giấc Garmin chọn vào `sleeps`, và
   `apps/worker/src/sync/strain-input.ts`, `changed-days.ts` truyền `sleep_end` của mọi bản cho
   `physiologicalDayWindow`. Theo §2.1 và 3.2, giấc kết thúc ngoài khung (ca đêm, đi châu Mỹ) không phải
   giấc ngủ chính: tầng tính điểm (#55, #66) phải truyền `null`. MT-54-05 chứng minh.
3. **Cửa sổ Strain (Q12).** Hàm trả `[dậy D, dậy D + 1)`, gồm giấc ngủ đêm; §2.1 nói tới lúc ngủ.
4. **Ngày của giấc trưa (Q17)** theo ngày lịch, lệch ngày sinh lý với giấc bắt đầu 00:00 tới giờ dậy.
5. **`daily_metrics.metric_date`** của nhịp nghỉ, bước chân theo `calendarDate` Garmin (giờ thiết bị),
   khác ngày Việt Nam của `sleeps` khi ở múi giờ lệch lớn (ví dụ Honolulu).
6. **Ngưỡng §9 (Q13)** cần cho trần 40 không có trong §11 lẫn v1.ts.
7. **Cờ mới (Q18):** `ScoreFlag` chưa có cờ cho "Chưa có giấc ngủ chính đêm qua" và "đổi thiết bị";
   trạng thái của #56 chỉ có ba lý do.

## Việc cho luồng khác

| Luồng | Việc |
|---|---|
| Điều phối | Thêm cờ `ScoreFlag` cho hai trường hợp ở mục 7 (chỉ thêm) sau khi chủ dự án duyệt Q18; gửi Q1 cho `be-strain` trước đợt 3 |
| `be-baseline` (#55) | Nền theo từng chỉ số (Q9); đặt lại nền khi đổi thiết bị (3.2.5) |
| `be-sleep` (#61) | Ngủ trưa của ngày sinh lý D trừ vào đêm kết thúc D + 1; giấc Garmin kết thúc ngoài khung tính như ngủ trưa; nợ ngủ `t = 0` cho đêm thiếu (Q8, tạm) |
| `be-strain` (#63), `be-recompute` (#66) | Q1, Q12; truyền `null` cho `physiologicalDayWindow` khi `sleep_end` ngoài 03:00–14:00 |
| `ds-calibration` (#56), `ds-score-bands` (#59) | Nhãn "Chưa có giấc ngủ chính đêm qua"; dải theo số đã làm tròn (Q4); ranh giới mức Strain (Q20) |

## Câu hỏi còn mở cho chủ dự án

Cần quyết trước đợt 3: Q1 (nguồn HRmax), Q2 (ca đêm), Q4 (dải theo số hiển thị), Q5 (biên ACWR), Q12
(cửa sổ Strain), Q13 (ngưỡng §9), Q20 (mức Strain). Chi tiết và đề xuất ở
[po-spec-signoff.md](./po-spec-signoff.md) mục 2; ký ở mục 4.

## Kiểm tra đã chạy

- Mọi lệnh của `manual-tests/53-54-spec-review.md` chạy trên worktree này (Node 22.20, sau
  `pnpm install` và build `@kinetiq/sources`), kết quả khớp cột "Mong đợi".
- Không chạy `pnpm lint/typecheck/test/build` vì luồng chỉ sửa Markdown.

## Cập nhật 11/12/2026: áp quyết định của chủ dự án

Đã merge `feat/e3-core-scores` (fast-forward) trước khi sửa.

| Q | Quyết định | Đã sửa |
|---|---|---|
| Q1 | HRmax từ `heart-rate-zones` (`maxHeartRateUsed`); thiếu thì `208 − 0,7 × tuổi`; thiếu tuổi thì nhịp cao nhất 28 ngày kèm `default_profile_used`; không dùng `daily_metrics.max_hr_bpm` | Spec §3 (dòng hồ sơ, chú thích `**`), §6.1; `plan.md` (bảng quyết định, bảng rủi ro) |
| Q2 | Giấc ngủ chính là giấc Garmin chọn, gắn vào ngày dậy ở bất kỳ giờ nào; mốc 04:00 chỉ khi không có dòng `sleeps` | Spec §2.1, §3.2 (quy tắc 1–4), 3.2.1–3.2.4, 3.2.6; `phase-02-baseline-explain-ui.md` (mô tả `physiological-day.ts`) |
| Q12 | Strain ngày D cắt ở `sleep_start` của dòng `sleeps` ngày D + 1, không có thì 04:00 ngày D + 1 | Spec §2.1, §3.2 quy tắc 4, 3.2.6 |
| Q4, Q20 | Duyệt dải theo số đã làm tròn và ranh giới mức Strain | Spec §2.5, §6.3: "duyệt 11/12/2026" |
| Q5 | Biên ACWR | Spec §7 |
| Q13 | Hằng `ALERTS` theo §9 | `packages/scoring/src/params/v1.ts` (chỉ thêm) |
| Q18 | Cờ `no_main_sleep`, `device_changed` | `packages/scoring/src/types.ts`, `packages/contracts/src/scores.ts` (chỉ thêm); thêm hai lời vào `SCORE_FLAG_LABELS` trong `apps/web/src/lib/scores/explain.ts`, vì `Record<ScoreFlag, string>` bắt buộc đủ khoá, thiếu thì typecheck đỏ |

Changelog §14 thêm dòng 11/12/2026, không tăng `algo_version` vì chưa có điểm nào được lưu. §11 vẫn giống
hệt bản ở `4eeb872`. Checklist ký: tám Q có dòng "Đã quyết 11/12/2026", Q6 không còn áp dụng, Q3 và Q17
đã cập nhật; dòng ký vẫn trống. Kịch bản manual test viết lại cho các ca bị ảnh hưởng (MT-54-05 ngủ ban
ngày, MT-54-07 thay bằng ca cửa sổ Strain, MT-54-08 đi xa, MT-54-10 cờ mới, MT-53-01/02/04/05/06).

Kiểm tra: `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` đều xanh; các lệnh của kịch bản manual
test chạy lại cho kết quả khớp cột "Mong đợi".

Việc còn lại cho luồng khác:

- `PHYSIOLOGICAL_DAY.mainSleepEndWindow` trong `v1.ts` không còn dùng sau Q2 (chỉ được thêm vào tệp này
  nên chưa xoá); phiên điều phối quyết xoá hay giữ.
- `apps/worker/src/sync/strain-input.ts` lấy mẫu tới giờ dậy D + 1; tầng tính Strain (#63, #66) phải cắt
  ở `sleep_start` ngày D + 1.
- Luồng BE đồng bộ `heart-rate-zones` và bảng lưu (Q1).
- `apps/web/src/components/score/score-state.ts` chưa xếp `no_main_sleep` vào nhóm trạng thái nào
  (`UNSCORED_REASONS` chỉ có `missing_hrv`, `main_sleep_too_short`); luồng DS/FE quyết.
