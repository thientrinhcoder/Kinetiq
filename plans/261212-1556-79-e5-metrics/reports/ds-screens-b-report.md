# Báo cáo luồng `ds-screens-b` (đợt 2)

Nhánh `feat/e5-ds-screens-b`, cắt từ `feat/e5-metrics` (`a7ef7bd`). Chỉ tài liệu thiết kế và manual test; không
code React, không sửa hợp đồng, không chạy tiến trình nền nào.

## Đã làm

- **#99** Ba màn chi tiết: Stress và năng lượng, Thể lực, Sinh hoạt và cơ thể. Mỗi tệp có route, thứ tự khối,
  thành phần (dùng lại `charts.md`), chữ tiếng Việt, trạng thái, ánh xạ mã catalog, phép tính màn đầu, câu đọc,
  dữ liệu mẫu từ fixture. Mọi mã có xu hướng của ba màn (6 + 2 + 10) có thẻ xu hướng 7/30/90; đã kiểm bằng lệnh
  MT-99-01 (`THIẾU 0`).
- **#227** Đường Căng thẳng 24 giờ, bốn dải + Vận động + Không đo, thời gian theo dải, `Ước tính từ nhịp tim`,
  câu "không phải đo cảm xúc" nguyên văn PO #222, `Thiếu dữ liệu đeo`, thẻ số Garmin đối chiếu. Thẻ Căng thẳng
  nằm trong màn đầu 402×874 tới hết chú giải ở mọi ca.
- **#234** Phần Năng lượng (mức hiện tại, nạp, tiêu, dải, `Đang hiệu chỉnh`, `Cập nhật lúc …`, Body Battery
  (Garmin) vẽ chồng và bảng đối chiếu, sự kiện Body Battery) và mục mới **10. Thẻ Năng lượng** trong
  `today-screen.md`: đặt sau thẻ khuyến nghị nên phép tính màn đầu E4 không đổi (556 / 584 / 768 ≤ 776); đã
  so ba phương án vị trí.
- Khung chung cho màn Chỉ số chi tiết (quay lại, `h1`, bộ chọn ngày, một bộ chọn khoảng dính cho cả màn, trạng
  thái cả màn) ở `metrics-stress-energy.md` §1, hai tệp kia dẫn tới.

## Tệp chính

| Tệp | Nội dung |
|---|---|
| `docs/design/metrics-stress-energy.md` | Màn `/chi-so/stress`, khung chung §1 |
| `docs/design/metrics-fitness.md` | Màn `/chi-so/the-luc` |
| `docs/design/metrics-body.md` | Màn `/chi-so/sinh-hoat` |
| `docs/design/today-screen.md` | Thêm khối 4a ở §1, một gạch đầu dòng ở §2.4, mục 10 Thẻ Năng lượng |
| `plans/…/manual-tests/99-stress-fitness-body-design.md` | 17 ca, gồm phần Chuẩn bị dùng chung |
| `plans/…/manual-tests/227-stress-curve-design.md` | 11 ca |
| `plans/…/manual-tests/234-energy-design.md` | 12 ca |

## Hợp đồng thêm vào

Không có. Hai phút vận động trên màn Sinh hoạt lấy qua `GET /api/metrics/trend` (mã thuộc màn `strain`, xu hướng
nhận mọi mã có `trend: true`), không cần trường mới.

## Lệnh kiểm tra

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` | Thoát 0 (lint: 1 cảnh báo có sẵn ở `apps/web`, không thuộc luồng) |
| `node docs/design/metric-dictionary.mjs --check` | `KHỚP 196 mã` |
| Lệnh MT-99-01 (mã có xu hướng ↔ bảng ánh xạ) | 18 dòng `CÓ`, `THIẾU 0` |

Số mẫu Căng thẳng trong tài liệu (`38`, `93`, `4g56p`, `5g06p`, `2g06p`, `56p`, `2g16p`, `1g00p`; phủ `94%`; ca thiếu
đeo `48%`) tính lại từ công thức sinh `stressDayFullFixture`, `stressDayLowWearFixture`; số Năng lượng tại các mốc
chạm tính từ mốc nội suy của `energyDayTestVectorFixture`, `energyDayCalibratingFixture`.

## Lệch so với plan và lý do

- **Năm trường Garmin không có của màn Thể lực gộp vào một thẻ** năm dòng `Thiết bị không hỗ trợ` thay vì năm khối
  cao 332 của `charts.md` §1.3: mỗi mã vẫn một dòng đúng chữ, màn ngắn hơn khoảng 1.700 điểm ảnh.
- **Dòng đọc số mặc định "giá trị gần nhất"** cho VO2 max, tuổi thể lực, cân nặng, BMI, tỷ lệ mỡ, khối lượng cơ
  (`charts.md` mặc định là ngày `end`): các chỉ số này không có số mỗi ngày nên mặc định "hôm nay" gần như luôn là
  `—`.
- **Chữ `Tiêu`** cho lượng rút (AC #234 viết "nạp và rút") theo tên catalog `energy.self_drained` (`Năng lượng
  tiêu`) và `charts.md` §5.4, để một khái niệm chỉ có một tên.
- **`Đang hiệu chỉnh (n/3 ngày)` với `n = daysCollected + 1`** để khớp `charts.md` §5.4 (`2/3` cho ngày thứ hai,
  khi `daysCollected = 1`); khác cách `Đang học (5/14 ngày)` đếm ngày đã có.

## Việc cần luồng khác

| Việc | Luồng | Lý do |
|---|---|---|
| Prop `headingLevel` (2 hoặc 3) cho `figure` của biểu đồ; `readoutDefault: "end" \| "latest"` cho `TrendChart`; chip dải trong dòng đọc số xu hướng Căng thẳng, Năng lượng; vòng `sm` nhận `kind="energy"` (màu `energy-<band>`) | `fe-charts` hoặc `fe-stress-energy` | Màn dùng thẻ biểu đồ làm đầu mục (`h2`); chỉ số thưa; màu không là tín hiệu duy nhất |
| Nối `todayEnergyFixture` vào kịch bản mock `ready`, `todayEnergyCalibratingFixture` vào `learning`; thêm kịch bản `stress-low-wear` | `fe-stress-energy` | Manual test 227, 234 chụp được trên bản mock |
| `StressDay.gaps` có khoảng `sleep` (giấc chính, ngủ trưa) | `be-derived`; fixture thuộc `contracts` | Hợp đồng cho phép `kind: "sleep"` nhưng fixture không có; thiếu thì trục 24 giờ vẽ 00:00–06:10 thành Không đo, trái với chú giải thời lượng chỉ tính giờ thức |
| Fixture Cirqa: `fitness.vo2max` và `body.*` đang `no_data`; quyết định plan là mã `supported` chưa từng có giá trị trả `unsupported` | `contracts` (fixture), `be-metrics-api` (API) | Màn được thiết kế cho cả hai, nhưng ảnh mock sẽ khác ý plan |
| `metric-dictionary.mjs` định dạng `stress.duration.*`, `stress.self_duration.*` (đơn vị giây) như phút: cột Ví dụ ghi `412g00p`, đúng là `6g52p` (24.720 giây) | `ds-charts` | Lỗi tài liệu sinh; FE đọc theo đó sẽ sai |
| Bảng dịch `type` của sự kiện Body Battery (`SLEEP` Ngủ, `NAP` Ngủ trưa, `ACTIVITY` Vận động, `RECOVERY` Nghỉ ngơi, `STRESS` Stress) đang đặt ở `metrics-stress-energy.md` §7 | `ds-charts` (đưa vào `metric-dictionary.mjs` §5) | Một nguồn dịch nhãn Garmin |

## Câu hỏi còn mở

- `GET /api/today?date=` ngày cũ có trả `energy` không, và `current` khi đó là số cuối ngày? Thiết kế ghi `Số cuối
  ngày 09/12` thay `Cập nhật lúc` (`be-today-spikes`).
- `vigorousDaysAvg`, `vigorousMinutesAvg` của tuổi thể lực Garmin là trung bình mỗi tuần? Thiết kế ghi `ngày/tuần`,
  `/tuần`; cần đối chiếu một payload thật.
- Khung chung màn Chỉ số (quay lại, `h1`, bộ chọn ngày `?ngay=`, bộ chọn khoảng dính) cần thống nhất với
  `ds-screens-a` trước khi luồng đợt 3 dựng.
- `stressYesterday` của `GET /api/today` (#233) chưa có chỗ hiển thị trên Hôm nay; không story DS nào yêu cầu, nên
  thiết kế này không thêm.
