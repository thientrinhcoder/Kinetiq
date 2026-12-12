# Vòng Năng lượng và hàng bốn vòng

Vòng thứ tư của màn Hôm nay (`/`): **Năng lượng** 0–100, hiển thị Body Battery hiện tại của Garmin.
Dữ liệu: khối `energy` của `TodayResponse` (`packages/contracts/src/today.ts`), đọc từ cột đã có
`daily_metrics.body_battery_latest`, `_max`, `_min` (chỉ dòng nguồn `garmin`, thời điểm dữ liệu từ `raw_payloads.fetched_at` qua `daily_metrics.raw_payload_id`); không lấy thêm endpoint Garmin, không migration.
Code: `apps/web/src/components/score/energy-ring.tsx`, `energy-bands.ts`,
`apps/web/src/components/today/score-row.tsx`. Dải theo
[đặc tả công thức](../health-metrics-formula-spec.md) §17.2, để giai đoạn sau đổi sang Năng lượng của
Kinetiq mà người dùng không phải học lại.

## 1. Dải, nhãn, màu

Làm tròn trước, xếp dải sau (cùng quy tắc [`score-bands.md`](score-bands.md)). Màu không là tín hiệu
duy nhất: mỗi dải có nhãn chữ và biểu tượng pin riêng.

| Số hiển thị | `band` | Nhãn | Biểu tượng | Token màu cung và nhãn |
|---|---|---|---|---|
| 76–100 | `full` | Dồi dào | `BatteryFull` | `recovery-good` |
| 51–75 | `ok` | Ổn | `BatteryMedium` | `recovery-good` |
| 26–50 | `low` | Đang cạn | `BatteryLow` | `recovery-fair` |
| 0–25 | `drained` | Cần nghỉ | `BatteryWarning` | `recovery-low` |

Dải "Cần nghỉ" giữ 0–25 dù §17.2 ghi 5–25: Body Battery của Garmin có thể là 0–4 ở một số thiết bị và thời điểm nên không loại; Năng lượng của Kinetiq (§17) mới kẹp từ 5.

Không thêm token mới. Hiện chưa có token màu riêng cho Năng lượng (`stress` dành cho Căng thẳng), nên
vòng mượn ba màu trạng thái; "Dồi dào" và "Ổn" cùng xanh và chỉ phân biệt bằng chữ và biểu tượng. Điều
này lệch quy tắc 3 của `score-bands.md` ("đỏ, vàng, xanh lá chỉ dành cho Hồi phục") và cần chủ dự án
xác nhận hoặc cấp token riêng; đổi chỉ cần sửa `ENERGY_BAND_INFO` trong `energy-bands.ts`.

Thiếu số (`value` null): giữa vòng hiện `—` màu `text-subtle`, chỉ có đường nền, không nhãn dải, không
chữ phụ; trình đọc màn hình nghe "Năng lượng: chưa có dữ liệu".

## 2. Chữ phụ

| Tình huống | Chữ phụ (`text-caption`, `text-text-muted`) |
|---|---|
| `final` (dữ liệu được lấy sau khi ngày đã đóng) | `Cuối ngày` |
| Có `asOf`, ngày của `asOf` (giờ Việt Nam) trùng ngày của vòng | `Garmin · 14:02` |
| Có `asOf`, khác ngày của vòng | `Garmin · 16:19, 11/12` |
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
- Ba vòng điểm là liên kết tới màn giải thích điểm. Vòng Năng lượng **không phải liên kết** vì chưa có
  màn giải thích.
- Không bọc `Card`; chuyển động cung dùng `animate-ring-fill`, vòng thứ tư lệch `--stagger-ring` × 3.
- Khung xương `TodayBlocksSkeleton` cũng có bốn cột vòng 80px.

### Đo thực tế (Chromium, `deviceScaleFactor` 2, safe-area giả lập 62/34 và 59/34)

Đáy dòng đầu thẻ khuyến nghị phải nằm trên đỉnh thanh đáy.

| Ca | 402×874 (thanh đáy từ 775) | 430×932 (thanh đáy từ 833) |
|---|---|---|
| Hôm nay, đủ dữ liệu: đáy hàng vòng, đáy dòng đầu thẻ | 388, 556 | 385, 553 |
| Ngày đã qua, Strain có "Độ tin cậy thấp" và lý do: đáy hàng vòng, đáy dòng đầu thẻ | 444, 612 | 441, 585 |
| Ngày không có Body Battery | 380, 548 | 377, 521 |

Cả bốn vòng và đầu thẻ khuyến nghị nằm trọn trong màn đầu ở cả hai cỡ, không cuộn ngang
(`scrollWidth` bằng `clientWidth`). Số đo gốc: `plans/261212-1550-strain-daily-activity-and-energy-ring/evidence/measurements.json`; ca "Cuối ngày" đo trước khi `final` đổi cách tính, bố cục không đổi. Ước tính ca xấu nhất (Hồi phục vừa Tạm tính vừa độ tin cậy thấp, kèm
khối cảnh báo): đáy dòng đầu khoảng 734, còn dưới 775; số này là ước tính theo cách tính ở
[`today-screen.md`](today-screen.md) mục 2, chưa đo.
