# Vòng Năng lượng và hàng bốn vòng

Vòng thứ tư của màn Hôm nay (`/`; vòng Giấc ngủ ở giữa là Sleep Score Garmin, xem [`score-bands.md`](score-bands.md)): **Năng lượng** 0–100, hiển thị Body Battery hiện tại của Garmin.
Dữ liệu: khối `energy` của `TodayResponse` (`packages/contracts/src/today.ts`), đọc từ cột đã có
`daily_metrics.body_battery_latest`, `_max`, `_min` (chỉ dòng nguồn `garmin`, thời điểm dữ liệu từ `raw_payloads.fetched_at` qua `daily_metrics.raw_payload_id`); không lấy thêm endpoint Garmin, không migration.
Code: `apps/web/src/components/score/energy-ring.tsx`, `energy-bands.ts`,
`apps/web/src/components/today/score-row.tsx`. Dải theo
[đặc tả công thức](../health-metrics-formula-spec.md) §17.2. Năng lượng tự tính của Kinetiq không thay vòng
này: nó nằm ở thẻ `Năng lượng (Kinetiq)` dưới hàng vòng (`TodayResponse.kinetiqEnergy`,
[`today-screen.md`](today-screen.md) mục 10) và dùng cùng bốn dải, nhãn, token màu nên người dùng chỉ học một
bộ (chủ dự án chốt 13/12/2026).

## 1. Dải, nhãn, màu

Làm tròn trước, xếp dải sau (cùng quy tắc [`score-bands.md`](score-bands.md)). Màu không là tín hiệu
duy nhất: mỗi dải có nhãn chữ và biểu tượng pin riêng.

| Số hiển thị | `band` | Nhãn | Biểu tượng | Token màu cung và nhãn | Hex |
|---|---|---|---|---|---|
| 76–100 | `full` | Dồi dào | `BatteryFull` | `energy-full` (xanh lá đậm) | `#2fa84f` |
| 51–75 | `ok` | Ổn | `BatteryMedium` | `energy-ok` (xanh ngọc) | `#22c7bd` |
| 26–50 | `low` | Đang cạn | `BatteryLow` | `energy-low` (cam) | `#ff8a2b` |
| 0–25 | `drained` | Cần nghỉ | `BatteryWarning` | `energy-drained` (đỏ) | `#ff5a5a` |

Dải "Cần nghỉ" giữ 0–25 dù §17.2 ghi 5–25: Body Battery của Garmin có thể là 0–4 ở một số thiết bị và thời điểm nên không loại; Năng lượng của Kinetiq (§17) mới kẹp từ 5.

Bốn token `--color-energy-*` nằm trong `apps/web/src/styles/tokens.css` (giao diện chỉ có nền tối, nên
một bộ hex), dùng cho vòng Năng lượng và các dải Năng lượng Kinetiq (thẻ, biểu đồ); không có cặp `-soft` vì vòng này không có chip hay thẻ cảnh
báo cùng tông. Lớp Tailwind tĩnh ở `ENERGY_COLOR_CLASSES` trong `energy-bands.ts`. Bốn màu không
trùng tím Giấc ngủ (`#a68cff`), xanh dương Strain (`#4fa8ff`) hay ba màu Hồi phục; việc cấp token riêng
là quyết định của chủ dự án ngày 12/12/2026 và thay cho cách mượn `recovery-*` trước đó (xem ngoại lệ
ở quy tắc 3 của [`score-bands.md`](score-bands.md)).

### Tương phản

Số thật do `node docs/design/contrast-check.mjs` tính (WCAG 2.x, làm tròn xuống hai chữ số); nền thật
của màn Hôm nay là `bg` vì hàng vòng không bọc `Card`, các nền còn lại liệt kê để mọi chỗ khác dùng
được. Cung vòng nằm trên `ring-track`.

| Token | Chữ trên `bg` | `surface` | `surface-raised` | `surface-pressed` | Cung trên `ring-track` |
|---|---|---|---|---|---|
| `energy-full` | 6,37:1 | 5,90:1 | 5,37:1 | 4,81:1 | 4,63:1 |
| `energy-ok` | 9,29:1 | 8,60:1 | 7,84:1 | 7,02:1 | 6,75:1 |
| `energy-low` | 8,31:1 | 7,70:1 | 7,02:1 | 6,28:1 | 6,04:1 |
| `energy-drained` | 6,39:1 | 5,92:1 | 5,40:1 | 4,83:1 | 4,64:1 |

Ngưỡng: chữ nhãn ≥ 4,5:1 (đạt cả bốn nền), cung ≥ 3:1 (đạt). Cả 109 cặp của báo cáo
[`contrast-report.md`](contrast-report.md) đạt.

Thiếu số (`value` null): giữa vòng hiện `—` màu `text-subtle`, chỉ có đường nền, không nhãn dải; trình đọc màn hình nghe "Năng lượng: chưa có dữ liệu".

## 2. Thời điểm lấy số (chỉ trong lời đọc)

Từ 13/12/2026 màn Hôm nay **không hiện chữ phụ** dưới vòng Năng lượng (`Garmin · 14:02`, `Cuối ngày`); giờ lấy số chỉ còn trong `aria-label`. Bảng dưới là quy tắc của `asOfParts` cho lời đọc.

| Tình huống | Phần thời điểm trong lời đọc |
|---|---|
| `final` (dữ liệu được lấy sau khi ngày đã đóng) | `mức cuối ngày` |
| Có `asOf`, ngày của `asOf` (giờ Việt Nam) trùng ngày của vòng | `Garmin lúc 14:02` |
| Có `asOf`, khác ngày của vòng | `Garmin lúc 16:19 ngày 11/12` |
| Chưa có `asOf` | `Garmin` |
| Chưa có số | không có |

`asOf` là thời điểm dữ liệu của chính dòng ngày đó (`raw_payloads.fetched_at`, dự phòng
`daily_metrics.updated_at`), không phải lần đồng bộ chung. `final` là `asOf` từ 00:00 ngày kế tiếp giờ
Việt Nam trở đi; ngày đã qua mà lần lấy cuối cùng còn nằm trong chính ngày đó (ví dụ 16:10 ngày 11/12)
thì chưa phải số cuối ngày và hiện giờ lấy kèm ngày. Đồng bộ chạy 6 lần mỗi ngày cộng nút đồng bộ tay,
nên số có thể cũ tới 4 giờ so với app Garmin; giờ trong nhãn cho người dùng biết điều đó. Muốn số mới
hơn thì bấm **Đồng bộ ngay**.

Lời đọc: `Năng lượng 84 phần trăm, mức Dồi dào, Garmin lúc 14:02, cao nhất 85, thấp nhất 28`; khác ngày
đọc `Garmin lúc 16:19 ngày 11/12`; `final` thay phần giờ bằng `mức cuối ngày`.

## 3. Bố cục bốn vòng

- `ScoreRow` là `grid grid-cols-4 gap-2`, luôn **một hàng**; thiếu chỗ thì thu đường kính vòng, không
  xuống hai hàng.
- Vòng `size="sm"` 80px (`size-20`) cho cả bốn vòng, số `text-title-3` (hoặc `text-headline` cho
  "14/14" của vòng Đang học). Cỡ `md` 104px còn dùng được nơi có chỗ rộng.
- Ở 402px: nội dung rộng 370px, bốn cột 86,5px mỗi cột. Nhãn dải xuống dòng trong cột (ví dụ "Hồi phục
  tốt" thành hai dòng), không cắt.
- Hồi phục và Strain (điểm Kinetiq) là liên kết tới màn giải thích điểm. Giấc ngủ (Sleep Score Garmin,
  `GarminSleepRing`) và Năng lượng **không phải liên kết**: Năng lượng chưa có màn giải thích, còn màn giải
  thích Giấc ngủ nói về điểm Kinetiq nên sẽ hiện số khác số Garmin.
- Thứ tự: Giấc ngủ, Hồi phục, Năng lượng, Strain (quyết định 13/12/2026). Dưới mỗi vòng chỉ còn tên vòng và nhãn
  dải; không còn dòng nguồn `Garmin`, `Cuối ngày`, chip `Tạm tính`, `Đang học`, `Độ tin cậy thấp` hay dòng lý do,
  nên hàng vòng cao 146 ở mọi ca (nhãn dải dài như "Hồi phục vừa" xuống hai dòng).
- Không bọc `Card`; chuyển động cung dùng `animate-ring-fill`, vòng thứ tư lệch `--stagger-ring` × 3.
- Khung xương `TodayBlocksSkeleton` cũng có bốn cột vòng 80px, dưới mỗi vòng hai dòng (tên, nhãn dải).

### Đo thực tế (Chromium, `deviceScaleFactor` 2, safe-area giả lập 62/34 và 59/34)

Đáy dòng đầu thẻ khuyến nghị phải nằm trên đỉnh thanh đáy. Đo lại ngày 13/12/2026 trên bản sao dữ liệu
thật sau khi bỏ chip và dòng trạng thái phụ (ngày 13/12, 08/12 và 28/09 được dựng lại, cách dựng ở dưới);
mỗi ca ghi đáy hàng vòng, đáy dòng đầu thẻ.

| Ca | Ngày xem | 402×874 (thanh đáy từ 775) | 430×932 (thanh đáy từ 833) |
|---|---|---|---|
| Hôm nay, đủ dữ liệu, `Garmin · 16:10, 11/12` xuống hai dòng | 13/12 | 404, 572 | 401, 545 |
| Hôm qua, `Garmin · 16:10` | 11/12 | 388, 556 | 385, 529 |
| Ngày đã qua, `Cuối ngày` | 10/12 | 388, 556 | 385, 529 |
| Ngày không có Body Battery | 08/12 | 388, 556 | 385, 529 |
| Tạm tính (Hồi phục 9/14 ngày nền) | 30/09 | 388, 556 | 385, 553 |
| Đang học (5/14 ngày), Hồi phục `—` | 24/09 | 388, 584 | 385, 581 |
| Xấu nhất: Tạm tính, Strain hai cờ chất lượng, khối cảnh báo ba mã | 28/09 | 388, 702 | 385, 663 |

**Đo lại 13/12/2026 sau khi bỏ dòng nguồn và đổi thứ tự vòng** (bản sao `kinetiq_fe_today_layout`, đã xoá): hàng vòng cao 146 (cũ 154 và 170), đáy dòng đầu thẻ khuyến nghị 548 ở 402×874 và 521 ở 430×932 (thanh đáy từ 775 và 833), dải đỏ 524 và 521; chi tiết và ảnh ở `plans/261213-1031-today-layout-and-recommendations/evidence/`. Bảng trên là số đo trước thay đổi này.

Cả bốn vòng và đầu thẻ khuyến nghị nằm trọn trong màn đầu ở cả hai cỡ, không cuộn ngang
(`scrollWidth` bằng `clientWidth`). Ca xấu nhất ở 402×874 còn dư 73px (702 so với 775; trước khi bỏ
chip và dòng lý do chỉ dư 1px) vì hàng vòng không còn cao thêm theo trạng thái hiệu chỉnh. Phép tính từng bước ở [`today-screen.md`](today-screen.md) mục 2.2.

Cách dựng các ca (chỉ trên bản sao `kinetiq_fe_garmin_sleep` của `kinetiq_e3_real`, đã xoá sau khi chụp):
13/12 chép dòng chỉ số, giấc ngủ (Sleep Score 84) và điểm của 11/12 (`latest` Body Battery đặt 62, thời
điểm lấy giữ của 11/12 nên chữ phụ là `Garmin · 16:10, 11/12`); 08/12 xoá ba cột Body Battery; 28/09 đặt
HRV 20 ms và nhịp tim nghỉ 75 bpm cho 26–28/09 để bật cảnh báo, và thêm cờ `low_wear_coverage`,
`activities_only` cho Strain ngày đó (giao diện không hiện chúng nữa, ca này chứng minh điều đó). Các
ngày 11/12, 10/12, 06/12, 30/09, 24/09 là dữ liệu thật không chỉnh. Hai ảnh thêm cho các mức Sleep Score
Garmin còn lại: `giac-ngu-rat-tot-2026-10-24` (90, Rất tốt) và `giac-ngu-kem-2026-11-10` (29, Kém), dữ
liệu thật không chỉnh.
Số đo gốc và ảnh: `plans/261212-1550-strain-daily-activity-and-energy-ring/evidence/`
(`measurements.json`).

Ảnh từng dải màu (cùng thư mục, hậu tố `-402x874` và `-430x932`):

| Dải | Ảnh | Số hiển thị | Màu đọc từ trình duyệt |
|---|---|---|---|
| Dồi dào | `nang-luong-doi-dao-2026-12-11` | 84 | `rgb(47, 168, 79)` |
| Ổn | `nang-luong-on-2026-12-06` | 55 | `rgb(34, 199, 189)` |
| Đang cạn | `nang-luong-dang-can-2026-12-10` | 27 | `rgb(255, 138, 43)` |
| Cần nghỉ | `nang-luong-can-nghi-2026-12-09` | 23 | `rgb(255, 90, 90)` |
