# Manual test #227: đường Căng thẳng trong ngày, bốn dải, số Garmin để đối chiếu

Đặc tả: [`metrics-stress-energy.md`](../../../docs/design/metrics-stress-energy.md) mục 3, 4, 8, 10 (gọi tắt "SE");
thành phần biểu đồ [`charts.md`](../../../docs/design/charts.md) §5.1–§5.3. Chữ bắt buộc: [quyết định PO
#222](../reports/po-decisions.md). AC story: có nhãn **`Ước tính từ nhịp tim`** và trạng thái **`Thiếu dữ liệu
đeo`**; thêm phần của story: đường trong ngày, bốn dải, số của Garmin để đối chiếu.

Chạy trên màn thật `/chi-so/stress` sau đợt 3 (`fe-stress-energy`). **Chuẩn bị** như
[manual test 99](./99-stress-fitness-body-design.md) mục "Chuẩn bị" (bản API cổng 4954/4955, bản mock cổng 4956,
Playwright, safe-area, đoạn đo dùng chung). Ảnh lưu `evidence/227/MT-227-NN-402x874.png`, `…-430x932.png`.

Ca `Thiếu dữ liệu đeo` cần một ngày phủ dưới 60% giờ thức. Hai đường, chọn một và ghi vào evidence:

- Bản API: trong database `kinetiq_e5_qaui`, ngày `D` của `qa-day` xoá mẫu nhịp tim 10:00–18:30 (sao lưu trước,
  câu SQL và số dòng ghi vào `MT-227-04.txt`), rồi `derived:recompute -- --user <id> --from D`.
- Bản mock: kịch bản `stress-low-wear` (trả `stressDayLowWearFixture`) do `fe-stress-energy` thêm vào mock khi dựng
  màn; nếu chưa có thì ca chạy bằng bản API.

Dữ liệu mẫu bản mock (`stressScreenFullFixture`, ngày 01/12/2026): Căng thẳng trung bình `38` Thấp, cao nhất `93`,
khi ngủ `12`; Nghỉ `4g56p`, Thấp `5g06p`, Vừa `2g06p`, Cao `56p`, Vận động `2g16p`, Không đo `1g00p`; độ phủ `94%`;
Garmin `32`, `88`, `Cân bằng`, Nghỉ `6g52p`, Thấp `3g06p`, Vừa `1g32p`, Cao `28p`, Vận động `1g17p`, Không phân loại
`1g04p`.

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-227-01 | Nhãn `Ước tính từ nhịp tim` (AC) | Bản mock `ready`, `/chi-so/stress?ngay=2026-12-01`, cả hai cỡ | Chụp màn đầu; chụp thẻ xu hướng `Căng thẳng` và `Căng thẳng khi ngủ`; `page.getByText("Ước tính từ nhịp tim").count()` | Chữ nằm cạnh tiêu đề `Căng thẳng` của thẻ trong ngày và của hai thẻ xu hướng Căng thẳng: đếm được **3**; không có ở thẻ số Garmin; chữ `text-caption`, đọc được (6,29:1 trên `surface`) |
| MT-227-02 | Câu "không phải đo cảm xúc" | Như MT-227-01 | Đọc chữ dưới chú giải | Đúng nguyên văn `Căng thẳng ở đây là mức nhịp tim cao hơn nhịp nghỉ của bạn khi không tập luyện. Đây không phải đo cảm xúc.`; nằm trong màn đầu ở 402×874 (đáy ≤ `navTop`) |
| MT-227-03 | Đường 24 giờ, bốn dải, Vận động, Không đo | Như MT-227-01 | Chụp thẻ; phóng 200% quanh 06:12–07:24, 13:00–14:00, 15:00–16:30 | Trục `00:00 06:00 12:00 18:00 24:00`; cột khối 10 phút tô bốn màu dải; khoảng 06:12–07:24 và 17:45–18:50 gạch 45° có chữ `Vận động`; 13:00–14:00 gạch −45° (khác chiều) có chữ `Không đo`; cơn 15:00–16:30 có cột màu `Cao`; không cột nào trong khoảng gạch; chú giải sáu dòng đúng số mẫu ở trên, thứ tự `Nghỉ`, `Thấp`, `Vừa`, `Cao`, `Vận động`, `Không đo`; thanh thời gian 8px cùng thứ tự |
| MT-227-04 | Trạng thái `Thiếu dữ liệu đeo` (AC) | Ngày phủ dưới 60% (bản API hoặc mock `stress-low-wear`), cả hai cỡ | Chụp màn đầu; chạy đoạn đo | Chip `Thiếu dữ liệu đeo` ngay dưới dòng đọc số; khoảng không đeo gạch Không đo có chữ `Không đo`; dòng cuối `Độ phủ dữ liệu đeo 48% · …` (mock) hoặc số phủ thật dưới 60%; vẫn vẽ phần có số; `data-state="partial"`; đáy chú giải ≤ `navTop` |
| MT-227-05 | Số Garmin để đối chiếu | Bản mock `ready` | Chụp thẻ `Số của Garmin để đối chiếu` | `Stress trung bình (Garmin) 32`, `Stress cao nhất (Garmin) 88`, `Mức stress ngày (Garmin) Cân bằng`; `Thời gian theo mức (Garmin)` sáu ô đúng số ở trên, **không** ô màu; câu cuối nói gói Personal không có stress theo giờ và hai số có thể lệch nhau; không chữ `BALANCED` |
| MT-227-06 | Chạm và đọc số | Bản mock `ready`, 402×874 | Chạm khối 14:20, 15:30, 06:30, 13:30, 03:00 (`page.touchscreen.tap`) | Lần lượt `37 · Thấp` + `14:20–14:30`; `97 · Cao` + `15:30–15:40`; `—` + `06:30 · Vận động`; `—` + `13:30 · Không đo: không có nhịp tim`; `—` + `03:00 · Đang ngủ` (khi API trả khoảng ngủ; xem báo cáo `ds-screens-b`, câu hỏi khoảng `sleep`) |
| MT-227-07 | Phép tính màn đầu | Bản mock `ready` và ca MT-227-04, 402×874 | Đoạn đo: `bottom` của legend (`[data-slot="stress-day"] [data-part="legend"]`) và của thẻ | Thẻ bắt đầu 278 ±1; ca đủ: đáy thẻ ≤ 776 (SE §3.1: 758); ca thiếu dữ liệu đeo: đáy chú giải ≤ 776 (694) |
| MT-227-08 | Đang học | Bản mock `learning` | Chụp màn đầu | Chip `Đang học cơ thể bạn (4/14 ngày)`; vẫn vẽ cột; xu hướng Căng thẳng không có dải nền |
| MT-227-09 | Ngày không có dữ liệu | Bản mock `no-data` | Chụp thẻ | `Chưa có dữ liệu hôm nay` (giờ giả lập cùng ngày 01/12) + `Đeo đồng hồ và đồng bộ Garmin để xem Căng thẳng trong ngày.`; chú giải ẩn; câu "không phải đo cảm xúc" vẫn hiện; cao bằng ca đủ (±1); thẻ Garmin ghi `Garmin chưa trả số stress cho ngày này.` |
| MT-227-10 | Trình đọc màn hình | VoiceOver, bản mock `ready` | Đọc thẻ, vào slider bằng Tab, ← → | Câu tóm tắt đúng SE §10.1 (có `ước tính từ nhịp tim`, sáu thời lượng `giờ … phút`, hai khoảng Vận động, khoảng Không đo, câu "không phải đo cảm xúc"); slider đọc `14:20 tới 14:30: 37, mức Thấp`; SVG không đọc |
| MT-227-11 | Màu không là tín hiệu duy nhất | Achromatopsia, 402×874 | Chụp thẻ | Phân biệt được dải qua trục 0/25/50/75/100 và dòng đọc số có tên dải; Vận động và Không đo qua chiều gạch và chữ |

## Tổng hợp

Ghi Đạt / Không đạt và đường dẫn evidence vào `evidence/results-ui.md`; ca không đạt giao lại `fe-stress-energy`
(màn) hoặc `ds-screens-b` (đặc tả).
