# Evidence #267: chụp phiếu khám, soát, lưu

Kịch bản: [`manual-tests/267-lab-photo-review.md`](../../manual-tests/267-lab-photo-review.md). Chạy 13/12/2026.

- **Chế độ API** (MT-267-01, 02, 03, 24): web `next start` 4952 trỏ API 4951 không có khoá Claude, tài khoản
  `qa-ho-so-moi`. MT-267-24 giả `GET extract/status` trả `enabled: true` bằng route, còn `POST extract` đi tới API thật
  (không khoá) nên nhận 503 `FEATURE_DISABLED` đúng như khi khoá bị gỡ sau khi mở.
- **Chế độ mock** (các ca còn lại): `next dev` cổng 4955 với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`, tài khoản mock
  `admin@kinetiq.local`, kịch bản `?kich-ban=`. Ảnh mock có nút tròn "N" của `next dev` ở góc trái dưới, không thuộc
  giao diện sản phẩm. Kho mock có sẵn fixture nên danh sách không trống ở MT-267-04.
- Tệp thử sinh tại chỗ, không có phiếu thật: JPEG 3024×4032 nhiễu (1,38 MB, có chữ "mẫu QA"), PDF 1 trang 794 B,
  PDF 12 MB, `ghi-chu.txt`, `IMG_0412.HEIC` giả (Chrome không giải mã). Không commit tệp thử.
- Số đo từng ca ở [`MT-267-mock.json`](MT-267-mock.json).

Tổng: 26 Đạt, 0 Trượt, 3 Hoãn.

| Mã | Kết quả | Evidence | Ghi chú |
|---|---|---|---|
| MT-267-01 | Đạt | MT-267-01-402.png, MT-267-01-430.png | API thật, không khoá |
| MT-267-02 | Đạt | MT-267-02-402.png, MT-267-02-430.png | Tab "Chụp phiếu khám · Kinetiq", focus "Chưa bật đọc phiếu khám" |
| MT-267-03 | Đạt | MT-267-03.txt | Qua rewrite `/api` của web: 503 `FEATURE_DISABLED`, thiếu consent 400, `enabled: false` |
| MT-267-04 | Đạt | MT-267-04-402.png, MT-267-04-430.png | Hai nút 179 px ở 402 (kịch bản ghi 177), chữ không tràn |
| MT-267-05 | Đạt | MT-267-05-402.png, MT-267-05-430.png | Câu đồng ý nguyên văn; Huỷ về danh sách |
| MT-267-06 | Đạt | MT-267-mock.json | `kinetiq.lab-consent = 1`; ngữ cảnh trình duyệt mới hỏi lại |
| MT-267-07 | Đạt | MT-267-07-402.png, MT-267-07-430.png | |
| MT-267-08 | Đạt | MT-267-07-402.png, MT-267-mock.json | Thuộc tính `accept`/`capture` đúng; hành vi máy ảnh trên iPhone chưa thử |
| MT-267-09 | Đạt | MT-267-09-402.png, MT-267-09-430.png | "Đang chuẩn bị ảnh…" rồi "Đang đọc phiếu…", `phieu-kham-05-12.jpg · 593 KB` |
| MT-267-10 | Đạt | MT-267-10-402.png, MT-267-10-430.png | Không qua bước chuẩn bị ảnh, `phieu-kham.pdf · 1 KB` |
| MT-267-11 | Đạt | MT-267-11-402-full.png, MT-267-11-430-full.png | |
| MT-267-12 | Đạt | MT-267-12-402.png, MT-267-12-430.png | Mock không có request mạng; `POST` thật `source: "photo"` kiểm ở ../261/MT-261-45 |
| MT-267-13 | Đạt | MT-267-13-402.png, MT-267-13-430.png | Danh sách không đổi sau "Bỏ kết quả" |
| MT-267-14 | Đạt | MT-267-mock.json | Tải lại ở bước soát có `beforeunload`; không POST trước khi Lưu kiểm ở ../261/MT-261-42 |
| MT-267-15 | Đạt | MT-267-15-402.png, MT-267-15-430.png | Trước khi gửi còn 6 lượt; dải "… hôm nay bạn còn 5 lượt." |
| MT-267-16 | Hoãn | | Hoãn: chưa có khoá |
| MT-267-17 | Đạt | MT-267-17-402.png, MT-267-17-430.png | Chọn tệp khác mở ngay ô chọn tệp |
| MT-267-18 | Hoãn | | Hoãn: cần iPhone thật |
| MT-267-19 | Đạt | MT-267-19-txt-402.png, MT-267-19-pdf12mb-402.png, bản 430 | Đã chạy cả PDF 12 MB trên trình duyệt |
| MT-267-20 | Đạt | MT-267-20-402.png, MT-267-20-430.png | Nhập tay mở "Thêm kết quả xét nghiệm" |
| MT-267-21 | Đạt | MT-267-21-402.png, MT-267-21-430.png | Thử lại gửi lại tệp đang giữ, không mở ô chọn tệp |
| MT-267-22 | Đạt | MT-267-22-402.png, MT-267-22-430.png | Chụp lại về bước B |
| MT-267-23 | Đạt | MT-267-23-402.png, MT-267-23-430.png | |
| MT-267-24 | Đạt | MT-267-24-402.png, MT-267-24-430.png | Trước đây ghi hoãn; nay chạy được nhờ API thật không khoá |
| MT-267-25 | Đạt | MT-267-25-402.png, MT-267-25-430.png | `?kich-ban=offline` mở thẳng `/toi/xet-nghiem/them?cach=chup` (ở danh sách nút chụp ẩn vì không hỏi được trạng thái). Mất mạng thật ở chế độ API: ../261/MT-261-50 |
| MT-267-26 | Đạt | MT-267-17-402.png, MT-267-20-402.png, MT-267-mock.json | 8 màn lỗi: `role=alert`, focus trong khối lỗi, nút xếp dọc rộng hết hàng, luôn có Nhập tay. Giảm chuyển động: ../261/MT-261-40 |
| MT-267-27 | Đạt | MT-267-mock.json | `localStorage` chỉ `kinetiq.lastTab`, `kinetiq.mockAuth`; IndexedDB, Cache Storage trống; `sessionStorage` chỉ `kinetiq.lab-consent` |
| MT-267-28 | Hoãn | | Hoãn: chưa có khoá và chưa có phiếu thật |
| MT-267-29 | Đạt | ảnh mọi bước ở 402 và 430, ../261/MT-261-42-402-full.png, ../261/MT-261-42-430-full.png | Màn soát không cuộn ngang ở cả hai cỡ |
