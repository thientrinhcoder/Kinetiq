# Manual test #228: đường Căng thẳng 24 giờ

Đặc tả: `metrics-stress-energy.md` mục 3. Chuẩn bị như [100-stress-screen.md](./100-stress-screen.md). Ảnh `evidence/228/`.

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-228-01 | Nhãn `Ước tính từ nhịp tim` | Mock `ready` | Có cạnh tiêu đề `Căng thẳng`, không có ở khối Garmin |
| MT-228-02 | Bốn dải và thời gian theo dải | Mock `ready` | `Nghỉ 4g56p`, `Thấp 5g06p`, `Vừa 2g06p`, `Cao 56p`, `Vận động 2g16p`, `Không đo 1g00p` |
| MT-228-03 | Khoảng ngủ | Mock `ready` | 00:00–06:10 tô `Ngủ` (từ `gaps` loại `sleep`) |
| MT-228-04 | Chạm | Chạm khối 15:30 và 13:30 | `97 · Cao`; `—` + `13:30 · Không đo: không có nhịp tim` |
| MT-228-05 | Thiếu dữ liệu đeo | Mock `stress-low-wear` | Chip `Thiếu dữ liệu đeo`, `data-state="partial"` |
| MT-228-06 | Đường `Bây giờ` | Bản api, ngày hôm nay có dữ liệu | Đường `Bây giờ` có; không vẽ gì sau đó |
| MT-228-07 | Câu giải thích | Mọi trạng thái | Nguyên văn `Căng thẳng ở đây là mức nhịp tim cao hơn nhịp nghỉ của bạn khi không tập luyện. Đây không phải đo cảm xúc.` |
| MT-228-08 | Bố cục | Cả hai cỡ | Không cuộn ngang, 0 lỗi console |
