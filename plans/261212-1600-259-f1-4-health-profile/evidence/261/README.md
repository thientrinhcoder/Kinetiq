# Evidence #261: thiết kế hồ sơ sức khoẻ và kết quả xét nghiệm (giao diện thật)

Kịch bản: [`manual-tests/261-health-profile-design.md`](../../manual-tests/261-health-profile-design.md).
Chạy ngày 13/12/2026 trên HEAD `feat/f1.4-health-profile` sau đợt 3 (worktree `qa-ui`), database `kinetiq_f14_qa`,
API cổng 4951 (không có khoá Claude), web `next start` cổng 4952, worker chạy cùng lúc. Chrome headless qua
Playwright, `isMobile`, `locale vi-VN`, múi giờ Asia/Ho_Chi_Minh, giờ giả lập 13/12/2026 09:00, safe-area như kịch bản.
Ảnh chụp với `deviceScaleFactor 1` để repo gọn (kịch bản ghi 3). Tên ảnh `MT-261-NN-<rộng>.png`, `-full` là cả trang
(thanh đáy cố định nằm đè giữa ảnh cả trang, đó là cách chụp chứ không phải lỗi giao diện).

Tài khoản (seed ở [`seed.txt`](seed.txt)): `qa-ho-so-day` (hồ sơ đầy đủ, 11 kết quả theo §5.5), `qa-ho-so-trong`
(người dùng A, hồ sơ trống, 28 ngày dữ liệu Garmin giả lập), `qa-ho-so-moi` (hồ sơ mặc định, không có kết quả).
Thành viên đăng nhập bằng link mời; passkey giả chèn vào bảng `passkey` như `seedPasskey` của `isolation-fixtures`.
Các ca có chữ "route" dùng `page.route` của Playwright để trễ, chặn hoặc giả phản hồi; ghi rõ trong cột ghi chú.

Tổng: 51 Đạt, 2 Trượt, 1 Hoãn.

| Mã | Kết quả | Evidence | Ghi chú |
|---|---|---|---|
| MT-261-01 | Đạt | MT-261-01-402.png, MT-261-01-402-full.png, MT-261-01.json | |
| MT-261-02 | Đạt | MT-261-01-402.png, MT-261-02.json | |
| MT-261-03 | Đạt | MT-261-03-402.png, MT-261-03-430.png, MT-261-03-402.json, MT-261-03-430.json | |
| MT-261-04 | Đạt | MT-261-01-402.png, MT-261-04-430.png, MT-261-04-402.json, MT-261-04-430.json | 402: thanh đáy ở 775, đáy dòng Hút thuốc 776 (chạm mép 1 px, chữ thấy đủ). 430: thẻ hết ở 800 < 833 |
| MT-261-05 | Đạt | MT-261-05.json | |
| MT-261-06 | Đạt | MT-261-06a-402.png, MT-261-06b-402.png, MT-261-06c-402.png, MT-261-06.json | Route: trễ 2,5 s rồi chặn `GET /api/me/profile`. Dừng API thật thì lớp phiên chặn trước, xem MT-263-20 |
| MT-261-07 | Đạt | MT-261-07-402-full.png, MT-261-07-430-full.png, MT-261-07-cuoi-402.png, MT-261-07-cuoi-430.png, MT-261-07-402.json, MT-261-07-430.json | Nhãn mức ngủ dạng `7g00p`, xem MT-261-17 |
| MT-261-08 | Đạt | MT-261-08.json | |
| MT-261-09 | Đạt | MT-261-09a-402.png, MT-261-09b-402.png, MT-261-09.json | |
| MT-261-10 | **Trượt** | MT-261-10-402.png, MT-261-10-402-full.png, MT-261-10.json | Chỉ "Có 3 ô cần sửa"; thiếu lỗi năm bỏ thuốc 1980 < năm sinh 1988 trên máy chủ khi năm sinh đang nhập (1890) không hợp lệ |
| MT-261-11 | Đạt | MT-261-11-402.png, MT-261-11.json | |
| MT-261-12 | Đạt | MT-261-12-402.png, MT-261-12.json | Route trễ 2,5 s cho `PUT` |
| MT-261-13 | Đạt | MT-261-13-402.png, MT-261-13.json | |
| MT-261-14 | Đạt | MT-261-14-402.png, MT-261-14.json | |
| MT-261-15 | Đạt | MT-261-15.json | |
| MT-261-16 | Đạt | MT-261-16-402.png, MT-261-16.txt | 503 thật: `REVOKE INSERT ON pgboss.job` rồi `GRANT` lại |
| MT-261-17 | **Trượt** | MT-261-17a-402.png, MT-261-17b-402.png, MT-261-17.json | Hành vi đúng, nhưng giờ chẵn hiện `7g00p`, `8g00p`; đặc tả §2 ghi `7g`, `8g` |
| MT-261-18 | Đạt | MT-261-18-402-full.png, MT-261-18.json | Không có khoá nên hàng nút chỉ có Nhập tay; hàng hai nút xem MT-267-04 |
| MT-261-19 | Đạt | MT-261-18-402-full.png, MT-261-18.json | |
| MT-261-20 | Đạt | MT-261-20-402.png, MT-261-20.json | Achromatopsia qua CDP; vị trí huy hiệu đối chiếu bằng ảnh (phép đo trong .json đọc nhầm phần tử bao) |
| MT-261-21 | Đạt | MT-261-21a-402.png, MT-261-21b-402.png | Xoá 3 dòng ngoài khoảng bằng `DELETE` (204), thẻ biến mất |
| MT-261-22 | Đạt | MT-261-22-402.png, MT-261-22-430.png | Tài khoản `qa-ho-so-moi` |
| MT-261-23 | Đạt | ../267/MT-267-01-402.png, ../267/MT-267-02-402.png | API 4951 không khoá |
| MT-261-24 | Đạt | MT-261-24a-402.png, MT-261-24b-402.png, MT-261-24c-402.png, MT-261-24.txt | `REVOKE SELECT ON lab_results` → API 500 → màn lỗi; `GRANT` lại, Thử lại hiện 11 dòng |
| MT-261-25 | Đạt | MT-261-25-402.png, MT-261-25-430.png, MT-261-25-402.json, MT-261-25-430.json | |
| MT-261-26 | Đạt | MT-261-26-402-full.png | `PATCH {"value":5.9}` |
| MT-261-27 | Đạt | MT-261-27-402.png, MT-261-27.json | |
| MT-261-28 | Đạt | ../265/MT-265-25-402.png, ../265/MT-265-26-402.png, ../265/MT-265-26.txt | |
| MT-261-29 | Đạt | MT-261-29-402-full.png, MT-261-29-430-full.png | |
| MT-261-30 | Đạt | MT-261-30-huyet-ap-402.png, MT-261-30.json | |
| MT-261-31 | Đạt | ../265/MT-265-20-ba-dong-402-full.png, ../265/MT-265-20.json | |
| MT-261-32 | Đạt | ../265/MT-265-21-402.png | |
| MT-261-33 | Đạt | MT-261-33-402-full.png | Giao diện đếm "Có 5 ô" vì dòng 1 còn trống Giá trị; kịch bản đếm thiếu (ghi 4) |
| MT-261-34 | Đạt | ../265/MT-265-16-402-full.png | `max="2026-12-13"` |
| MT-261-35 | Đạt | MT-261-35-402.png | |
| MT-261-36 | Đạt | ../265/MT-265-22-402.png, ../265/MT-265-22.json | |
| MT-261-37 | Đạt | MT-261-37-402.png | Route giả `extract/status` bật; input tệp nằm trong khối hidden/inert trước khi đồng ý |
| MT-261-38 | Đạt | ../267/MT-267-07-402.png, ../267/MT-267-mock.json | Cùng MT-267-06/07 |
| MT-261-39 | Đạt | ../267/MT-267-mock.json | Cùng MT-267-08 |
| MT-261-40 | Đạt | MT-261-40-402.png | Route trễ 3 s; giảm chuyển động: vòng xoay `animation: none`. Dòng tên hiện cỡ sau khi thu nhỏ (KB) |
| MT-261-41 | Đạt | MT-261-41-402.png | Request extract `net::ERR_ABORTED`, không có `POST /api/me/lab-results` |
| MT-261-42 | Đạt | MT-261-42-402-full.png, MT-261-42-430-full.png | Route trả fixture Medlatec; không có POST trước khi Lưu |
| MT-261-43 | Đạt | MT-261-43-402.png, MT-261-43-mu-mau-402.png | |
| MT-261-44 | Đạt | MT-261-44-402.png | Route trả `measuredOn: null` |
| MT-261-45 | Đạt | MT-261-45-402.png, MT-261-45.json | Một `POST` thật `source: "photo"`, 2 dòng |
| MT-261-46 | Đạt | MT-261-46-402.png | Route trả 400 |
| MT-261-47 | Đạt | MT-261-47-402.png | Route trả 429 (không đặt bộ đếm bằng SQL vì chưa có khoá) |
| MT-261-48 | Đạt | MT-261-48-txt-402.png, MT-261-48-pdf12mb-402.png | Không có request extract nào |
| MT-261-49 | Đạt | MT-261-49-402.png | Route 503 rồi bỏ chặn; Thử lại gửi lại cùng tệp |
| MT-261-50 | Đạt | MT-261-50-402.png | `setOffline(true)`, extract đi mạng thật |
| MT-261-51 | Đạt | MT-261-51.txt | 77 cặp, 0 không đạt |
| MT-261-52 | Hoãn | | Cần VoiceOver Safari macOS thật; cấu trúc trợ năng đã kiểm ở MT-265-29, MT-263-21 |
| MT-261-53 | Đạt | MT-261-53-radio-402.png, MT-261-53-tam-truot-402.png, MT-261-53.json | |
| MT-261-54 | Đạt | MT-261-54-toi-200pct.png, MT-261-54-ho-so-200pct.png, MT-261-54-xet-nghiem-200pct.png, MT-261-54-them-200pct.png | Khung 201 px, `deviceScaleFactor 2` |
