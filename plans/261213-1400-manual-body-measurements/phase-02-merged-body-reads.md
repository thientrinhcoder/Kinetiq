---
phase: 2
title: "Đọc gộp theo lần đo mới nhất"
status: completed
priority: P1
effort: "5h"
dependencies: [1]
---

# Phase 2: Đọc gộp theo lần đo mới nhất

## Goal
Mọi chỗ đọc chỉ số `body.*` đều dùng một quy tắc: với từng chỉ số, lấy dòng mới nhất có giá trị không sau ngày đang xem. Hai nguồn cùng ngày thì `manual` thắng. Kết quả trả kèm nguồn và ngày đo.

## Files to Create / Modify
- Create: `apps/api/src/metrics/body-merge.ts`. Chứa hàm thuần `mergeLatestBody(rows, heightCm)`, trả `{ [code]: { value, source, measureDate } }`, và `mergeBodyByDate(rows)` cho chuỗi xu hướng.
- Modify: `apps/api/src/metrics/screen-reads.ts`. `readLatestBody` đọc các dòng ≤ ngày (tối đa 365 ngày gần nhất, cả hai nguồn) rồi gộp. Không còn `limit 1` theo cả dòng.
- Modify: `apps/api/src/metrics/build-trend.ts`. Nguồn `body.*` gộp theo ngày để không trả hai điểm cho một ngày.
- Modify: `apps/api/src/metrics/build-fitness-body.ts` và nơi trả ô chỉ số. Thêm `source` và `measuredOn` vào ô `body.*`.
- Modify: `packages/contracts/src/…`, hợp đồng của màn chỉ số. Thêm trường nguồn không bắt buộc cho `body.*`, ví dụ `provenance: { source: "garmin" | "manual", date: "2026-12-05" }`.

## Tasks & Steps
1. Viết `mergeLatestBody` kèm test trước:
   - Garmin 10/12 chỉ có `weightKg = 69,1`, còn lần khám 05/12 có `weightKg = 68,4` và `bodyFatPct = 22,5`. Kết quả: cân nặng 69,1 (Garmin, 10/12), tỷ lệ mỡ 22,5 (Nhập tay, 05/12).
   - Hai nguồn cùng ngày 05/12: lấy dòng `manual`.
   - BMI của dòng `manual` = cân nặng / (chiều cao m)². Hồ sơ không có chiều cao thì BMI là null. BMI của Garmin giữ nguyên số Garmin gửi.
2. Đổi `readLatestBody` và người gọi nó sang kết quả đã gộp.
3. Trong `build-trend`, tách `body.*` khỏi `columnSources` thành một loại nguồn riêng. Nguồn này đọc theo khoảng ngày, nhóm theo ngày và chọn `manual` trước.
4. `readEverSeen` của `body.*` giữ như cũ (có dòng của nguồn nào cũng tính là có).

## Verification
- `pnpm --filter @kinetiq/api test -- metrics`.
- Dùng DB local có một dòng `manual` và một dòng Garmin: gọi `GET` màn chỉ số Cơ thể và kiểm tra `provenance`.
