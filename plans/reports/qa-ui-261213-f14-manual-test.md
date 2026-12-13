# Báo cáo QA giao diện F1.4: hồ sơ sức khoẻ và kết quả xét nghiệm

Ngày chạy 13/12/2026, luồng `qa-ui`, nhánh `feat/f14-qa-ui` (bằng HEAD `feat/f1.4-health-profile` sau đợt 3, `6826e36`).

## Kết quả

Hai ca trượt, cả hai đều nhỏ; không ca nào chặn phát hành. Ca bắt buộc của phase 4 đều đạt: thẻ hồ sơ trống, đã nhập,
lỗi cạnh ô, 503; lưu năm sinh rồi chờ worker thì cờ "đang dùng tuổi mặc định" mất; cân nặng 68 kg cho dòng nước trên
màn Hôm nay; trang xét nghiệm thêm, sửa, xoá một lần khám 4 dòng; ngoại tuyến, lỗi tải danh sách, xoá khi mất mạng,
người dùng B mở id của A.

| Story | Kịch bản | Đạt | Trượt | Hoãn | Evidence |
|---|---|---|---|---|---|
| #261 thiết kế | `manual-tests/261-health-profile-design.md` | 51 | 2 | 1 | [`evidence/261/`](../261212-1600-259-f1-4-health-profile/evidence/261/README.md) |
| #263 thẻ hồ sơ | `manual-tests/263-health-profile-card.md` (+2 ca phase 4) | 24 | 0 | 0 | [`evidence/263/`](../261212-1600-259-f1-4-health-profile/evidence/263/README.md) |
| #265 trang xét nghiệm | `manual-tests/265-lab-results-pages.md` (+1 ca xoá khi mất mạng) | 31 | 0 | 0 | [`evidence/265/`](../261212-1600-259-f1-4-health-profile/evidence/265/README.md) |
| #267 chụp phiếu | `manual-tests/267-lab-photo-review.md` | 26 | 0 | 3 | [`evidence/267/`](../261212-1600-259-f1-4-health-profile/evidence/267/README.md) |
| **Tổng** | | **132** | **2** | **4** | |

## Ca trượt

### MT-261-10: thiếu lỗi "Năm bỏ thuốc không được trước năm sinh"

Trên `qa-ho-so-day` (năm sinh 1988 trên máy chủ, Đã bỏ 2019), mở `/toi/ho-so` và nhập năm sinh `1890`, cân nặng `25`,
chiều cao `abc`, năm bỏ thuốc `1980`, rồi bấm **Lưu hồ sơ**. Giao diện không gửi request và báo "Có 3 ô cần sửa" cho
năm sinh, cân nặng, chiều cao. Ô Năm bỏ thuốc không có lỗi, trong khi kịch bản và đặc tả §4.2 yêu cầu so với năm sinh
trên máy chủ khi năm sinh đang nhập không hợp lệ.

Nguyên nhân nghi ngờ: kiểm năm bỏ thuốc ở client chỉ chạy khi năm sinh đang nhập hợp lệ, không lấy năm sinh đã lưu làm
mốc thay thế. Hậu quả nhỏ: sửa xong năm sinh mà vẫn để 1980 thì client bắt được, hoặc API trả 400 và giao diện hiện
đúng câu (đã kiểm ở MT-263-15).

### MT-261-17: nhãn giờ chẵn của nhu cầu ngủ là `7g00p`, `8g00p`

Đổi năm sinh `1958` thì lựa chọn đầu thành `Mặc định theo tuổi (7g00p)`. Lưu `8g00p` thì thẻ hiện `8g00p`, chọn lại
mặc định thì thẻ hiện `7g00p`. Hành vi đúng: nhãn đổi ngay, gửi 480 rồi `sleepNeedBaseMin: null`. Chỉ có dạng chữ lệch:
đặc tả §2 (bảng nhu cầu ngủ) và MT-261-17 ghi `8g`, `7g`.

Hai tài liệu mâu thuẫn nhau: MT-263-04 và MT-263-05 lại ghi `7g00p`, `8g00p` và đạt theo cách viết đó. Cần chủ dự án
chốt một dạng, sau đó sửa hoặc code (hàm định dạng phút trong `health-profile-copy.ts`) hoặc đặc tả §2.

## Ca hoãn

- MT-261-52, VoiceOver: cần Safari macOS thật. Phần cấu trúc trợ năng đã kiểm qua DOM ở MT-265-29 và MT-263-21:
  `sr-only`, `aria-hidden`, legend, `aria-invalid`.
- MT-267-16, đọc lâu hơn 20 giây: hoãn vì chưa có khoá Claude.
- MT-267-18, HEIC trên Safari iOS: hoãn vì cần iPhone thật.
- MT-267-28, đọc phiếu thật: hoãn vì chưa có khoá Claude và chưa có phiếu thật.

## Cách chạy

- Database `kinetiq_f14_qa` trên `kinetiq-postgres:5433`, dựng bằng `db:setup`, `migrate`, `queue:migrate` và
  `seed:admin`. Có ba thành viên: `qa-ho-so-day` có hồ sơ đầy đủ và 11 kết quả theo §5.5; `qa-ho-so-trong` (A) có hồ sơ
  trống và 28 ngày `seed:days`; `qa-ho-so-moi` có hồ sơ mặc định. Thành viên vào bằng link mời. Passkey là bản giả chèn
  vào bảng `passkey`, như `seedPasskey` của `isolation-fixtures`, để qua cổng `PASSKEY_REQUIRED`. Lệnh seed nằm trong
  `evidence/261/seed.txt`.
- API cổng 4951 không có khoá Claude, worker và web `next start` cổng 4952. Web mock chạy `next dev` ở cổng 4955.
- Trình duyệt là Chrome headless qua Playwright (bản `chromium_headless_shell-1255` đã cài sẵn), giả lập di động,
  `vi-VN`, giờ 13/12/2026 09:00, có safe-area. Ảnh chụp với `deviceScaleFactor 1` để repo gọn; tổng evidence khoảng
  10 MB, không ảnh nào quá 150 KB.
- Lỗi máy chủ được tạo trên database QA rồi trả lại quyền ngay. Profile 503 dùng `REVOKE INSERT ON pgboss.job`; lỗi tải
  danh sách dùng `REVOKE SELECT ON lab_results`. Lệnh và đầu ra lưu trong `.txt` của từng ca.
- Đường đọc phiếu ở chế độ API dùng route của Playwright cho `GET extract/status` và `POST extract`, chạy với fixture
  Medlatec cùng các mã 400, 429 và 503. `POST /api/me/lab-results` vẫn đi tới API thật, nên MT-261-45 kiểm được
  `source: "photo"` trên mạng thật.

## Kịch bản cần chỉnh

- MT-263-20 và MT-265-27 ghi bước "Dừng API". Khi API dừng hẳn, lớp phiên của app chặn trước và hiện "Chưa kiểm tra
  được phiên đăng nhập" cho cả trang, nên không thấy lỗi riêng của thẻ hay của danh sách. Hai trạng thái đó đã kiểm bằng
  lỗi riêng một request (MT-261-06) và bằng `REVOKE SELECT` (MT-261-24). Tôi ghi hai ca này là Đạt; nên đổi bước trong
  kịch bản.
- MT-261-33 ghi "Có 4 ô cần sửa", nhưng giao diện đếm đúng là 5: dòng 1 "Chỉ số khác" còn trống ô Giá trị.
- MT-261-40 ghi cỡ `1,2 MB`. Dòng tên tệp hiện cỡ sau khi thu nhỏ (`593 KB`), đúng như MT-267-09.
- MT-267-04 ghi mỗi nút rộng 177 px; đo được 179 px, chữ không tràn.
- MT-267-25: với `?kich-ban=offline`, danh sách ẩn nút **Chụp phiếu khám** vì không hỏi được trạng thái. Muốn thấy màn
  lỗi thì phải mở thẳng đường dẫn chụp.

## Câu hỏi còn mở

- Nhãn nhu cầu ngủ giờ chẵn chốt là `8g` (theo đặc tả) hay `8g00p` (theo code và #263)?
- MT-261-10 có cần sửa trong F1.4 không, hay để API chặn như hiện nay?
