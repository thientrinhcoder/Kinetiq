# Manual test #55: Nền cá nhân, ngày theo giờ dậy, kiểm tra hợp lệ đầu vào (BE)

AC của story: unit test theo Spec §2, §3, gồm ca ngủ 23:30–06:10. Luồng `be-baseline` trong
[phase-02](../phase-02-baseline-explain-ui.md); báo cáo [reports/be-baseline-report.md](../reports/be-baseline-report.md).
Đặc tả: [`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md) §2.1–2.4, §3.1, §3.2.1.

Quyết định chủ dự án ngày 11/12/2026 áp ở đây (đặc tả đang được cập nhật theo):

- Giấc ngủ chính của ngày D là bản `sleeps` Garmin chọn có `sleep_date = D`, **không** lọc theo khung
  03:00–14:00. Không có bản `sleeps` thì ranh giới ngày là 04:00.
- Strain ngày D tính từ lúc dậy ngày D tới **giờ đi ngủ đêm D** (`sleep_start` của bản `sleeps` ngày
  D + 1); không có bản đó thì tới 04:00 ngày D + 1.
- Giấc ngủ chính < 180 phút: không tính Hồi phục, Giấc ngủ vẫn tính.

Mọi ca chạy hàm thuần, **không cần database, không mở cổng**. Mọi giờ là giờ Việt Nam (UTC+7). Evidence
lưu ở `evidence/55/MT-55-NN.txt` (dán nguyên đầu ra lệnh).

## Chuẩn bị

Ở gốc worktree:

```sh
pnpm install
pnpm build
```

Lệnh in kết quả cho dữ liệu mẫu (đọc `packages/scoring/src/scripts/fixtures/baseline-sample.json`):

```sh
pnpm --filter @kinetiq/scoring baseline:demo
```

Lệnh nhận thêm đường dẫn JSON khác cùng dạng: `pnpm --filter @kinetiq/scoring baseline:demo -- /đường/dẫn.json`.
Ngày tính nền trong dữ liệu mẫu là D = 11/12/2026, cửa sổ nền 13/11–10/12/2026. Số in theo kiểu Việt
Nam (dấu phẩy thập phân), tối đa 4 chữ số sau dấu phẩy.

## Bảng ca

| Mã | Ca | Lệnh |
|---|---|---|
| MT-55-01 | Ca ngủ 23:30–06:10 gắn vào ngày thức dậy | vitest `sources` |
| MT-55-02 | Giai đoạn học 5/14 | `baseline:demo` |
| MT-55-03 | Tạm tính 9/14, sàn σ nhân 1,5 | `baseline:demo` |
| MT-55-04 | Đủ 14/14, giá trị ngày D và ngoài cửa sổ bị bỏ | `baseline:demo` |
| MT-55-05 | Ngày ốm bị loại khỏi nền | `baseline:demo` |
| MT-55-06 | HRV ngoài 10–250 ms | `baseline:demo` |
| MT-55-07 | Nhịp nghỉ ngoài 30–110 | `baseline:demo` |
| MT-55-08 | Cửa sổ Strain cắt ở giờ ngủ | vitest `sources` |
| MT-55-09 | Giấc ngủ chính 160 phút | `baseline:demo` |
| MT-55-10 | Ngày ốm: số đo hợp lệ nhưng không vào nền | `baseline:demo` |
| MT-55-11 | Φ(z) sai số < 1e−7 | vitest `scoring` và `baseline:demo` |
| MT-55-12 | EWMA_7 | `baseline:demo` |
| MT-55-13 | Toàn bộ unit test của story | vitest |

## MT-55-01: Ca ngủ 23:30–06:10 gắn vào ngày thức dậy

Đêm 10→11/12/2026 ngủ 23:30, dậy 06:10. Garmin ghi bản `sleeps` có `sleep_date = 2026-12-11`.

```sh
pnpm --filter @kinetiq/sources exec vitest run src/garmin/merge-devices.test.ts -t "23:30"
```

Mong đợi: `Tests  3 passed | 65 skipped`, gồm ba ca:

1. `vietnamDateOf(06:10 ngày 11/12)` = `2026-12-11`; `vietnamDateOf(23:30 ngày 10/12)` = `2026-12-10`:
   giấc ngủ thuộc ngày thức dậy 11/12, không thuộc ngày bắt đầu ngủ.
2. Ngày sinh lý 11/12 bắt đầu lúc 06:10 ngày 11/12 (`2026-12-10T23:10:00.000Z`).
3. Ngày sinh lý 10/12 (dậy 06:05 ngày 10/12) là `[06:05 10/12, 06:10 11/12)`; cửa sổ Strain 10/12 là
   `[06:05 10/12, 23:30 10/12)` (`2026-12-09T23:05:00.000Z` → `2026-12-10T16:30:00.000Z`).

## MT-55-02: Giai đoạn học 5/14

Nhịp nghỉ 5 đêm 06/12–10/12: 52, 51, 53, 52, 50. Tính tay: trung vị 52; |x − 52| = 0 1 1 0 2, MAD = 1;
σ = max(1,4826 × 1; 1,5) = 1,5 (giai đoạn học không nhân sàn); z(55) = 3 / 1,5 = 2.

Mong đợi dòng `[MT-55-02]`:

```
n = 5/14 · giai đoạn learning · μ = 52 · σ = 1,5 (sàn 1,5) · z(55) = 2
```

Giao diện dùng `n = 5` để hiện "Đang học cơ thể bạn (5/14 ngày)", không có điểm.

## MT-55-03: Tạm tính 9/14

Nhịp nghỉ 9 đêm 02/12–10/12: 52 ×5, 53, 51, 52, 52. Trung vị 52; MAD = 0; sàn tạm tính 1,5 × 1,5 = 2,25
nên σ = 2,25; z(56,5) = 4,5 / 2,25 = 2.

Mong đợi dòng `[MT-55-03]`:

```
n = 9/14 · giai đoạn provisional · μ = 52 · σ = 2,25 (sàn 1,5 × 1,5) · z(56,5) = 2
```

## MT-55-04: Đủ 14/14

Nhịp nghỉ 14 đêm 27/11–10/12: 50 52 51 55 49 50 53 51 52 50 48 54 51 50, cộng hai giá trị nhiễu 90 ở
12/11 (D − 29, ngoài cửa sổ) và 11/12 (chính ngày D). Hai giá trị nhiễu không vào nền. Sắp xếp 14 giá trị:
trung vị (51 + 51) / 2 = 51; MAD = 1; σ = max(1,4826; 1,5) = 1,5; z(55) = 4 / 1,5 = 2,6667.

Mong đợi dòng `[MT-55-04]`:

```
n = 14/14 · giai đoạn full · μ = 51 · σ = 1,5 (sàn 1,5) · z(55) = 2,6667
```

## MT-55-05: Ngày ốm bị loại

13 đêm đầu của MT-55-04 (27/11–09/12) và đêm 10/12 nhịp nghỉ 68 đánh dấu ốm (`excluded`). Đêm ốm không vào
nền nên n = 13 (Tạm tính), không phải 14. Trung vị 13 giá trị = 51; MAD = 1; σ = max(1,4826; 2,25) = 2,25;
z(55) = 4 / 2,25 = 1,7778. (Nếu không loại, 14 giá trị cho giai đoạn full, σ = 1,5.)

Mong đợi dòng `[MT-55-05]`:

```
n = 13/14 · giai đoạn provisional · μ = 51 · σ = 2,25 (sàn 1,5 × 1,5) · z(55) = 1,7778
```

## MT-55-06: HRV ngoài 10–250 ms

Giấc ngủ chính 432 phút, nhịp nghỉ 54, nhịp thở 14,5.

| Dòng | HRV | Mong đợi |
|---|---|---|
| `[MT-55-06a]` | 260 ms | `tính được Hồi phục: không · HRV — ms`; `vào nền: lnHrv — · nhịp nghỉ 54 · nhịp thở 14,5 · cờ: missing_hrv` |
| `[MT-55-06b]` | 9 ms | như 06a |
| `[MT-55-06c]` | 10 ms (biên), nhịp nghỉ 110 (biên) | `tính được Hồi phục: có · HRV 10 ms · nhịp nghỉ 110`; `vào nền: lnHrv 2,3026 · nhịp nghỉ 110 · nhịp thở 14,5 · cờ: (không)` |

`missing_hrv` là cờ giao diện hiện "Thiếu HRV đêm qua".

## MT-55-07: Nhịp nghỉ ngoài 30–110

Giấc ngủ chính 432 phút, HRV 58 ms, nhịp thở 14,5.

| Dòng | Nhịp nghỉ | Mong đợi |
|---|---|---|
| `[MT-55-07a]` | 112 | `tính được Hồi phục: có · HRV 58 ms · nhịp nghỉ —`; `vào nền: lnHrv 4,0604 · nhịp nghỉ — · nhịp thở 14,5 · cờ: rhr_component_skipped` |
| `[MT-55-07b]` | 28 | như 07a |

Hồi phục vẫn tính, chỉ bỏ thành phần nhịp nghỉ; ln(58) = 4,0604.

## MT-55-08: Cửa sổ Strain cắt ở giờ ngủ

Cùng lệnh MT-55-01, ca thứ ba. Mong đợi:

- `physiologicalDayWindow("2026-12-10", 06:05 10/12, 06:10 11/12)` = `[06:05 10/12, 06:10 11/12)`: ngày
  sinh lý (dùng cho buổi tập theo giờ bắt đầu, đánh dấu ngày cần tính lại) giữ hành vi cũ.
- `strainDayWindow("2026-12-10", 06:05 10/12, 23:30 10/12)` = `[06:05 10/12, 23:30 10/12)`: mẫu nhịp tim
  23:30–06:10 lúc ngủ không vào Strain ngày 10/12.

Với dữ liệu thật đã đồng bộ (tuỳ chọn, cần database có dữ liệu Garmin của một người):
`pnpm --filter @kinetiq/worker strain-input:show -- --user <id> --date 2026-12-10` in dòng `Khoảng:` có
mốc cuối bằng `sleep_start` của bản `sleeps` ngày 11/12. Nhãn mốc cuối của lệnh này vẫn ghi "giờ dậy"
(tệp `strain-input-show.ts` không thuộc luồng này, xem báo cáo); con số giờ là giờ đi ngủ.

## MT-55-09: Giấc ngủ chính 160 phút

Ngủ 02:30–05:20 ngày 17/12/2026, ngủ thực 160 phút, HRV 61 ms. Đây vẫn là giấc ngủ chính (ranh giới ngày
05:20) nhưng không hợp lệ cho Hồi phục.

Mong đợi dòng `[MT-55-09]`:

```
giấc ngủ chính hợp lệ: không · tính được Hồi phục: không · HRV — ms · nhịp nghỉ 54 · nhịp thở 14,5
vào nền: lnHrv — · nhịp nghỉ 54 · nhịp thở — · cờ: main_sleep_too_short, missing_hrv
```

Nhịp nghỉ hợp lệ vẫn vào nền; HRV và nhịp thở của đêm này không vào nền (Spec §3.2.1).

## MT-55-10: Ngày ốm, số đo hợp lệ

Mong đợi dòng `[MT-55-10]`: `tính được Hồi phục: có · HRV 58 ms · nhịp nghỉ 54 · nhịp thở 14,5` và
`vào nền: lnHrv — · nhịp nghỉ — · nhịp thở — · cờ: (không)`.

## MT-55-11: Φ(z)

```sh
pnpm --filter @kinetiq/scoring exec vitest run src/normal-cdf.test.ts
```

Mong đợi: `Tests  8 passed | 4 todo`, gồm 7 ca sai số < 1e−7 tại 0, ±1, ±2, ±3 và ca đối xứng. Dòng
`baseline:demo` mục Φ in (7 chữ số):

```
Φ(0) = 0,5 · Φ(1) = 0,8413447 · Φ(-1) = 0,1586553 · Φ(2) = 0,9772499 · Φ(-2) = 0,0227501 · Φ(3) = 0,99865 · Φ(-3) = 0,00135
```

## MT-55-12: EWMA_7

Tải 8 ngày 100, 0, 80, 120, 0, 60, 90, 150. Bảy ngày đầu là trung bình cộng dồn; ngày 8 =
0,25 × 150 + 0,75 × 64,2857 = 85,7143.

```
EWMA: 100 · 50 · 60 · 75 · 60 · 60 · 64,2857 · 85,7143
```

## MT-55-13: Toàn bộ unit test

```sh
pnpm --filter @kinetiq/scoring test
pnpm --filter @kinetiq/sources test
pnpm --filter @kinetiq/worker test
```

Mong đợi: `scoring` `14 passed | 53 todo`; `sources` có `3 passed` (ca 23:30–06:10), còn lại todo;
`worker` toàn todo, không lỗi. Không có test `failed`.
