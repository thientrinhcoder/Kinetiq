# Evidence #263: thẻ Hồ sơ sức khoẻ trên `/toi` và trang sửa `/toi/ho-so`

Kịch bản: [`manual-tests/263-health-profile-card.md`](../../manual-tests/263-health-profile-card.md). Cùng môi trường với
[`../261/README.md`](../261/README.md) (database `kinetiq_f14_qa`, API 4951, web 4952, worker chạy, Chrome headless,
13/12/2026). Các ca lưu hồ sơ chạy trên `qa-ho-so-moi` (bắt đầu từ hồ sơ mặc định); MT-263-23, 24 là ca bắt buộc của
phase 4, chạy trên người dùng A (`qa-ho-so-trong`, 28 ngày dữ liệu Garmin giả lập bằng `seed:days`).

Tổng: 24 Đạt, 0 Trượt, 0 Hoãn.

| Mã | Kết quả | Evidence | Ghi chú |
|---|---|---|---|
| MT-263-01 | Đạt | ../261/MT-261-03-402.png, ../261/MT-261-03-430.png | Cùng lần chạy MT-261-03 |
| MT-263-02 | Đạt | ../261/MT-261-22-402.png | Tới `/toi/xet-nghiem` có h1 "Kết quả xét nghiệm" (luồng đã giao, không còn 404) |
| MT-263-03 | Đạt | MT-263-03-402.png, MT-263-03.json | |
| MT-263-04 | Đạt | MT-263-04.json | `(8g30p)`, `(7g00p)`, `(7g30p)` |
| MT-263-05 | Đạt | MT-263-05-402.png, MT-263-05.json | |
| MT-263-06 | Đạt | MT-263-05.json | Tải lại không còn dải, giá trị giữ nguyên |
| MT-263-07 | Đạt | MT-263-07-402.png, MT-263-07.json | `68.5`, `68,5` khi đang là 68,5: không PUT; `68.4` rồi `68,5`: gửi đúng số |
| MT-263-08 | Đạt | MT-263-07.json | Thân `{"weightKg":68.4}`, `{"weightKg":68.5}` |
| MT-263-09 | Đạt | MT-263-07.json | Không có PUT, không có dải |
| MT-263-10 | Đạt | MT-263-10-402.png | `PUT {"heightCm":173}`, dải "Đã lưu hồ sơ sức khoẻ." |
| MT-263-11 | Đạt | MT-263-11-402.png, MT-263-11.json | |
| MT-263-12 | Đạt | MT-263-12.json | `smokingStatus: "never"`, `smokingQuitYear: null`, 200 |
| MT-263-13 | Đạt | MT-263-13-402.png, MT-263-13.json | |
| MT-263-14 | Đạt | MT-263-14-402.png | |
| MT-263-15 | Đạt | MT-263-15-402.png, MT-263-15.json | Giao diện tự chặn năm sinh 2020 > năm bỏ 2019 nên không gửi; lấy phản hồi 400 thật bằng `PUT` trực tiếp rồi phát lại cho giao diện bằng route: câu `details[].message` hiện ở khối tóm tắt và ô Năm bỏ thuốc |
| MT-263-16 | Đạt | MT-263-16-402.png, MT-263-16.txt | `sleep_need_base_min = 455` → `7g35p (đang dùng)` giữa `7g30p` và `7g45p` |
| MT-263-17 | Đạt | ../261/MT-261-12-402.png, ../261/MT-261-12.json | Cùng MT-261-12; Huỷ vẫn bấm được |
| MT-263-18 | Đạt | ../261/MT-261-16-402.png, ../261/MT-261-16.txt | Cùng MT-261-16 (503 thật) |
| MT-263-19 | Đạt | MT-263-19-402.png | `setOffline(true)`: "Chưa gửi được hồ sơ", giá trị còn nguyên |
| MT-263-20 | Đạt | MT-263-20a-402.png, MT-263-20b-402.png, MT-263-20.txt, ../261/MT-261-06b-402.png | Dừng API thật thì lớp phiên của app hiện "Chưa kiểm tra được phiên đăng nhập" cho cả trang; bật API, Thử lại hiện đủ 6 dòng. Lỗi riêng của thẻ thấy khi chỉ `GET /api/me/profile` lỗi (MT-261-06). Bước "Dừng API" của kịch bản cần sửa |
| MT-263-21 | Đạt | MT-263-21-tab-402.png, MT-263-21.json | Kiểm DOM và bàn phím; VoiceOver thật chưa chạy |
| MT-263-22 | Đạt | MT-263-22-toi-402-full.png, MT-263-22-ho-so-402-full.png, MT-263-22-toi-430-full.png, MT-263-22-ho-so-430-full.png | |
| MT-263-23 | Đạt | MT-263-23-truoc-giac-ngu-402-full.png, MT-263-23-truoc-strain-402-full.png, MT-263-23-sau-giac-ngu-402-full.png, MT-263-23-sau-strain-402-full.png, MT-263-23.txt | Ca phase 4: lưu năm sinh 1988, job `recompute-scores` completed sau ~2 s, cờ "Chưa có hồ sơ, đang dùng tuổi và nhu cầu ngủ mặc định" mất ở chi tiết Giấc ngủ và Strain 13/12 |
| MT-263-24 | Đạt | MT-263-24-truoc-402-full.png, MT-263-24-sau-402-full.png, MT-263-24.txt | Ca phase 4: trước khi nhập cân nặng không có dòng nước; nhập 68 kg, màn Hôm nay có "Uống khoảng 2.040 ml nước" |
