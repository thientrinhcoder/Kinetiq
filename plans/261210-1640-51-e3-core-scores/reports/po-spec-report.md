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
