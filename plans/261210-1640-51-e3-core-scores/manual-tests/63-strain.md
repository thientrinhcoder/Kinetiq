# Manual test #63: Strain ngày và từng buổi, tải cơ bắp (BE)

AC của story: Strain tăng đơn điệu theo TRIMP; qua test vector Spec §13. Luồng `be-strain` trong
[phase-03](../phase-03-formulas.md); báo cáo [reports/be-strain-report.md](../reports/be-strain-report.md).
Đặc tả: [`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md) §2.1, §3.1,
§6.1–§6.4, §13.

Quyết định chủ dự án 11/12/2026 áp ở đây:

- HRmax: `profile.hrMaxBpm` (Garmin `maxHeartRateUsed`) → `208 − 0,7 × tuổi` → nhịp cao nhất 28 ngày kèm
  cờ `default_profile_used`. Không dùng nhịp cao nhất của một ngày.
- HRrest là μ nền nhịp nghỉ, lớp gọi truyền vào.
- Cửa sổ ngày D `[dậy D, đi ngủ đêm D)` đã được lớp gọi cắt; hàm chỉ tính trên mẫu nhận được.

Mọi ca chạy hàm thuần, **không cần database, không mở cổng**. Giờ là giờ Việt Nam (UTC+7). Evidence lưu ở
`evidence/63/MT-63-NN.txt` (dán nguyên đầu ra lệnh).

## Chuẩn bị

Ở gốc worktree:

```sh
pnpm install
pnpm build
```

Lệnh in kết quả cho dữ liệu mẫu (đọc `packages/scoring/src/scripts/fixtures/strain-sample.json`; mẫu
nhịp tim khai báo theo đoạn đều, lệnh dựng 1 phút/mẫu):

```sh
pnpm --filter @kinetiq/scoring strain:demo
# hoặc với tệp khác cùng cấu trúc:
pnpm --filter @kinetiq/scoring strain:demo -- /đường/dẫn/strain.json
```

Hồ sơ mẫu: nam, sinh 1988, HRmax hồ sơ 184, HRrest 54, nhịp cao nhất 28 ngày 191, nặng 72 kg.

## Ca kiểm thử

| Mã | Bước | Kết quả mong đợi |
|---|---|---|
| MT-63-01 | Chạy `strain:demo`, xem `[S1]` (chạy 45 phút nhịp 150 từ 07:00, cả ngày còn lại nhịp 60) | Buổi `chay-sang`: TRIMP `87,8`, Strain `9,8 (9,794)`. Strain ngày `9,8`, cờ `(không)`, độ phủ đeo `99,9%` |
| MT-63-02 | Xem `[S2]` (thêm đi bộ 60 phút nhịp 97 từ 17:00) | Buổi `di-bo-chieu`: TRIMP `23,97`, Strain `4,4`. Strain ngày `11,0 (11,046)`, TRIMP `111,77`. Strain ngày **nhỏ hơn** 9,8 + 4,4 (không cộng Strain các buổi) |
| MT-63-03 | Xem `[S3]` (0 mẫu, buổi chạy có giây theo vùng 0 / 600 / 1.200 / 900 / 0) | Strain ngày = Strain buổi = `10,3`, TRIMP `96,74`; cờ `low_wear_coverage, activities_only`; độ phủ `0%` |
| MT-63-04 | Xem `[S4]` (đeo 17:00–21:00, tập tạ 18:00–18:50 nhịp 128; squat 10×60, 8×70, chống đẩy 20 lần) | Độ phủ đeo `24,5%`, cờ `low_wear_coverage`; Strain vẫn tính `7,5`. Tải cơ bắp `1880 kg` = 600 + 560 + 20 × 0,5 × 72 |
| MT-63-05 | Xem dòng "Thang 0–21 theo TRIMP" | `0 → 0,0 · 15 → 3,1 · 50 → 7,1 · 112 → 11,1 · 250 → 15,6 · 600 → 20,9 · 2000 → 21,0`, không giảm từ trái sang phải |
| MT-63-06 | Sửa bản sao fixture: `"bodyWeightKg": null`, chạy với đường dẫn bản sao | `[S4]` tải cơ bắp `1160 kg` (bỏ hiệp chống đẩy); Strain `[S4]` không đổi `7,5` |
| MT-63-07 | Sửa bản sao: `"hrMaxBpm": null` | Mọi ca dòng HRmax `181,4 (age)`; `[S1]` `10,0`, `[S2]` `11,3` (dự trữ nhỏ hơn nên x lớn hơn); `[S3]` giữ `10,3` (điểm giữa vùng Karvonen đã là % dự trữ); không có cờ `default_profile_used` |
| MT-63-08 | Sửa bản sao: `"hrMaxBpm": null`, `"birthYear": null` | HRmax `191 (max_28d)`; `[S2]` Strain `10,4`; mọi ca có cờ `default_profile_used` |
| MT-63-09 | Sửa bản sao: `"hrRestBpm": null` | Mọi ca Strain `0,0`, TRIMP `0`; tải cơ bắp `[S4]` vẫn `1880 kg` |
| MT-63-10 | Sửa bản sao: `[S2]` đổi đoạn đi bộ `"bpm": 97` thành `"bpm": 250` | Đoạn 250 bị bỏ (ngoài 30–230): buổi `di-bo-chieu` TRIMP `0`; Strain ngày về `9,8` như `[S1]`; độ phủ đeo `94,2%` (khoảng hở 61 phút chỉ phủ 5 phút) |
| MT-63-11 | `pnpm --filter @kinetiq/scoring exec vitest run src/strain.test.ts` | 15 test qua, 7 todo |

## Ghi chú

- Thang hiển thị một chữ số theo Spec §2.5; số trong ngoặc là giá trị thực lưu.
- Sai số cho phép với test vector: Strain ±0,05 (Spec §13).
