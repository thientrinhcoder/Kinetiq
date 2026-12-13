# Manual test #232: spike hiệu chỉnh Năng lượng trên dữ liệu thật

Luồng `be-today-spikes`; dùng chung database và cách dựng với [226](./226-stress-spike.md) (làm MT-226-01 và
MT-226-03 trước). Kết quả: [docs/spikes/stress-energy-calibration-30d.md](../../../docs/spikes/stress-energy-calibration-30d.md).
Chỉ tiêu §12.3: Spearman Năng lượng lúc dậy ↔ Body Battery cao nhất ngày ≥ 0,60; Năng lượng lúc đi ngủ ↔ Body
Battery thấp nhất ngày ≥ 0,50. **Không gọi Garmin**, không đổi tham số, chỉ số tổng hợp.

| Mã | Bước | Kết quả mong đợi | Lần chạy 12/12/2026 |
|---|---|---|---|
| MT-232-01 | Kiểm dữ liệu: ngày có `summary->>'atWake'`, `atBed` của `derived_days` kind `energy`; `body_battery_max`, `body_battery_min` của `daily_metrics` | Ghi số ngày dùng được | 84 ngày; `atWake` 76, `atBed` 83; Body Battery cao nhất và thấp nhất 84/84. Không có chuỗi Body Battery theo thời gian (thiếu endpoint `body-battery`) |
| MT-232-02 | Spearman `atWake` ↔ `body_battery_max` (84 ngày và 30 ngày gần nhất) | ≥ 0,60 | 0,68 (n 76), 0,71 (n 29): Đạt |
| MT-232-03 | Spearman `atBed` ↔ `body_battery_min` | ≥ 0,50 | 0,4999 (n 83), 0,37 (n 29): sát ngưỡng ở 84 ngày, không đạt ở 30 ngày; đề xuất ở báo cáo spike |
| MT-232-04 | Chỉ ngày `ready` (bỏ 3 ngày `calibrating`) | Ghi số kèm n | wake 0,66 (n 73), bed 0,47 (n 80) |
| MT-232-05 | Báo cáo và không đổi tham số | `docs/spikes/stress-energy-calibration-30d.md` có mục đề xuất; `git diff packages/scoring/src/params` trống | Đạt |
| MT-232-06 | Kết luận `vigorousDaysAvg`, `vigorousMinutesAvg` (`fitness-age`) | Ghi trong báo cáo luồng | `raw_payloads` của `kinetiq_e5_real` không có `fitness-age`; dùng payload thật `data/spike/owner/fitness-age/2026-11-14.json`: cả hai là trung bình theo tuần trên 6 tuần (`numOfWeeksForIm 6`). `vigorousMinutesAvg 42,3` khớp đúng tổng phút mạnh 04/10–14/11 chia 6. `vigorousDaysAvg 1,1` là số ngày mạnh mỗi tuần theo ngưỡng của Garmin (13 ngày có phút mạnh chia 6 là 2,2, nên ngưỡng ngày không phải "> 0 phút") |
