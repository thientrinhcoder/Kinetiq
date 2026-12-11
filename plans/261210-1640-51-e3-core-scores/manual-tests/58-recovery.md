# Manual test #58: Điểm Hồi phục và trần an toàn (BE)

AC của story: qua toàn bộ test vector Spec §13 phần Hồi phục; cùng dữ liệu cho cùng điểm trên Cirqa và
Fenix. Luồng `be-recovery` trong [phase-03](../phase-03-formulas.md); báo cáo
[reports/be-recovery-report.md](../reports/be-recovery-report.md). Đặc tả:
[`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md) §2.2, §2.5, §3.1,
§4, §9, §13.

Mọi ca chạy hàm thuần, **không cần database, không mở cổng**. Evidence lưu ở
`evidence/58/MT-58-NN.txt` (dán nguyên đầu ra lệnh). Sai số cho phép: Hồi phục ±0,5 điểm.

## Chuẩn bị

Ở gốc worktree:

```sh
pnpm install
pnpm build
```

Lệnh in kết quả cho dữ liệu mẫu (đọc `packages/scoring/src/scripts/fixtures/recovery-sample.json`):

```sh
pnpm --filter @kinetiq/scoring recovery:demo
```

Nhận thêm đường dẫn JSON khác cùng dạng: `pnpm --filter @kinetiq/scoring recovery:demo -- /đường/dẫn.json`.
Nền của người dùng mẫu §13 (đủ 28 ngày): ln(HRV) μ = ln(58), σ = 0,10; nhịp nghỉ μ = 54, σ = 2,0; nhịp
thở μ = 14,6, σ = 0,4. Mỗi ca in bốn dòng thành phần (giá trị, nền, z, w, đóng góp), một dòng tổng
(`Z`, điểm thực, số hiển thị, dải, giai đoạn, trần, dấu hiệu sắp ốm) và một dòng cờ. Số in theo kiểu
Việt Nam, dấu phẩy thập phân.

## Bảng ca

| Mã | Ca | Lệnh |
|---|---|---|
| MT-58-01 | Test vector §13, ngày bình thường → 76% xanh | `recovery:demo`, vitest |
| MT-58-02 | Test vector §13, HRV giảm → 15% đỏ | `recovery:demo`, vitest |
| MT-58-03 | Cùng dữ liệu, nhãn Cirqa | `recovery:demo`, vitest |
| MT-58-04 | Cùng dữ liệu, nhãn Fenix | `recovery:demo`, vitest |
| MT-58-05 | Hai dấu hiệu sắp ốm → trần 40 | `recovery:demo`, vitest |
| MT-58-06 | Nhật ký ốm/mệt → trần 50 | `recovery:demo` |
| MT-58-07 | Thiếu HRV đêm qua | `recovery:demo` |
| MT-58-08 | Giấc ngủ chính 160 phút | `recovery:demo` |
| MT-58-09 | Không có giấc ngủ chính | `recovery:demo` |
| MT-58-10 | Nền HRV đang học (n = 5) | `recovery:demo` |
| MT-58-11 | Nền HRV tạm tính (n = 10) | `recovery:demo` |
| MT-58-12 | Thiếu nhịp thở, Σw = 0,90 | `recovery:demo` |
| MT-58-13 | Toàn bộ unit test của story | vitest |

## MT-58-01: Test vector §13, ngày bình thường

HRV 61 ms, nhịp nghỉ 53, Giấc ngủ 92%, nhịp thở 14,5.

Mong đợi ở khối `[MT-58-01]`:

- `hrv` z `0,504`, nền `58` (ms); `restingHr` z `0,5`, nền `54`; `sleep` z `0,467`; `respiration` z `0`.
- Đóng góp `0,252 · 0,125 · 0,07 · 0`.
- `Z = 0,447 · Hồi phục = 75,71 → 76%, dải xanh · giai đoạn full · trần —`, cờ `(không)`.

## MT-58-02: Test vector §13, HRV giảm

HRV 49 ms, nhịp nghỉ 57, Giấc ngủ 82%, nhịp thở 15,2.

Mong đợi ở khối `[MT-58-02]`:

- z: `hrv -1,686`, `restingHr -1,5`, `sleep -0,2`, `respiration -0,5`.
- `Z = -1,298 · Hồi phục = 14,73 → 15%, dải đỏ`, trần `—`.
- Dấu hiệu sắp ốm: `hrv_low` (chỉ một dấu hiệu nên **không** áp trần 40).

## MT-58-03 và MT-58-04: Cirqa và Fenix cho cùng điểm

Hai khối dùng đúng dữ liệu của MT-58-01, chỉ khác nhãn thiết bị. Mong đợi: hai khối giống hệt nhau từng
dòng thành phần, và đều là `Z = 0,447 · Hồi phục = 75,71 → 76%, dải xanh`. Công thức không nhận trường
thiết bị nào.

Kiểm thêm bằng unit test:

```sh
pnpm --filter @kinetiq/scoring exec vitest run src/recovery.test.ts -t "Cirqa"
```

Mong đợi: `1 passed`.

## MT-58-05: Hai dấu hiệu sắp ốm, trần 40

HRV 80 ms (z kẹp `3`), nhịp nghỉ 59 (≥ 54 + max(2·2, 5) = 59), Giấc ngủ 100%, nhịp thở 16,3
(≥ 14,6 + 1,5 = 16,1).

Mong đợi: `respiration` z `-2` (z kẹp 3 rồi trừ 1σ); `Z = 0,825`; điểm trước trần khoảng 85,9 nhưng in
`Hồi phục = 40 → 40%, dải vàng · trần 40`; dấu hiệu `rhr_high, resp_high`; cờ `cap_illness_signs`.

## MT-58-06: Nhật ký ốm/mệt, trần 50

Dữ liệu MT-58-01, `journalSick = true`. Mong đợi: `Z = 0,447 · Hồi phục = 50 → 50%, dải vàng · trần 50`,
cờ `cap_journal_sick`.

## MT-58-07: Thiếu HRV đêm qua

Giấc ngủ 432 phút, HRV `null`. Mong đợi: `hrv` z `—`; `Hồi phục = — → không có điểm`; cờ `missing_hrv`
(màn hình hiện "Thiếu HRV đêm qua").

## MT-58-08: Giấc ngủ chính 160 phút

Có HRV 61 ms nhưng giấc ngủ chính 160 phút (< 180). Mong đợi: `hrv` giá trị `—` (HRV không hợp lệ khi giấc
ngủ chính không hợp lệ), `không có điểm`, cờ `main_sleep_too_short, missing_hrv`.

## MT-58-09: Không có giấc ngủ chính

Không có bản `sleeps` của ngày. Mong đợi: `không có điểm`; cờ gồm `missing_hrv`, `no_main_sleep`.

## MT-58-10: Nền HRV đang học

Nền HRV n = 5. Mong đợi: `hrv` z `—`; `không có điểm · giai đoạn learning`; màn hình hiện "Đang học cơ
thể bạn (5/14 ngày)" từ `stage`.

## MT-58-11: Nền HRV tạm tính

Nền HRV n = 10, σ = 0,12 (lớp nền đã nhân sàn 1,5). Mong đợi: `hrv` z `0,42`; `Z = 0,405 · Hồi phục =
74,38 → 74%, dải xanh · giai đoạn provisional`; cờ `provisional`.

## MT-58-12: Thiếu nhịp thở

Nhịp thở `null`. Thành phần nhịp thở bị bỏ, Z chia cho Σw = 0,90. Mong đợi: đóng góp `0,28 · 0,139 ·
0,078`, `Z = 0,497 · Hồi phục = 77,24 → 77%, dải xanh`; cờ `respiration_component_skipped`.

## MT-58-13: Toàn bộ unit test

```sh
pnpm --filter @kinetiq/scoring exec vitest run src/recovery.test.ts
```

Mong đợi: `Tests  4 passed | 25 todo (29)`. Bốn test chạy thật: hai test vector §13 (sai số ±0,5),
Cirqa/Fenix cho cùng điểm, trần 40 khi có ≥ 2 dấu hiệu.
