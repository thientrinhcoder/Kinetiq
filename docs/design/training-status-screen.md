# Trang Tập luyện

`/chi-so/tap-luyen`, mở từ mục **Tập luyện** ở tab Chỉ số (`/chi-so`, thay chỗ "Mức gắng sức" trước đây). Cho biết
tải tập gần đây đang đẩy thể lực đi đâu, theo [đặc tả công thức](../health-metrics-formula-spec.md) mục 19. Màn
Hôm nay **không đổi**.

Dữ liệu: `GET /api/training-status/:date` (`TrainingStatusDay` trong `packages/contracts/src/training-status.ts`),
đọc dòng `scores` có `kind = 'training_status'`. Code: `apps/web/src/app/chi-so/tap-luyen/page.tsx`,
`apps/web/src/components/training/` (`training-day-view.tsx`, lời giải thích ở `training-copy.ts`), tải dữ liệu ở
`apps/web/src/lib/training/`.

## 1. Chọn ngày

Giống màn Căng thẳng: `h1` "Tập luyện", bộ chọn ngày `DateStepper`, ngày ở `?ngay=YYYY-MM-DD`, hôm nay là đường dẫn
trần, ngày tương lai hoặc sai dạng về hôm nay, đổi ngày hiện khung xương.

## 2. Bốn khối

1. **Trạng thái**: nhãn lớn (Hiệu quả, Duy trì, Phục hồi, Giảm sút, Không hiệu quả, Quá tải, Chưa đủ dữ liệu), chip
   **Ước tính từ tải tập, VO2 max và HRV** (luôn có), câu ý nghĩa của nhãn, rồi câu giải thích dựng từ luật đã áp và
   các số đã lưu (ví dụ "ACWR 1,53 lớn hơn 1,5: tải 7 ngày gấp 1,53 lần nền 28 ngày."). Khi kết quả thô của hôm nay khác
   nhãn đang hiển thị (nhãn chỉ đổi sau 2 ngày liên tiếp) có chip **Chờ xác nhận** và một câu nói rõ đang giữ nhãn nào.
2. **Tải tập**: ACWR, tải 7 ngày, tải 28 ngày (trung bình trượt), hai thanh so sánh, và danh sách buổi tập 7 ngày gần
   nhất kèm nguồn tải (Garmin, Tính từ nhịp tim, Thiếu tải). Ghi chú xuất hiện khi có buổi dùng TRIMP thay thế hoặc
   buổi thiếu tải. Dòng cuối nhắc đây là gợi ý nghỉ hay tập, không dự báo chấn thương.
3. **Xu hướng VO2 max** (28 ngày): Tăng, Đi ngang, Giảm hoặc Chưa rõ, giá trị đo cuối và khoảng ngày. Chưa rõ thì nói
   cần gì (hai lần đo cách nhau từ 7 ngày).
4. **HRV Status của Garmin**: viền ngoài. Hiện nhãn Việt hoá (Cân bằng, Lệch cân bằng, Thấp, Kém; nhãn lạ không hiện).
   Chỉ Thấp và Kém được coi là xấu và làm nhãn nặng hơn.

Ngày chưa có dòng điểm hiện trạng thái trống, không điền số.

## 3. Nhãn và sắc thái

Màu không là tín hiệu duy nhất; nhãn luôn là chữ. Chỉ chip phụ dùng sắc thái (`fair` cho Chờ xác nhận, `low` cho
HRV xấu), cặp màu đã nằm trong [`contrast-report.md`](contrast-report.md). Các số dùng `font-numeric tabular-nums`.

## 4. Khả năng truy cập

Mỗi khối là `role="group"` gắn `aria-labelledby` vào tiêu đề `h2`. Thanh so sánh là phụ (`aria-hidden`), giá trị nằm
ngay cạnh bằng chữ. Hàng buổi tập chạm được cao tối thiểu theo token `min-h-touch` của liên kết, không có hành động
trong hàng.

## 5. Kiểm thử

`training-day-view.test.ts` (cấu trúc, số theo định dạng Việt Nam, lời giải thích theo từng luật, trạng thái trống),
`training-route.test.ts`, `metrics-page.test.ts` (liên kết ở tab Chỉ số).
