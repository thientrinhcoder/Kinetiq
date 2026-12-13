# Evidence #265: trang `/toi/xet-nghiem`, biểu mẫu nhập tay và trang sửa

Kịch bản: [`manual-tests/265-lab-results-pages.md`](../../manual-tests/265-lab-results-pages.md). Cùng môi trường với
[`../261/README.md`](../261/README.md). Người dùng A = `qa-ho-so-trong` (bắt đầu không có kết quả), người dùng B =
`qa-ho-so-day`. MT-265-31 là ca thêm (xoá khi mất mạng), phase 4 liệt kê là ca fe-labs chưa thử trên trình duyệt.

Tổng: 31 Đạt, 0 Trượt, 0 Hoãn.

| Mã | Kết quả | Evidence | Ghi chú |
|---|---|---|---|
| MT-265-01 | Đạt | MT-265-01-402.png, MT-265-01-430.png | |
| MT-265-02 | Đạt | MT-265-02-402.png, MT-265-02.json | |
| MT-265-03 | Đạt | MT-265-03-form-402-full.png, MT-265-03-402.png, MT-265-03.json | `POST` 201, `source: "manual"`, 4 dòng, `3.6` là số; địa chỉ về `/toi/xet-nghiem` |
| MT-265-04 | Đạt | MT-265-04-402-full.png, MT-265-04.json | |
| MT-265-05 | Đạt | MT-265-04-402-full.png, MT-265-04.json | Ba dòng có huy hiệu cờ + chữ, huyết áp không |
| MT-265-06 | Đạt | MT-265-04-402-full.png, MT-265-04.json | `section` có h2, không `role=alert`, không nút |
| MT-265-07 | Đạt | MT-265-07-402.png | "Có 2 kết quả…" |
| MT-265-08 | Đạt | MT-265-08-402-full.png | Vẫn "Có 2"; 18/06 có cờ, nằm dưới 05/12 |
| MT-265-09 | Đạt | MT-265-09-402-full.png | Ferritin 10/03 = 12 (ngoài), 20/11 = 80 (trong): không tính vào thẻ |
| MT-265-10 | Đạt | MT-265-10-sua-402.png, MT-265-07-402.png, MT-265-10.json | `PATCH {"value":3.1}`, dải "Đã lưu thay đổi cho LDL-C." |
| MT-265-11 | Đạt | MT-265-11.txt | |
| MT-265-12 | Đạt | MT-265-12-sua-402.png, MT-265-12-402-full.png | `PATCH {"measuredOn":"2026-12-06"}`, tách thành lần khám 06/12/2026 |
| MT-265-13 | Đạt | MT-265-13-402.png, MT-265-13.json | Esc đóng, focus về "Xoá kết quả này" |
| MT-265-14 | Đạt | MT-265-14-402.png | `DELETE` 204, thẻ 2 → 1; "xoá hết thì thẻ biến mất" ở MT-261-21 |
| MT-265-15 | Đạt | MT-265-15-402.png, MT-265-15.json | |
| MT-265-16 | Đạt | MT-265-16-402-full.png | |
| MT-265-17 | Đạt | MT-265-16-402-full.png | |
| MT-265-18 | Đạt | MT-265-18-402.png | Nhãn "Tên chỉ số (bắt buộc)" |
| MT-265-19 | Đạt | MT-265-19-402.png | Đơn vị về `%`, giá trị `130` giữ nguyên |
| MT-265-20 | Đạt | MT-265-20-ba-dong-402-full.png, MT-265-20.json | Sau khi bỏ, focus vào tiêu đề dòng kế ("Chỉ số 2") |
| MT-265-21 | Đạt | MT-265-21-402.png | |
| MT-265-22 | Đạt | MT-265-22-402.png, MT-265-22.json | Cả ba lối rời (‹, Huỷ, thanh đáy) hỏi lại; tải lại có hộp thoại `beforeunload` |
| MT-265-23 | Đạt | MT-265-23-402-full.png, MT-265-23.json | Route đổi `items[2].unit` thành `kg` trước khi tới API thật; API 400, câu hiện ở ô Đơn vị dòng 3 |
| MT-265-24 | Đạt | MT-265-24-402.png | `setOffline(true)`; bật mạng lưu lại được, không trùng dòng |
| MT-265-25 | Đạt | MT-265-25-402.png | |
| MT-265-26 | Đạt | MT-265-26-402.png, MT-265-26.txt | B mở id của A: "Không tìm thấy"; danh sách của B không có dòng nào của A |
| MT-265-27 | Đạt | MT-265-27a-402.png, MT-265-27b-402.png, MT-265-27.txt, ../261/MT-261-24b-402.png | Dừng API thật: lớp phiên của app hiện "Chưa kiểm tra được phiên đăng nhập"; bật API, Thử lại hiện dữ liệu. Lỗi riêng của danh sách kiểm bằng `REVOKE SELECT ON lab_results` (MT-261-24). Bước "Dừng API" của kịch bản cần sửa |
| MT-265-28 | Đạt | MT-265-28-402.png | Route trễ 2,5 s; khung xương, `aria-busy`, chữ ẩn "Đang tải kết quả xét nghiệm…" |
| MT-265-29 | Đạt | MT-265-29.json | Kiểm DOM; VoiceOver thật chưa chạy |
| MT-265-30 | Đạt | MT-265-30-danh-sach-402-full.png, MT-265-30-bieu-mau-402-full.png, MT-265-30-sua-402-full.png và bản 430, bản `-cuoi` | |
| MT-265-31 | Đạt | MT-265-31-402.png, MT-265-31.json | Ca thêm: xoá khi mất mạng hiện "Chưa xoá được kết quả", ở lại trang sửa, dòng còn nguyên |
