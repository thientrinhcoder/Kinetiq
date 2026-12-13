# Trang Căng thẳng

`/chi-so/cang-thang`, mở từ mục **Căng thẳng** ở tab Chỉ số (`/chi-so`). Ước tính căng thẳng sinh lý lúc thức từ
nhịp tim, theo [đặc tả công thức](../health-metrics-formula-spec.md) mục 16. Màn Hôm nay **không đổi**: ô "Căng
thẳng" ở đó vẫn là số của Garmin.

Dữ liệu: `GET /api/stress/:date` (`StressDay` trong `packages/contracts/src/stress.ts`), đọc dòng `scores` có
`kind = 'stress'` và số Garmin ở `daily_metrics.stress_*`. Code: `apps/web/src/app/chi-so/cang-thang/page.tsx`,
`apps/web/src/components/stress/`, hình học biểu đồ `apps/web/src/lib/stress/stress-chart.ts`.

## 1. Chọn ngày

Dưới `h1` "Căng thẳng" là bộ chọn ngày `‹ Thứ Bảy, 05/12 ›` (cùng `DateStepper` với màn Hôm nay, nhãn là `h2`).
Ngày chọn nằm ở `?ngay=YYYY-MM-DD`; hôm nay là đường dẫn trần. Ngày tương lai hoặc sai dạng thì về hôm nay. Đổi
ngày hiện khung xương, không giữ nội dung ngày cũ.

## 2. Bốn khối

1. **Trung bình trong ngày**: `stress.avg` làm tròn, nhãn dải, chip **Ước tính từ nhịp tim** (luôn có), chip
   **Tạm tính** (nền nhịp nghỉ chưa đủ 14 ngày) và **Thiếu dữ liệu đeo** (độ phủ < 60%). Hàng phụ: Cao nhất (trung
   bình trượt 30 phút), Khi ngủ (`stress.sleep_avg`, đêm trước, báo riêng), Độ phủ nhịp tim.
2. **Trong ngày**: đường S(t) theo ô 10 phút trên nền bốn dải, trục giờ Việt Nam. Các ô liên tiếp nối một nét; ô
   chỉ có mẫu vận động ngắt nét và hiện thành vạch xám dưới trục (chú thích chỉ hiện khi ngày có vạch).
3. **Thời gian theo mức**: thanh xếp chồng bốn dải (tỉ lệ trong thời gian có điểm) và bảng Nghỉ, Thấp, Vừa, Cao,
   Vận động, Không đo: cột Kinetiq, cột Garmin (chữ nhỏ, `text-subtle`).
4. **Số của Garmin, để đối chiếu**: Trung bình, Cao nhất, nhãn mức (Bình tĩnh, Cân bằng, Căng thẳng, Rất căng
   thẳng; nhãn lạ không hiện). Viền ngoài, không dùng làm đầu vào.

## 3. Dải và màu

Làm tròn trước, xếp dải sau (như [`score-bands.md`](score-bands.md)); `packages/contracts/src/stress.ts` giữ hàm
`stressBandOf` dùng chung với API. Màu không là tín hiệu duy nhất: mỗi dải luôn kèm nhãn chữ.

| Điểm hiển thị | `band` | Nhãn | Token | Hex |
|---|---|---|---|---|
| 0–25 | `rest` | Nghỉ | `stress-rest` | `#5ab0ff` |
| 26–50 | `low` | Thấp | `stress-low` | `#f1d96b` |
| 51–75 | `medium` | Vừa | `stress-medium` | `#ff9f5a` |
| 76–100 | `high` | Cao | `stress-high` | `#ff6a4d` |

Bốn token `--color-stress-*` nằm trong `apps/web/src/styles/tokens.css`, cặp màu có trong
[`contrast-report.md`](contrast-report.md) (chữ trên bốn nền ≥ 5,22:1, nét trên `ring-track` ≥ 5,02:1). Đường S(t)
dùng `stroke-text`; nền dải tô cùng token ở độ đậm 10%.

## 4. Trạng thái

| Tình huống | Hiển thị |
|---|---|
| Ngày chưa có dòng điểm (`kinetiq` null) | Trạng thái trống "Chưa có căng thẳng cho ngày này"; vẫn hiện khối Garmin |
| Có dòng nhưng không mẫu nào được tính | `—`, chuỗi rỗng ghi "Chưa có đoạn nào trong ngày đủ điều kiện để tính." |
| Thiếu nhịp nghỉ nền hoặc nhịp tối đa (`stress_not_computable`) | `—` kèm câu giải thích |
| Garmin chưa trả số | "Garmin chưa trả số căng thẳng cho ngày này."; không bịa số |
| API lỗi | `TodayError` (thử lại), 401 thì kiểm lại phiên |

Không có dữ liệu mẫu cho trang này: chế độ `mock` vẫn gọi API.

## 5. Bố cục và số đo

Cột nội dung 370px ở 402px; biểu đồ vẽ trong hệ toạ độ 338×188 nên gần tỉ lệ 1:1 (ở 430px phóng khoảng 1,08).
Nhãn giờ cách nhau 4 giờ khi ngày dài hơn 14 giờ (3 giờ khi tới 14 giờ, 2 giờ khi tới 8 giờ); nhãn sát mép phải
căn phải để không bị cắt. Lời đọc của biểu đồ: `Đường căng thẳng trong ngày, từ 06:10 đến 22:20, trung bình 45,
mức Thấp, cao nhất 79, ước tính từ nhịp tim`.

Ảnh chụp từ bản sao dữ liệu thật (402×874 và 430×932, DSF 2, không cuộn ngang ở cả tám ảnh) ở
`plans/261213-1020-stress-training-readiness/evidence/`: `chi-so-*`, `cang-thang-2026-12-05-*` (nhịp cao, trung
bình 65, Vừa), `cang-thang-2026-11-24-*` (có buổi tập, vạch vận động), `cang-thang-2026-12-11-*`; hậu tố
`-trang-day-du` là cả trang.
