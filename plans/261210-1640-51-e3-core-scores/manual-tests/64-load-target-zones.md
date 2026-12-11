# Manual test #64: Strain mục tiêu, tải 7/28 ngày, vùng nhịp tim cá nhân (BE)

AC của story: theo bảng tham số Spec §11. Luồng `be-load` trong [phase-03](../phase-03-formulas.md);
báo cáo [reports/be-load-report.md](../reports/be-load-report.md). Đặc tả:
[`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md) §2.3, §6.5, §7, §8,
§11, §13.

Quyết định chủ dự án ngày 11/12/2026 áp ở đây:

- Biên ACWR: Tải đang giảm < 0,8; Tối ưu 0,8 ≤ ACWR ≤ 1,3; Cao 1,3 < ACWR ≤ 1,5; Tăng quá nhanh > 1,5.
- Vùng nhịp tim: ưu tiên vùng người dùng đặt trên Garmin (`hrZoneFloorsBpm`); không có thì Karvonen.

Mọi ca chạy hàm thuần, **không cần database, không mở cổng**. Evidence lưu ở
`evidence/64/MT-64-NN.txt` (dán nguyên đầu ra lệnh).

## Chuẩn bị

Ở gốc worktree:

```sh
pnpm install
pnpm build
```

Lệnh in kết quả cho dữ liệu mẫu (đọc `packages/scoring/src/scripts/fixtures/load-sample.json`):

```sh
pnpm --filter @kinetiq/scoring load:demo
```

Lệnh nhận thêm đường dẫn JSON khác cùng dạng: `pnpm --filter @kinetiq/scoring load:demo -- /đường/dẫn.json`.
Chuỗi TRIMP xếp cũ trước, mới sau; phần tử cuối là ngày tính D = 11/12/2026; ngày không vận động là 0.
Số in theo kiểu Việt Nam (dấu phẩy thập phân), tối đa 4 chữ số sau dấu phẩy (chênh 7/28: 2 chữ số;
Strain mục tiêu: 1 chữ số).

## Bảng ca

| Mã | Ca | Lệnh |
|---|---|---|
| MT-64-01 | EWMA 7/28, ACWR, chênh, độ đơn điệu trên chuỗi 8 ngày tính tay | `load:demo` và vitest |
| MT-64-02 | Mãn tính dưới sàn 10 | `load:demo` và vitest |
| MT-64-03 | 28 ngày đều rồi 7 ngày nghỉ: Tải đang giảm | `load:demo` |
| MT-64-04 | 28 ngày đều rồi 7 ngày tập nặng: Cao | `load:demo` |
| MT-64-05 | Biên ACWR 0,8 / 1,3 / 1,5 | `load:demo` và vitest |
| MT-64-06 | Strain mục tiêu test vector §13 | `load:demo` và vitest |
| MT-64-07 | ACWR > 1,3 trừ 2 | `load:demo` |
| MT-64-08 | ACWR < 0,8 và Recovery ≥ 67 cộng 1 | `load:demo` |
| MT-64-09 | Nhật ký ốm/mệt: trần 8 | `load:demo` |
| MT-64-10 | Dải đỏ: trần 10 | `load:demo` |
| MT-64-11 | Chưa có Recovery | `load:demo` và vitest |
| MT-64-12 | Vùng Karvonen, vùng 2 = 132–145 | `load:demo` và vitest |
| MT-64-13 | Vùng Garmin người dùng đặt | `load:demo` và vitest |
| MT-64-14 | Toàn bộ unit test của story | vitest |

Mỗi dòng của lệnh demo bắt đầu bằng mã ca `[MT-64-NN]`; ca biên ACWR in ở mục "Nhãn ACWR".

## MT-64-01: EWMA trên chuỗi 8 ngày

TRIMP 8 ngày 04/12–11/12: 100, 0, 80, 120, 0, 60, 90, 150. Tính tay:

- Cấp tính EWMA_7 (λ = 0,25): bảy ngày đầu là trung bình cộng dồn, ngày 7 = 450 / 7 = 64,2857; ngày 8 =
  0,25 × 150 + 0,75 × 64,2857 = 85,7143.
- Mãn tính EWMA_28: chuỗi ngắn hơn 28 ngày nên là trung bình 8 ngày = 600 / 8 = 75.
- ACWR = 85,7143 / max(75; 10) = 1,1429 → Tối ưu; chênh 7/28 = (1,1429 − 1) × 100 = 14,29%.
- Độ đơn điệu, 7 ngày cuối 0, 80, 120, 0, 60, 90, 150: trung bình 71,4286; Σ(x − TB)² = 19.285,71; độ lệch
  chuẩn tổng thể √(19.285,71 / 7) = 52,4891; độ đơn điệu = 1,3608.

Mong đợi dòng `[MT-64-01]`:

```
8 ngày · cấp tính 85,7143 · mãn tính 75 · ACWR 1,1429 · chênh 7/28 14,29% · Tối ưu (optimal) · độ đơn điệu 1,3608
```

## MT-64-02: Mãn tính dưới sàn 10

Một ngày TRIMP 5: cấp tính = mãn tính = 5; ACWR = 5 / max(5; 10) = 0,5; độ lệch chuẩn 1 ngày = 0 nên độ
đơn điệu không có.

```
1 ngày · cấp tính 5 · mãn tính 5 · ACWR 0,5 · chênh 7/28 -50% · Tải đang giảm (decreasing) · độ đơn điệu —
```

Giao diện hiển thị "Tải 7 ngày thấp hơn 28 ngày 50%".

## MT-64-03: 28 ngày đều rồi 7 ngày nghỉ

28 ngày TRIMP 60 (07/11–04/12), rồi 7 ngày 0 (05/12–11/12). Ngày 28 cả hai EWMA bằng 60. Sau 7 ngày nghỉ:
cấp tính = 60 × 0,75⁷ = 8,009; mãn tính = 60 × (27/29)⁷ = 36,3841; ACWR = 0,2201. Độ lệch 7 ngày cuối = 0
nên độ đơn điệu không có.

```
35 ngày · cấp tính 8,009 · mãn tính 36,3841 · ACWR 0,2201 · chênh 7/28 -77,99% · Tải đang giảm (decreasing) · độ đơn điệu —
```

## MT-64-04: 28 ngày đều rồi 7 ngày tập nặng

28 ngày TRIMP 60 rồi 7 ngày 150. Cấp tính = 150 − 90 × 0,75⁷ = 137,9865; mãn tính = 95,4239 (truy hồi
λ = 2/29 bảy lần từ 60); ACWR = 1,446 → Cao (1,3 < 1,446 ≤ 1,5).

```
35 ngày · cấp tính 137,9865 · mãn tính 95,4239 · ACWR 1,446 · chênh 7/28 44,6% · Cao (high) · độ đơn điệu —
```

## MT-64-05: Biên ACWR

Mong đợi dòng dưới mục "Nhãn ACWR":

```
0,7999 → Tải đang giảm · 0,8 → Tối ưu · 1,3 → Tối ưu · 1,3001 → Cao · 1,5 → Cao · 1,5001 → Tăng quá nhanh
```

## MT-64-06: Strain mục tiêu, test vector §13

Recovery 76, ACWR 0,82 (trong 0,8–1,3, không điều chỉnh). Tâm = 4 + 0,12 × 76 = 13,12 → `13,1`; khoảng
11,62–14,62 → `11,6–14,6`; không có trần.

```
tâm 13,1 · khoảng 11,6–14,6 · trần —
```

## MT-64-07: ACWR > 1,3

Recovery 76, ACWR 1,35: tâm = 13,12 − 2 = 11,12.

```
tâm 11,1 · khoảng 9,6–12,6 · trần —
```

## MT-64-08: ACWR < 0,8 và Recovery ≥ 67

Recovery 70, ACWR 0,7: tâm = 4 + 8,4 + 1 = 13,4.

```
tâm 13,4 · khoảng 11,9–14,9 · trần —
```

## MT-64-09: Nhật ký ốm/mệt

Recovery 80, ACWR 1,0: tâm trước trần 13,6; trần 8 kẹp tâm và hai cận về 8.

```
tâm 8 · khoảng 8–8 · trần 8
```

Khoảng suy biến 8–8 là cách hiểu hiện tại của "Trần" (xem báo cáo, mục rủi ro).

## MT-64-10: Dải đỏ

Recovery 15 (dải đỏ < 34), ACWR 1,0: tâm = 4 + 1,8 = 5,8; trần 10 được ghi nhưng không chạm.

```
tâm 5,8 · khoảng 4,3–7,3 · trần 10
```

## MT-64-11: Chưa có Recovery

```
không có Strain mục tiêu (chưa có Hồi phục)
```

## MT-64-12: Vùng Karvonen

HRrest 54, HRmax 184, dự trữ 130, không có vùng Garmin. Vùng 2: 54 + 0,60 × 130 = 132 đến 54 + 0,70 ×
130 = 145.

```
nguồn karvonen · vùng 1: 119–132 · vùng 2: 132–145 · vùng 3: 145–158 · vùng 4: 158–171 · vùng 5: 171–184
```

## MT-64-13: Vùng Garmin người dùng đặt

Ngưỡng dưới vùng 1–5 trên Garmin: 98, 117, 136, 155, 174; HRmax 184. Vùng i từ ngưỡng i tới ngưỡng i + 1,
vùng 5 tới HRmax. Nguồn là `garmin`, không dùng Karvonen dù có nhịp nghỉ.

```
nguồn garmin · vùng 1: 98–117 · vùng 2: 117–136 · vùng 3: 136–155 · vùng 4: 155–174 · vùng 5: 174–184
```

## MT-64-14: Toàn bộ unit test

```sh
pnpm --filter @kinetiq/scoring exec vitest run src/load.test.ts src/target-strain.test.ts src/hr-zones.test.ts
```

Mong đợi: `Test Files  3 passed (3)`, `Tests  9 passed | 24 todo (33)`. Ca chạy thật: EWMA chuỗi 8 ngày,
sàn mãn tính 10, biên ACWR, độ đơn điệu, độ lệch 0 cho null (tải); test vector §13 và không có Recovery
(Strain mục tiêu); vùng 2 Karvonen 132–145 và vùng Garmin (vùng nhịp tim).
