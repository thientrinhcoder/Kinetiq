# Trang Tập luyện

`/chi-so/tap-luyen`, mở từ mục **Tập luyện** ở tab Chỉ số (`/chi-so`, thay chỗ "Mức gắng sức" trước đây). Cho biết
tải tập gần đây đang đẩy thể lực đi đâu, theo [đặc tả công thức](../health-metrics-formula-spec.md) mục 19. Màn
Hôm nay **không đổi**.

Đầu trang là thẻ **Sẵn sàng tập** (mục 6), rồi bốn khối Trạng thái, Tải tập, VO2 max, HRV Status.

Dữ liệu: `GET /api/training-status/:date` (`TrainingStatusDay` trong `packages/contracts/src/training-status.ts`),
đọc dòng `scores` có `kind = 'training_status'`; thẻ Sẵn sàng tập đọc `GET /api/readiness/:date`. Code: `apps/web/src/app/chi-so/tap-luyen/page.tsx`,
`apps/web/src/components/training/` (`training-day-view.tsx`, lời giải thích ở `training-copy.ts`), tải dữ liệu ở
`apps/web/src/lib/training/`.

## 1. Chọn ngày

Giống màn Căng thẳng: `h1` "Tập luyện", bộ chọn ngày `DateStepper`, ngày ở `?ngay=YYYY-MM-DD`, hôm nay là đường dẫn
trần, ngày tương lai hoặc sai dạng về hôm nay, đổi ngày hiện khung xương.

## 2. Bốn khối

1. **Trạng thái**: nhãn lớn (Hiệu quả, Duy trì, Phục hồi, Giảm sút, Không hiệu quả, Quá tải, Chưa đủ dữ liệu), chip
   **Ước tính từ tải tập, VO2 max và HRV** (luôn có), câu ý nghĩa của nhãn, rồi câu giải thích dựng từ luật đã áp và
   các số đã lưu (ví dụ "ACWR 1,53 lớn hơn 1,5: tải 7 ngày gấp 1,53 lần nền 28 ngày."). ACWR trong câu giải thích giữ hai
   chữ số; khi giá trị làm tròn hai chữ số bằng đúng một ngưỡng mà câu so sánh (ví dụ 0,7963 là "0,80" nhưng nhỏ hơn 0,8) thì
   hiện ba chữ số ("ACWR 0,796 nhỏ hơn 0,8"), và thêm chữ số nữa nếu ba chữ số vẫn trùng ngưỡng (`acwrText` ở
   `training-copy.ts`). Khi kết quả thô của hôm nay khác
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
`training-route.test.ts`, `metrics-page.test.ts` (liên kết ở tab Chỉ số), `readiness-card.test.ts` (thẻ Sẵn sàng tập).

## 6. Thẻ Sẵn sàng tập (đầu trang)

Theo [đặc tả công thức](../health-metrics-formula-spec.md) mục 20. Dữ liệu `GET /api/readiness/:date`
(`ReadinessDay` ở `packages/contracts/src/readiness.ts`, dòng `scores.kind = 'readiness'`). Code:
`apps/web/src/components/readiness/` (`readiness-card.tsx`, câu chữ ở `readiness-copy.ts`, khung xương), tải dữ liệu ở
`apps/web/src/lib/readiness/`. Có `Suspense` riêng nên thẻ và phần Trạng thái tải độc lập; lỗi API của thẻ không che phần bên dưới.
Màn Hôm nay **không đổi**.

Nội dung theo thứ tự:

1. Tiêu đề **Sẵn sàng tập**, chip **Tạm tính** (sắc thái `fair`, hiện khi cờ `readiness_uncalibrated` hoặc Hồi phục còn nền
   dưới 14 ngày; hiện luôn cho tới khi nhật ký có đủ 30 ngày cảm nhận năng lượng, spec 20.5) và chip **Ước tính từ sáu yếu
   tố, không phải số của Garmin**.
2. Điểm lớn (làm tròn, `font-numeric`), "/ 100", chip dải: **Rất sẵn sàng** (≥ 80, `good-solid`), **Sẵn sàng** (60–79,
   `good`), **Vừa phải** (40–59, `fair`), **Nên nhẹ tay** (< 40, `low`). Màu điểm cùng họ màu hồi phục; dải luôn là chữ.
3. Lời khuyên một dòng theo dải: "Có thể tập nặng", "Tập vừa sức", "Tập nhẹ", "Nên nghỉ hoặc vận động rất nhẹ".
4. Giờ hồi phục còn lại lúc thức dậy ("Còn khoảng 24 giờ hồi phục từ các buổi tập gần đây, tính lúc thức dậy." hoặc "Không còn
   giờ hồi phục…").
5. **Điểm được tạo từ**: một hàng cho mỗi thành phần có dữ liệu (Hồi phục, Sleep Score Garmin, Nợ ngủ, Tải gần đây, Thời gian
   hồi phục, Căng thẳng hôm qua): điểm 0–100, thanh `aria-hidden` (xanh từ 67, vàng từ 34, đỏ cam dưới 34), và dòng phụ
   "giá trị gốc · chiếm X% điểm · góp Y". X là trọng số đã chia lại. Thiếu thành phần thì có câu nêu thành phần nào thiếu
   và nói trọng số được chia lại.
6. **Buổi tập còn đang hồi phục**: tên buổi (cùng cách đặt tên với khối Tải tập) và số giờ còn lại; ẩn khi không còn giờ nào.
7. Ghi chú buổi dùng TRIMP thay Training Load hoặc buổi thiếu tải; câu giải thích nhãn Tạm tính.

Ngày chưa có điểm (thiếu Hồi phục hoặc dưới 4 thành phần) hiện thẻ viền ngoài giải thích điều kiện, không điền số.
