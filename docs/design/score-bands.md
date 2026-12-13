# Dải điểm: màu, nhãn chữ và làm tròn

Quy tắc hiển thị điểm Hồi phục, Giấc ngủ và Strain. Ngưỡng lấy từ
[đặc tả công thức](../health-metrics-formula-spec.md) §4.4, §5.2 và §6.3. Code:
`apps/web/src/components/score/score-bands.ts`. Trang thử: `/thu-diem-dai` (mục "Dải điểm", cũng
dùng trong `/thu-diem`).

## 1. Ba quy tắc

1. **Làm tròn trước, xếp dải sau.** Dải luôn xếp theo đúng con số người dùng thấy. Hồi phục 66,5
   hiện `67` nên phải xanh; không bao giờ có số `67` màu vàng.
2. **Màu không bao giờ là tín hiệu duy nhất.** Mỗi dải có nhãn chữ và biểu tượng riêng. Người mù
   màu đỏ–xanh lục vẫn phân biệt được "Hồi phục tốt" với "Cần nghỉ ngơi" qua chữ và hình.
3. **Màu đỏ, vàng, xanh lá của ba điểm chỉ dành cho Hồi phục.** Giấc ngủ giữ màu tím, Strain giữ màu
   xanh dương ở mọi dải (nguyên tắc 3 của [design guidelines](../design-guidelines.md)). Strain cao
   không phải là xấu, nên không tô đỏ. Ngoại lệ có chủ đích: vòng Năng lượng (Body Battery) có bốn
   token riêng `energy-full`, `energy-ok`, `energy-low`, `energy-drained` (xanh lá đậm, xanh ngọc, cam,
   đỏ), không mượn `recovery-*`; xem [`energy-ring.md`](energy-ring.md). Vòng Giấc ngủ của màn Hôm nay
   (Sleep Score của Garmin, mục "Giấc ngủ của Garmin" dưới) vẫn giữ màu tím cho cả bốn mức.

## 2. Bảng dải

### Hồi phục (Spec §4.4)

| Điểm hiển thị | `band` | Nhãn | Token màu | Biểu tượng |
|---|---|---|---|---|
| 67–100 | `green` | Hồi phục tốt | `recovery-good` | dấu tích trong vòng tròn (`CircleCheck`) |
| 34–66 | `yellow` | Hồi phục vừa | `recovery-fair` | gạch ngang trong vòng tròn (`CircleMinus`) |
| 0–33 | `red` | Cần nghỉ ngơi | `recovery-low` | chấm than trong tam giác (`TriangleAlert`) |

Ngưỡng do `recoveryZoneOf` trong `packages/contracts/src/today.ts` quyết định; nhãn và biểu tượng
dùng chung `RECOVERY_LEVELS` của `RecoveryBadge`.

### Giấc ngủ (Spec §5.2)

| Điểm hiển thị | `band` | Nhãn | Token màu | Biểu tượng |
|---|---|---|---|---|
| 85–100 | `optimal` | Tối ưu | `sleep` | `CircleCheck` |
| 70–84 | `sufficient` | Đủ | `sleep` | `CircleMinus` |
| 0–69 | `insufficient` | Thiếu | `sleep` | `TriangleAlert` |

`band` trùng `SleepBandSchema` của contracts; ngưỡng đọc từ `SLEEP.bands` trong
`packages/scoring/src/params/v1.ts`.

### Giấc ngủ của Garmin (vòng Giấc ngủ trên màn Hôm nay)

Từ 13/12/2026 vòng Giấc ngủ của màn Hôm nay hiện Sleep Score của Garmin (`sleeps.vendor_score`, nguồn
`sleep-daily: sleepScores.overall.value`), xếp dải theo ngưỡng qualifier của Garmin chứ không theo
ngưỡng Spec §5.2 ở trên (bảng trên vẫn dùng cho điểm Giấc ngủ của Kinetiq ở màn giải thích điểm).
Ngưỡng đã đối chiếu với 76 đêm thật trong bản thô `sleep-daily` của `kinetiq_e3_real`: không đêm nào
mâu thuẫn (POOR 29–59, FAIR 66–79, GOOD 80–89, EXCELLENT 90).

| Sleep Score | `band` | Qualifier Garmin | Nhãn | Token màu | Biểu tượng |
|---|---|---|---|---|---|
| 90–100 | `excellent` | `EXCELLENT` | Rất tốt | `sleep` | dấu tích trong huy hiệu (`BadgeCheck`) |
| 80–89 | `good` | `GOOD` | Tốt | `sleep` | dấu tích trong vòng tròn (`CircleCheck`) |
| 60–79 | `fair` | `FAIR` | Khá | `sleep` | gạch ngang trong vòng tròn (`CircleMinus`) |
| 0–59 | `poor` | `POOR` | Kém | `sleep` | chấm than trong tam giác (`TriangleAlert`) |

Ngưỡng do `garminSleepBandOf` trong `packages/contracts/src/today.ts` quyết định (`GARMIN_SLEEP_BAND_MIN`);
nhãn, biểu tượng ở `apps/web/src/components/score/garmin-sleep-bands.ts`. Cả bốn mức dùng một token
`sleep` (không thêm token mới) và phân biệt bằng nhãn chữ cùng biểu tượng khác hình, theo quy tắc 2. Chữ
nhãn `sleep` trên bốn nền trung tính đạt 5,50–7,28:1 (≥ 4,5:1), cung trên `ring-track` 5,29:1 (≥ 3:1),
đều đã có trong `contrast-check.mjs` nên không cần chạy lại với `--write`. Làm tròn trước, xếp dải sau
như mọi điểm khác.

### Strain (Spec §6.3)

| Strain hiển thị | `band` | Nhãn | Token màu | Biểu tượng | Mẫu §6.3 |
|---|---|---|---|---|---|
| 18,0–21,0 | `very_high` | Rất cao | `strain` | bốn vạch (`Signal`) | 20,9 |
| 14,0–17,9 | `high` | Cao | `strain` | ba vạch (`SignalHigh`) | 15,6 |
| 10,0–13,9 | `moderate` | Vừa | `strain` | hai vạch (`SignalMedium`) | 11,1 |
| 6,0–9,9 | `light` | Nhẹ | `strain` | một vạch (`SignalLow`) | 7,1 |
| 0,0–5,9 | `rest` | Ít vận động | `strain` | vòng tròn nét đứt (`CircleDashed`) | 3,1 |

Bảng §6.3 chỉ cho giá trị mẫu của từng mức, không cho ranh giới. Ranh giới ở số nguyên 6, 10, 14,
18 (`STRAIN_LEVEL_MIN`) để mỗi giá trị mẫu nằm giữa một mức và người dùng dễ nhớ; 10 cũng là mốc
bắt đầu "Bù strain" của nhu cầu ngủ (§5.1) và trần Strain mục tiêu khi Hồi phục đỏ (§6.5);
"Ít vận động" dưới 6 khớp chỉ tiêu "Strain ngày ít vận động 2–6" ở §12.3. Nhãn "Ít vận động" bỏ chữ
"Ngày" của bảng §6.3 để dùng được cho cả Strain từng buổi tập. Ranh giới này cần PO xác nhận và ghi
vào đặc tả (xem báo cáo luồng).

## 3. Làm tròn và định dạng

| Điểm | Thang | Hiển thị | Ví dụ |
|---|---|---|---|
| Hồi phục | 0–100 | số nguyên | 66,5 → `67`; 66,4 → `66` |
| Giấc ngủ | 0–100 | số nguyên | 84,5 → `85` (Tối ưu) |
| Strain | 0–21 | một chữ số thập phân, dấu phẩy | 11 → `11,0`; 9,96 → `10,0` (Vừa) |

- Làm tròn nửa lên (`Math.round`), sau khi kẹp vào thang: giá trị âm thành 0, Hồi phục trên 100
  thành 100, Strain trên 21 thành 21.
- Thiếu điểm (`null`, `NaN`) hiện `—`, không có dải, không tô màu (chữ `text-subtle`).
- Dấu `%` đặt ở phần tử đơn vị riêng theo design guidelines §2.2, không nằm trong chuỗi điểm.

API trong `score-bands.ts`:

| Hàm / hằng | Trả về |
|---|---|
| `scoreBand(kind, value)` | `{ band, label, colorToken }` hoặc `null` |
| `roundScore(kind, value)` | số đúng như sẽ hiển thị, hoặc `null` |
| `formatScore(kind, value)` | `"67"`, `"11,0"`, `"—"` |
| `scoreBandAriaLabel(kind, value)` | `"Hồi phục 67 phần trăm, Hồi phục tốt"`, `"Strain 11,0 trên 21, mức Vừa"` |
| `scoreBandIcon(kind, band)` | biểu tượng lucide của dải |
| `SCORE_BANDS[kind]` | danh sách dải từ cao xuống thấp, cho chú giải |
| `SCORE_COLOR_CLASSES[token]` | lớp tĩnh `text`, `stroke`, `fill` |
| `SCORE_BADGE_TONES[token]` | tông `Badge` cho chip nhãn |

Dùng `scoreBand` trên giá trị số thay vì đọc trường `band` của API, để số và màu luôn khớp kể cả
khi máy chủ xếp dải trên số chưa làm tròn.

## 4. Áp vào thành phần

- **Số điểm:** `font-numeric tabular-nums`, lớp `SCORE_COLOR_CLASSES[colorToken].text` trên bốn nền
  trung tính.
- **Chip nhãn:** `Badge` với `SCORE_BADGE_TONES[colorToken]` và biểu tượng của dải. Hồi phục có thể
  dùng thẳng `RecoveryBadge`.
- **Vòng điểm, thanh tiến độ:** cung `stroke` hoặc thanh `fill` trên `ring-track`. Vòng điểm luôn có
  nhãn chữ ngay dưới hoặc trong vòng, và `aria-label` từ `scoreBandAriaLabel`.

## 5. Tương phản

Ba điểm này không cần token màu mới: mọi cặp đã có trong [contrast-report.md](contrast-report.md) (chạy
`node docs/design/contrast-check.mjs`, 89/89 cặp đạt, gồm cả bốn token Năng lượng).

| Dùng cho | Cặp | Tỉ lệ thấp nhất | Ngưỡng |
|---|---|---|---|
| Số và nhãn Hồi phục | `recovery-low` trên `surface-pressed` | 5,31:1 | 4,5:1 |
| Chip Hồi phục | `recovery-low` trên `recovery-low-soft` | 6,01:1 | 4,5:1 |
| Số Giấc ngủ, chip Giấc ngủ | `sleep` trên `surface-pressed` / `surface-raised` | 5,50:1 / 6,15:1 | 4,5:1 |
| Số Strain, chip Strain | `strain` trên `surface-pressed` / `surface-raised` | 5,90:1 / 6,59:1 | 4,5:1 |
| Cung vòng, thanh tiến độ | `recovery-low` trên `ring-track` | 5,11:1 | 3:1 |
