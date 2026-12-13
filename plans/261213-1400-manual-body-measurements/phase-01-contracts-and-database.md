---
phase: 1
title: "Hợp đồng và database"
status: completed
priority: P1
effort: "4h"
dependencies: []
---

# Phase 1: Hợp đồng và database

## Goal
`body_measurements` nhận được dòng `manual`, cân nặng cũ trong hồ sơ chuyển thành một lần khám, và hợp đồng có kiểu cho số đo tự nhập.

## Files to Create / Modify
- Modify: `packages/db/src/schema/health.ts`. Thêm `bodyMeasurementSources = ["garmin", "manual"]` và chỉ dùng cho CHECK của `body_measurements`. Bỏ `weightKg` khỏi `profiles` cùng `profiles_weight_kg_check`. Bảng khác vẫn dùng `dataSources`.
- Create: `packages/db/drizzle/0021_body_measurements_manual.sql` cùng snapshot do `drizzle-kit generate` sinh ra.
- Create: `packages/contracts/src/body-measurements.ts`. Gồm `BodyMeasurementSource`, khoảng hợp lệ của từng trường, `ManualBodyMeasurementSchema` và `UpsertBodyMeasurementRequestSchema`.
- Modify: `packages/contracts/src/scores.ts`. Bỏ `weightKg` khỏi `ProfileSchema` và `UpdateProfileRequest`. Gửi `weightKg` tới `PATCH /api/me/profile` thì nhận 400.
- Modify: `apps/api/src/scripts/isolation-fixtures.ts` nếu fixture đang đặt `profiles.weight_kg`.

## Tasks & Steps
1. **Sao lưu trước khi đổi schema:** chạy `pg_dump` DB local `kinetiq` ra `plans/261213-1400-manual-body-measurements/backup/` (thư mục này không commit). Xem cách trong memory "Dữ liệu thật ở DB local kinetiq".
2. Khoảng hợp lệ của các trường tự nhập. Phòng khám ghi một chữ số thập phân.

   | Trường | Khoảng |
   |---|---|
   | cân nặng | 30–250 kg (trùng `WEIGHT_KG_RANGE`) |
   | tỷ lệ mỡ | 2–70 % |
   | khối lượng cơ | 10–120 kg |
   | khối lượng xương | 0,5–10 kg |
   | tỷ lệ nước | 20–80 % |
   | mỡ nội tạng | 1–59, số nguyên (thang InBody và Tanita) |
   | tuổi trao đổi chất | 10–100, số nguyên |

   Ngày đo không được sau hôm nay (giờ Việt Nam), và mỗi lần khám phải có ít nhất một chỉ số.
3. Migration 0021 làm các bước sau trong một giao dịch:
   - Đổi `body_measurements_source_check` thành `source in ('garmin','manual')`.
   - Thêm CHECK `body_measurements_manual_raw_check`: dòng `manual` có `raw_payload_id is null`.
   - Chép cân nặng cũ: `insert into body_measurements (user_id, source, measure_date, weight_kg) select user_id, 'manual', (created_at at time zone 'Asia/Ho_Chi_Minh')::date, weight_kg from profiles where weight_kg is not null on conflict do nothing`.
   - Drop `profiles_weight_kg_check` rồi drop `profiles.weight_kg`.
   - Ghi chú cách lùi trong đầu tệp: chép ngược dòng `manual` mới nhất của mỗi người vào `profiles.weight_kg`.
4. Không cần policy mới vì RLS của `body_measurements` (0014) đã cho người dùng ghi dòng của chính họ. Vẫn chạy `check-rls-coverage` để chắc chắn.
5. Kiểm tra `normalized-store.ts` để chắc đồng bộ Garmin chỉ xoá hay ghi đè dòng `source = 'garmin'`. Lúc dò, lệnh xoá dòng cũ đã lọc theo `scope.source`. Thêm test giữ hành vi này.

## Verification
- `pnpm --filter @kinetiq/db test` và `pnpm --filter @kinetiq/contracts test`.
- Chạy migration trên DB local rồi đối chiếu: `select count(*) from profiles where weight_kg is not null` trước khi chạy phải bằng số dòng `manual` sau khi chạy.
- Test mới ở `normalized-store`: sau một lần đồng bộ Garmin cùng ngày, dòng `manual` vẫn còn nguyên.
