# Manual test #100: màn Stress và năng lượng

Đặc tả: [`metrics-stress-energy.md`](../../../docs/design/metrics-stress-energy.md). AC: trục 24 giờ, khoảng không đeo hiển thị
rõ; mỗi chỉ số có xu hướng 7/30/90; `lowWear` cảnh báo thiếu đeo; giá trị thiếu không thành 0.

**Chuẩn bị.** Gốc worktree, `pnpm install --frozen-lockfile`, `pnpm build`. Bản mock: `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p 4937`; đặt `localStorage["kinetiq.mockAuth"] = {"sessionEmail":"admin@kinetiq.local","attempts":{}}`. Dữ liệu mock chỉ có ngày 01/12/2026: mở `?ngay=2026-12-01`. Bản api: database `kinetiq_e5_fese`, API 4926, web 4937, máy chủ giả lập Garmin 4948, đồng bộ 16/10–14/11/2026 rồi `derived:recompute`; mở `?ngay=2026-11-14`. Mật khẩu, key ghi vào tệp tạm quyền 600 ngoài repo. Chụp 402×874 và 430×932 (chèn `:root{--safe-top:62px;--safe-bottom:34px}` và `59px`/`34px`), ảnh lưu `evidence/100/`.

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-100-01 | Thứ tự khối, đúng một `h1` | Mở màn mock `ready` | `h1` `Stress và năng lượng`; `h2` `Căng thẳng`, `Năng lượng`, `Xu hướng`; `h3` theo thiết kế; sáu thẻ xu hướng |
| MT-100-02 | Trục 24 giờ, khoảng ngủ, vận động, không đo | Mock `ready`, thẻ Căng thẳng | Khoảng `Ngủ`, `Vận động`, `Không đo` khác màu bốn dải, có chữ; ngày cũ không có đường `Bây giờ` |
| MT-100-03 | `lowWear` | Mock `?kich-ban=stress-low-wear` | Chip `Thiếu dữ liệu đeo`, dòng `Độ phủ dữ liệu đeo 48%`, khoảng `Không đo` 10:00–18:30; Hôm nay không đổi |
| MT-100-04 | Số Garmin đối chiếu | Mock `ready` | `32`, `88`, `Cân bằng`; thời gian theo mức sáu ô; không ô màu |
| MT-100-05 | Năng lượng, đối chiếu, sự kiện | Mock `ready` | `29 Đang cạn`, `Lúc dậy 94 · nạp 65 · tiêu 66`; bảng `Cuối ngày` 29/41; ba sự kiện `+62`, `−11`, `−8` |
| MT-100-06 | Đang học/hiệu chỉnh | Mock `?kich-ban=learning` | Chip `Đang học cơ thể bạn (4/14 ngày)` và `Đang hiệu chỉnh (2/3 ngày)`; khối sự kiện ẩn |
| MT-100-07 | Ngày không có dữ liệu | Mock `?kich-ban=no-data` | Biểu đồ trống, `Garmin chưa trả số stress cho ngày này.`, ô `—` kèm chữ ẩn, không `0`; câu `không phải đo cảm xúc` vẫn hiện |
| MT-100-08 | Xu hướng 7/30/90 | Bản api, đổi khoảng | URL `?khoang=`, mọi thẻ đổi; thẻ Căng thẳng có chữ `Ước tính từ nhịp tim` (3 lần trên màn) |
| MT-100-09 | Lỗi, phiên hết hạn | Dừng API khi ở chế độ api | `Không tải được dữ liệu` + `Thử lại`, khung đầu giữ nguyên; 401 về đăng nhập |
| MT-100-10 | Bố cục | Cả hai cỡ | `scrollWidth = clientWidth`; vùng chạm ≥ 44; 0 lỗi console; 0 request ra ngoài |
| MT-100-11 | Neo `#nang-luong` | Từ thẻ Hôm nay bấm vào; và mở thẳng `/chi-so/stress?ngay=2026-12-01#nang-luong` | Sau khi nội dung hiện, trang tự cuộn tới khối `Năng lượng`, đỉnh khối nằm dưới đầu trang, không bị che; bật `prefers-reduced-motion` thì cuộn ngay, không chuyển động mượt |
| MT-100-12 | Bộ chọn ngày với tiêu đề dài | Cả hai cỡ, `?ngay=2026-12-01` | Hàng tiêu đề cao 44 một dòng; nhãn gọn `T3, 01/12` (hôm nay `Hôm nay`, hôm qua `Hôm qua`); trình đọc màn hình đọc `Thứ Ba, 01/12` |
| MT-100-13 | Dòng đọc số mặc định | Mock `?ngay=2026-12-01` | `38` `Thấp`; dòng phụ `Trung bình ngày 01/12 · cao nhất 93 · khi ngủ 12` (hôm nay: `Trung bình hôm nay · …`); chân thẻ gồm câu giải thích và `Độ phủ dữ liệu đeo 94% · Cập nhật lúc 22:35` nằm trong cùng thẻ biểu đồ |
| MT-100-14 | Sáu thẻ xu hướng mock có số | Mock `?ngay=2026-12-01`, `?khoang=7/30/90` | Dòng đọc số: `38`, `12`, `32`, `94`, `29`, `92`; chữ `Ước tính từ nhịp tim` nằm trong hàng tiêu đề của hai thẻ Căng thẳng (không còn lớp phủ tuyệt đối); thẻ đầu có `+7 so với nền` |
