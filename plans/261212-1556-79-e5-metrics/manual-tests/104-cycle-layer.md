# Manual test #104: lớp giai đoạn chu kỳ

Chốt PO #103: chỉ hiển thị, không đổi cảnh báo, dải nền hay mục tiêu. Chuẩn bị như [MT-97](97-recovery-screen.md#chuẩn-bị).
Mã ca `MT-104-NN`.

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-104-01 | Có dữ liệu chu kỳ | Api (seed có `cycle_days`) `/chi-so/sinh-hoat` và `/chi-so/hoi-phuc` | Mọi thẻ xu hướng mà API trả `cycle` có dải giai đoạn (`Hoàng thể`, …) cao thêm 12 và câu đọc `Giai đoạn … từ dd/mm tới dd/mm.`; khối `Giai đoạn chu kỳ hôm nay` + tên giai đoạn tiếng Việt |
| MT-104-02 | Ngày cũ | `?ngay=2026-12-01` mock | Tiêu đề `Giai đoạn chu kỳ ngày 01/12`, `Nang noãn` |
| MT-104-03 | Không theo dõi chu kỳ | Mock `cirqa-only` hoặc tài khoản không có `cycle_days` | Không khối giai đoạn, không dải trên biểu đồ, không `Thiết bị không hỗ trợ` cho chu kỳ |
| MT-104-04 | Không đổi cảnh báo, nền | So `alerts`, `baseline` có và không có `cycle` | Hai phản hồi cùng `alerts`, `baseline`; màn không tắt cảnh báo theo giai đoạn |
| MT-104-05 | Giá trị lạ | `cycle.phase` text lạ | `Chưa có bản dịch`, không chữ thô tiếng Anh |

## Kết quả lượt chạy của luồng (12/12/2026)

MT-104-01 (api), 02, 03 (mock) đạt. MT-104-04, 05 chưa chạy.
