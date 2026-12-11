# Báo cáo luồng `be-strain` (#63): Strain ngày và từng buổi, tải cơ bắp

Nhánh `feat/e3-be-strain`, ngày 11/12/2026. Kịch bản kiểm thử:
[manual-tests/63-strain.md](../manual-tests/63-strain.md).

## Đã làm

### `packages/scoring/src/` (hàm thuần, không I/O)

| Tệp | Nội dung |
|---|---|
| `strain.ts` | `resolveHrMax`, `heartRateReserve`, `trimpPerMinute`, `trimp`, `zoneReserveMidpoints`, `zoneTrimp`, `strainFromTrimp`, `muscularLoadKg`, `computeDayStrain` trả `StrainResult` kèm `components`; kiểu `DayStrainInput`, `TrimpParams`, `HrReserveParams`, `HrMaxResolution` |
| `strain.test.ts` | 15 test chạy thật, 7 `it.todo` |
| `scripts/strain-demo.ts`, `scripts/fixtures/strain-sample.json` | Lệnh `pnpm --filter @kinetiq/scoring strain:demo [-- <JSON>]`; mẫu khai báo theo đoạn đều, dựng 1 phút/mẫu |
| `index.ts` | Thêm `export * from "./strain.js";` |
| `package.json` | Thêm script `strain:demo` |

Không sửa `params/v1.ts`, `types.ts`, `baseline.ts`, `validate.ts`. Không tạo `load.ts`, `target-strain.ts`,
`hr-zones.ts`.

### Đầu vào `computeDayStrain`

```ts
{ day: DayHrInput; profile: ProfileInput; hrRestBpm: number | null; maxHr28dBpm: number | null; bodyWeightKg: number | null }
```

`day.window` là `[dậy D, đi ngủ đêm D)` do lớp gọi cắt; độ phủ đeo tính trên chính cửa sổ này (giờ thức).

## Quyết định áp và cách hiểu

- **HRmax** (quyết định 11/12/2026): `profile.hrMaxBpm` → `208 − 0,7 × tuổi` → `maxHr28dBpm` kèm cờ
  `default_profile_used`. Tuổi = năm của ngày D − `birthYear` (hồ sơ chỉ có năm sinh, sai tối đa 1 tuổi,
  tức ≤ 0,7 bpm). Không có cả ba thì HRmax `null`.
- **HRrest** = `hrRestBpm` lớp gọi truyền (μ nền nhịp nghỉ). Thiếu HRrest, thiếu HRmax hoặc HRmax ≤ HRrest:
  không tính được TRIMP, Strain ngày và từng buổi = 0; tải cơ bắp vẫn tính.
- **TRIMP §6.2**: bỏ mẫu ngoài 30–230 bpm trước, sắp theo thời điểm. Δt = phút tới mẫu kế trong toàn chuỗi,
  tối đa 5 phút; mẫu cuối chuỗi không cộng (cùng quy ước `wearCoverage` của `validate.ts`). Mẫu x < 0,30 vẫn
  làm "mẫu kế" cho mẫu trước nhưng không cộng.
- **Strain từng buổi**: cùng công thức, chỉ cộng mẫu trong `[start, start + duration)`, Δt cắt ở cuối buổi.
  Mẫu kế vẫn tìm trong toàn chuỗi ngày; nếu chỉ lấy tập mẫu của buổi thì mẫu cuối buổi mất 1 phút (45 mẫu
  chỉ còn 44 phút, Strain 9,64 thay vì 9,8). Strain ngày tính lại từ toàn bộ mẫu, không cộng Strain buổi.
- **Dự phòng theo vùng** áp khi ngày **không có mẫu hợp lệ nào**: TRIMP buổi = Σ_z (giây_z / 60) × x_z ×
  0,64 × e^(b·x_z), Strain ngày = thang của Σ TRIMP các buổi, cờ `activities_only`. Quy tắc đổi `x_z`:
  - có `profile.hrZoneFloorsBpm` (vùng Garmin, ngưỡng dưới vùng 1–5 theo nhịp): vùng z là `[ngưỡng z,
    ngưỡng z+1)`, vùng 5 lên tới HRmax; nhịp giữa vùng đổi sang % dự trữ bằng `heartRateReserve` (kẹp 0–1);
  - không có: điểm giữa vùng Karvonen §8 (`HR_ZONES`, đã là % dự trữ) = 0,55; 0,65; 0,75; 0,85; 0,95.
  - Ngưỡng x ≥ 0,30 vẫn áp cho `x_z`.
- **Độ phủ đeo** dùng `wearCoverage(samples, day.window)` của `validate.ts`; < 60% gắn `low_wear_coverage`,
  Strain vẫn tính. Cửa sổ rỗng thì độ phủ 0.
- **Tải cơ bắp §6.4**: Σ lần × kg theo hiệp; bài không tạ (`weightKg = null`) dùng 0,5 × cân nặng. Chưa có
  cân nặng thì **bỏ hiệp không tạ** (`muscularLoadKg` trả `skippedSets`). Hiệp có lần ≤ 0 hoặc tạ ≤ 0 bỏ
  qua. Chỉ hiển thị, không cộng vào Strain (test kiểm Strain không đổi khi thêm hiệp).
- **`components`**: `trimp` (trimp), `hr_max` (bpm), `hr_rest` (bpm), `wear_coverage` (ratio),
  `muscular_load` (kg). `value` giữ số thực, làm tròn để hiển thị (§2.5) do lớp trên.

## Kiểm chứng

- Test vector §13: buổi chạy TRIMP 87,8, Strain 9,794 → 9,8; ngày có đi bộ TRIMP 111,77, Strain 11,046 →
  11,0 (sai số ±0,05); đi bộ TRIMP 23,97 (đặc tả ghi 24,0).
- Đơn điệu: dãy TRIMP 0 → 10⁶ cho Strain không giảm, kẹp 0–21; thêm phút tập làm Strain ngày không giảm.
  Bảng mẫu §6.3 (15/50/112/250/600) khớp.
- `pnpm install`, `pnpm build && pnpm lint && pnpm typecheck && pnpm test`: xanh (lint còn 1 cảnh báo có sẵn
  ở `apps/web/src/components/garmin/garmin-key-form.tsx`, ngoài phạm vi luồng này).
- `strain:demo` và các biến thể MT-63-06..10 đã chạy, số trong kịch bản lấy từ đầu ra thật.

## Cần luồng khác hoặc PO xem

1. **Cân nặng chưa có trong `ProfileInput`**: hàm nhận `bodyWeightKg` riêng. Lớp gọi (worker) cần nguồn
   cân nặng; chưa có thì tải cơ bắp bỏ các hiệp không tạ.
2. **Chưa có cờ riêng** cho "không tính được Strain vì thiếu HRmax/HRrest" và "bỏ hiệp không tạ vì thiếu
   cân nặng". `StrainResult.value` kiểu `number` nên trả 0. Nếu cần hiển thị, phải thêm `ScoreFlag` ở
   `types.ts` (ngoài quyền sở hữu tệp).
3. **Dữ liệu tập sức mạnh**: `ActivityInput.strengthSets` đã có trong kiểu; worker cần đổ hiệp từ dữ liệu
   chuẩn hoá. Chưa có thì truyền mảng rỗng, tải cơ bắp 0.
4. **Ngày có mẫu nhưng một buổi tập không có mẫu nào** trong khoảng của nó: buổi đó TRIMP 0 (dự phòng vùng
   chỉ áp khi cả ngày không có mẫu, đúng chữ đặc tả). PO xem có muốn áp dự phòng vùng cho riêng buổi đó.
5. **`avgHrBpm`** của buổi tập chưa dùng: đặc tả không nêu dự phòng theo nhịp trung bình.
6. **Nhịp cao nhất 28 ngày** do lớp gọi tính (worker), hàm không tự tính.

## Chưa làm

- Ca `it.todo` trong `strain.test.ts` (độ phủ thấp, thiếu HRmax/HRrest, vùng Garmin, buổi không mẫu, mẫu
  trùng thời điểm, buổi cuối ngày). Phần lớn đã kiểm tay qua MT-63-04, 08, 09, 10.
- Journal tự động của quy trình không ghi (ngoài quyền sở hữu tệp của luồng).
