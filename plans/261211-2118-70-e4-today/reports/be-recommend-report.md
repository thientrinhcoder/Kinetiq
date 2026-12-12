# Báo cáo luồng `be-recommend` (#73)

Nhánh `feat/e4-be-recommend`. Hàm thuần `recommend()` và `evaluateAlerts()` đã xong, script `recommend:demo` chạy 58 ca, 0 FAIL.

## Đã làm

- `packages/scoring/src/alerts.ts`: `evaluateAlerts()` cho dấu hiệu ốm (cờ truyền vào từ `illnessSignsForDay`), `hrv_low_streak`, `rhr_high_streak`, `resp_high`. Chuỗi phải liền ngày và kết thúc đúng ngày đang xét; thiếu số đo hoặc nền đang học thì ghi `skipped` kèm lý do. Không có `rhr_very_high`, `spo2_low`, `temp_high`, không có câu "nên đi khám".
- `recommend/recommend.ts`, `copy.ts`, `params.ts`: §10.1 (không có phần khám, không có `agent_profiles`), §10.2 đủ sáu dòng, §10.3, §10.4, §10.5. §10.6, §10.7 luôn ghi `facts.skipped`.
- `alerts.test.ts`, `recommend/recommend.test.ts`: chỉ `it.todo` tiếng Việt, không có thân test.
- `scripts/recommend-demo.ts`, script `recommend:demo`: 58 ca (mọi dòng §10.2, ca thường và biên của §10.3–§10.5, ACWR 1,3, Strain 14, nợ ngủ 60, độ đều 70, z HRV −1,0, ưu tiên, thiếu đầu vào, `insufficient_data`, lỗi, tính xác định). Mỗi ca kiểm `RecommendationSchema`, độ dài headline ≤ 36 và dòng đầu ≤ 70, và chạy hai lần so kết quả.
- Spec §10: thêm đoạn "Phạm vi E4". `manual-tests/73-recommendation-rules.md` có MT-73-01..15.

## Thay đổi hợp đồng (được điều phối cho phép)

`RecommendationAlertSchema` thêm `baseline: number | null` cùng đơn vị với `series` (HRV theo ms, làm tròn một chữ số; dấu hiệu ốm là `null`). `fixtures/today.ts`: cảnh báo HRV có `baseline: 61`. Chỉ thêm, không đổi trường khác. `RecommendInput` không đổi.

## Quyết định cần biết

- Alert hrv/rhr/resp là driver riêng và đều áp trần 8 (dòng 1 của §10.2). Thứ tự driver: ốm, HRV, nhịp nghỉ, nhịp thở, đỏ, chuỗi Strain (chỉ dải xanh), vàng, xanh tải cao, xanh. Nhiều cảnh báo cùng bật đều nằm trong `facts.alerts` và có dòng `recovery` riêng.
- Chuỗi Strain ≥ 14 ở dải vàng giữ driver vàng nhưng chặn `max` ở 12.
- "z_sleep âm nhất" = z_sleep < 0 và ≤ z_hrv, z_rhr, z_rr tính được của ngày (hòa thì tính giấc ngủ); z_sleep tính từ `sleepScore` theo §4.1.
- Cảnh báo dùng nền hiện tại cho cả 3 ngày (chưa có nền theo từng ngày).
- Thiếu Hồi phục thì luôn `insufficient_data`, kể cả khi có cờ ốm; `facts.alerts` vẫn được điền.
- Giờ ngủ sau nửa đêm: hạn cà phê, ăn tối quay vòng 24 giờ (00:30 cho 16:30 và 21:30).
- Tên môn tiếng Việt chỉ cho chạy bộ, đạp xe, bơi, chèo thuyền, leo núi; môn khác nói "theo môn quen".
- Không đổi tham số công thức điểm nên không tăng `ALGO_VERSION`; ngưỡng riêng của §10 nằm ở `recommend/params.ts`.
- Đầu vào sai (Hồi phục ngoài 0–100, dải không khớp điểm, cân nặng không dương, giờ ngủ hoặc ngày sai dạng) ném `RangeError`.

## Kiểm chứng

Xem phần cuối báo cáo của phiên điều phối: lệnh đã chạy và kết quả ghi ở thông điệp bàn giao.
