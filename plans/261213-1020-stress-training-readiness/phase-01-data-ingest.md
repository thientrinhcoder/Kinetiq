---
phase: 1
title: "Nạp thêm dữ liệu"
status: completed
---

# Phase 01: Nạp thêm dữ liệu

## Việc

1. **Thời gian theo mức stress của Garmin:** chuẩn hoá thêm các trường sau của `daily-summaries: data[].stress`
   vào `daily_metrics`:
   - `maxLevel`
   - `rest`, `low`, `medium`, `high`, `activity`, `uncategorized` (`*DurationInMillis`, lưu theo giây)
   - `qualifier`
2. **Training Load từng buổi:** chuẩn hoá `activityTrainingLoad` từ `activities-search` vào `activities`.
3. **VO2 max:**
   - Thêm endpoint `vo2max` vào `packages/sources/src/garmin/endpoints.ts`. Đường dẫn và dạng dữ liệu xem
     `docs/garmin-connect-data-catalog.md` mục fitness và `tools/garmin-spike`.
   - Lưu vào bảng mới, mỗi ngày một dòng (`vo2MaxPreciseValue`, `vo2MaxValue`, `calendarDate`).
   - Cập nhật máy chủ giả lập `tools/garmin-fake` nếu test cần.
4. **Migration:** viết migration mới, nối tiếp `0013`. Sao lưu `kinetiq_e3_real` trước khi áp. Nạp lại dữ liệu cũ
   từ `raw_payloads` bằng script renormalize đã có. VO2 max cần gọi Garmin thật bằng lệnh `sync` hoặc
   `backfill` có sẵn, trong giới hạn 30 ngày Garmin cho phép.
5. Cập nhật `docs/garmin-connect-data-catalog.md` và `docs/database-schema.md`.

## Kiểm

- Test cạnh code.
- Số dòng đã nạp, ghi vào `evidence/data-ingest.txt`.
- Cổng CI xanh.
