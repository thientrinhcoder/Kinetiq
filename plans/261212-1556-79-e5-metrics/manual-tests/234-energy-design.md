# Manual test #234: thẻ Năng lượng trên Hôm nay và phần Năng lượng của màn Stress và năng lượng

Đặc tả: [`today-screen.md`](../../../docs/design/today-screen.md) mục 10 (gọi tắt "HN §10") và
[`metrics-stress-energy.md`](../../../docs/design/metrics-stress-energy.md) mục 5–7 ("SE"). Chữ bắt buộc: [quyết định
PO #230](../reports/po-decisions.md). AC story: hiện **mức hiện tại**, **lượng nạp và rút**, **Body Battery để đối
chiếu**; story FE đi kèm yêu cầu chữ `Cập nhật lúc 14:02`.

Chạy trên màn thật `/` và `/chi-so/stress` sau đợt 3 (`fe-stress-energy`, `be-today-spikes`). **Chuẩn bị** như
[manual test 99](./99-stress-fitness-body-design.md) mục "Chuẩn bị". Riêng màn Hôm nay:

- Bản mock: `fe-stress-energy` nối `todayEnergyFixture` vào kịch bản `ready` và `todayEnergyCalibratingFixture` vào
  `learning` của `getToday` (báo cáo contracts ghi việc này thuộc luồng đó). Giờ giả lập **01/12/2026 16:20**.
- Bản API: `GET /api/today` của `qa-day` có `energy` (luồng `be-today-spikes`); giờ giả lập là giờ thật của ngày
  cuối seed sau lần `derived:recompute`.
- Đoạn đo màn đầu của Hôm nay dùng đoạn của [manual test 76 E4](../../261211-2118-70-e4-today/manual-tests/76-today-design.md),
  thêm `energy: box(document.querySelector('[data-slot="energy"]'))`.

Ảnh lưu `evidence/234/MT-234-NN-402x874.png`, `…-430x932.png`.

Dữ liệu mẫu bản mock:

| Nơi | Fixture | Số mong đợi |
|---|---|---|
| Thẻ Hôm nay, đầy đủ | `todayEnergyFixture` | `58` `Ổn`; `Lúc dậy 94`, `Nạp 64`, `Tiêu 36`; `Body Battery (Garmin) 61 · Cập nhật lúc 16:12` |
| Thẻ Hôm nay, hiệu chỉnh | `todayEnergyCalibratingFixture` | `50` `Đang cạn`, chip `Đang hiệu chỉnh (1/3 ngày)`; `Lúc dậy —`, `Nạp 0`, `Tiêu 0`; `Body Battery (Garmin) — · Cập nhật lúc 07:15` |
| Màn Stress, đầy đủ | `stressScreenFullFixture` (`energyDayTestVectorFixture`) | `29` `Đang cạn`; `Lúc dậy 94 · nạp 65 · tiêu 66`; `Cập nhật lúc 23:05`; bảng: Hiện tại 29 / 41, Thấp nhất 28 / 24, Nạp 65 / 63, Tiêu 66 / 68 |
| Màn Stress, người mới | `stressScreenLearningFixture` (`energyDayCalibratingFixture`) | `49` `Đang cạn`, chip `Đang hiệu chỉnh (2/3 ngày)`; `Lúc dậy 71 · nạp 32 · tiêu 25`; **`Cập nhật lúc 14:02`**; đoạn 11:30–12:30 nét đứt |

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-234-01 | Thẻ Hôm nay: mức hiện tại, nạp, rút, Body Battery (AC) | Bản mock `ready`, `/`, cả hai cỡ | Cuộn tới `[data-slot="energy"]`; chụp thẻ | Đúng hàng đầu bảng dữ liệu mẫu; vòng `sm` 56×56 cung màu `energy-good`; nhãn `Ổn` bằng chữ; `Tiêu` là lượng rút; Body Battery ở dòng cuối cỡ nhỏ, có chữ `(Garmin)`; thẻ cao 168 ±1 |
| MT-234-02 | Vị trí và màn đầu Hôm nay | Bản mock `ready`, `learning`, `alert`, cả hai cỡ | Mở `/`, chụp màn đầu, chạy đoạn đo | Thứ tự `data-slot`: `…`, `score-row`, `recommendation`, `energy`, `metrics`, …; `firstItemBottom` không đổi so với E4 (556 ở `ready`, ≤ 776 ở mọi kịch bản, `fits: true`); `energy.top` ≥ `recommendation.bottom` + 12 |
| MT-234-03 | Đang hiệu chỉnh | Bản mock `learning`, `/`, cả hai cỡ | Chụp thẻ | Hàng thứ hai bảng dữ liệu mẫu; chip `Đang hiệu chỉnh (1/3 ngày)` biểu tượng đồng hồ cát; ô `Lúc dậy` là `—` (không `0`); thẻ cao 176 ±1 |
| MT-234-04 | Liên kết sang chi tiết | Bản mock `ready`, 402×874 | Chạm thẻ | Tới `/chi-so/stress#nang-luong`; tiêu đề `Năng lượng` nằm ngay dưới đầu trang, không bị che (`top` ≥ 114); vùng chạm thẻ 370×168 |
| MT-234-05 | Phần Năng lượng của màn Stress | Bản mock `ready`, `/chi-so/stress?ngay=2026-12-01`, giờ 23:10, cả hai cỡ | Chụp khối `energy-day` | `29` + chip `Đang cạn`; dòng phụ `Lúc dậy 94 · nạp 65 · tiêu 66`; bên phải tiêu đề `Cập nhật lúc 23:05`; đường Năng lượng đổi màu theo dải; đường Body Battery nét đứt mảnh màu xám; chú giải `Dồi dào 76–100`, `Ổn 51–75`, `Đang cạn 26–50`, `Cần nghỉ 5–25`, `Body Battery (Garmin), để đối chiếu` |
| MT-234-06 | Bảng đối chiếu Body Battery | Như MT-234-05 | Chụp `energy-vendor`; đọc DOM | Bảng `table` có hai cột `Năng lượng`, `Body Battery (Garmin)`, bốn dòng `Hiện tại`, `Thấp nhất`, `Nạp`, `Tiêu` đúng số ở bảng dữ liệu mẫu; câu cuối nói Body Battery chỉ để đối chiếu |
| MT-234-07 | `Cập nhật lúc 14:02`, ước tính, hiệu chỉnh | Bản mock `learning`, `/chi-so/stress?ngay=2026-12-01`, cả hai cỡ | Chụp `energy-day`; chạm 12:00 | `Cập nhật lúc 14:02`; chip `Đang hiệu chỉnh (2/3 ngày)`; đoạn 11:30–12:30 nét đứt trên nền gạch Không đo; chạm 12:00 → `47 · Đang cạn`, `12:00 · ước tính`; chú giải có `Ước tính khi không có nhịp tim` |
| MT-234-08 | Sự kiện Body Battery | Bản mock `ready` | Chụp `energy-events` | Ba dòng `Ngủ · 23:00, 30/11 · 7g12p · +62`, `Vận động · 06:12 · 42p · −11`, `Vận động · 17:45 · 35p · −8`; không chữ `SLEEP`, `ACTIVITY`. Kịch bản `learning` (không sự kiện): khối ẩn |
| MT-234-09 | Chưa có Năng lượng | Bản mock `no-data` (`/` khi `energy` vắng; `/chi-so/stress`) | Chụp | Hôm nay: thẻ `Năng lượng` vòng `—`, `Chưa có Năng lượng`, câu hướng dẫn đeo đồng hồ, không ba số; màn Stress: khối trống `Chưa có Năng lượng hôm nay`, bảng đối chiếu `—`, không `0` |
| MT-234-10 | Số trùng nhau giữa hai màn | Bản API `qa-day`, cùng ngày, cùng lần đồng bộ | Ghi số của thẻ Hôm nay và khối 3 màn Stress vào `MT-234-10.json` | `current`, `atWake`, `charged`, `drained` làm tròn bằng nhau ở hai màn; `Cập nhật lúc` cùng giờ; Body Battery của thẻ bằng cột Garmin dòng `Hiện tại` |
| MT-234-11 | Trình đọc màn hình | VoiceOver, bản mock `ready` và `learning` | Đọc thẻ Hôm nay và khối 3 | Thẻ Hôm nay là một liên kết đọc đúng câu HN §10.4 (bắt đầu `Năng lượng 58 trên 100, mức Ổn.`); không đọc số hai lần; khối 3 đọc câu SE §10.1; bảng đọc theo ô |
| MT-234-12 | Giảm chuyển động, màu, định dạng | `reducedMotion: "reduce"`, Achromatopsia, 402×874 | Mở `/`, chụp ngay | Vòng `sm` ở giá trị cuối ngay lần chụp đầu; dải đọc được qua chữ; số nguyên không có `,9`; giờ 24 giờ; dấu trừ `−` ở sự kiện |

## Tổng hợp

Ghi Đạt / Không đạt và đường dẫn evidence vào `evidence/results-ui.md`; ca không đạt giao lại `fe-stress-energy`
(màn, thẻ), `be-today-spikes` (`energy` của `GET /api/today`) hoặc `ds-screens-b` (đặc tả).
