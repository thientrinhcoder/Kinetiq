# Kết quả kiểm thử UI E3 (qa-ui)

Ngày chạy: 11/12/2026 (Asia/Saigon). Worktree `.worktrees/qa-ui`, nhánh `feat/e3-qa-ui`, cắt từ
`feat/e3-core-scores` tại `7a3aa57`. Không sửa code; lỗi giao lại phiên điều phối.

**Kết luận:** 41 ca trong bảng: 30 Đạt, 4 Không đạt, 5 Một phần, 1 Chưa chạy, 1 không thuộc UI. Ba lỗi
cần phiên điều phối quyết định: chuỗi "vào null" trên thẻ "Chưa có điểm" (ca 56-12, 59-07), trang 404 bằng
tiếng Anh (ca 69-09), và khung lỗi khi API tắt không hiện "Chưa tải được điểm" (ca 69API-09 bước 5).

## Bảng kết quả

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-56-01 | Trang mở được, một h1, không cuộn ngang | Đạt | h1 "Trạng thái điểm" ở 402 và 430; không lỗi Console |
| MT-56-02 | Ảnh toàn trang 402×874 | Đạt | Kiểm tự động; ảnh `MT-56-01-402x874.png` và từng mẫu `MT-56-02…20` |
| MT-56-03 | Ảnh toàn trang 430×932 | Đạt | Như trên, `MT-56-01-430x932.png` |
| MT-56-04 | Đang học: biến thể vòng | Đạt | Chữ "5/14", "0/14", "13/14", chip "Đang học cơ thể bạn (…)" đúng |
| MT-56-05 | Đang học: biến thể ô | Đạt | "61 ms" (khoảng trắng là khoảng cách CSS, đã xem ảnh), "5/14 ngày" |
| MT-56-06 | Tạm tính: vòng và ô | Đạt | "−1 nhịp/phút so với nền" dùng dấu U+2212; chip "Tạm tính" có |
| MT-56-07 | Độ tin cậy thấp luôn kèm lý do | Đạt | "Thiếu dữ liệu đeo", "· Chỉ tính buổi tập"; hai mẫu thiếu HRV không có chip "Độ tin cậy thấp" |
| MT-56-08 | Chưa có điểm, chưa có dữ liệu | Đạt | Vòng "—", ô "—", không chip |
| MT-56-09 | Nhãn trình đọc màn hình | Đạt | Năm nhãn vòng khớp nguyên văn kịch bản (5/5) |
| MT-56-10 | Vùng chạm, Tab, focus, nhấn giữ | Đạt | Không mục nào dưới 44×44; Tab: bốn mục lục rồi `mau-o-du`; viền focus 2px; nền đổi khi nhấn (`rgb(19,22,27)` → `rgb(35,40,49)`) |
| MT-56-11 | Giảm chuyển động | Đạt | `ringAnimation` là `none` khi giảm, `ring-fill` khi tắt |
| MT-56-12 | Định dạng Việt Nam, lời văn | Không đạt | Dòng "vào null" xuất hiện ở thẻ không có điểm (Lỗi 1) |
| MT-59-01 | Trang mở được, `noindex`, không trên thanh đáy | Đạt | h1 "Dải điểm", `robots` đúng |
| MT-59-02 | Biên Hồi phục | Đạt | Các nhãn "Cần nghỉ ngơi", "Hồi phục vừa", "Hồi phục tốt", số biên 0/33/34/66/67/100 có trong trang |
| MT-59-03 | Biên Giấc ngủ | Đạt | Nhãn "Thiếu", "Đủ", "Tối ưu" và các biên có |
| MT-59-04 | Biên Strain | Đạt | Nhãn "Ít vận động" đến "Rất cao", số "10,0", "21,0" có |
| MT-59-05 | Làm tròn trước khi xếp dải | Đạt | "vào 66,5 · làm tròn", "vào 84,5 · làm tròn", "vào 9,96 · làm tròn" có |
| MT-59-06 | Định dạng số | Đạt | Không có số thập phân kiểu dấu chấm; Strain một chữ số và dấu phẩy; gạch en "67–100", "14,0–17,9" |
| MT-59-07 | Thiếu điểm | Không đạt | Ba dòng "Chưa có điểm" còn hiện "vào null" thay vì không có dòng phụ (Lỗi 1). Chip, "—" và thanh trống đúng |
| MT-59-08 | Màu không là tín hiệu duy nhất | Một phần | Giả lập achromatopsia: chữ dải còn đủ (kiểm bằng chữ, chưa xem ảnh `MT-59-08-402x874-achromatopsia.png`) |
| MT-59-09 | Tương phản | Đạt (lệch) | `contrast-check.mjs`: 69 cặp, 69 đạt, 0 không đạt. Kịch bản ghi 68 cặp (Lệch 1) |
| MT-59-10 | Kiểm thử tự động `score` | Đạt | `vitest run src/components/score`: 26 test đạt, 99 `it.todo`; bảng biên 0/33/34/66/67/100 có trong `score-bands.test.ts` |
| MT-59-11 | Chụp 402×874 | Đạt | `scrollWidth` = `clientWidth` = 402; ảnh màn đầu và cả trang |
| MT-59-12 | Chụp 430×932 | Đạt | `scrollWidth` = `clientWidth` = 430; ảnh màn đầu và cả trang |
| MT-59-13 | Trình đọc màn hình | Chưa chạy | Cần VoiceOver thật, không có trong môi trường |
| MT-69-01 | Hồi phục ngày thường, "Vì sao" đủ | Đạt (lệch) | Dữ liệu thật 2026-11-07 (vòng 71%, không phải 76%). Cấu trúc, "Nhịp tim nghỉ", `algo_version 1.1.0` đúng |
| MT-69-02 | Hồi phục thấp (`?mau=thap`) | Đạt | 24 chữ kiểm tra đạt ở hai cỡ, gồm "−0,84" |
| MT-69-03 | Thiếu HRV đêm qua | Đạt | Chuỗi "Hôm nay không tính điểm…" và "Thiếu HRV đêm qua, không tính Hồi phục" đúng; không có "Độ tin cậy thấp" |
| MT-69-04 | Đang học | Đạt (lệch) | Mẫu đạt; dữ liệu thật ngày 2026-10-22 hiện "4/14 ngày" (kịch bản ghi 5/14, mẫu cố định) |
| MT-69-05 | Tạm tính và độ tin cậy thấp | Đạt | Mẫu `tin-cay-thap` đủ chữ, cả hai cỡ |
| MT-69-06 | Trần an toàn đã áp | Đạt | Mẫu `tran-an-toan` đủ chữ; dữ liệu thật 2026-11-10 cũng có cờ `cap_illness_signs` |
| MT-69-07 | Giấc ngủ: nhu cầu, chỉ số phụ, giờ đi ngủ | Một phần | Dữ liệu thật 2026-11-07: kiểm cấu trúc, nhãn, không lộ khoá; chưa đối chiếu từng số với kịch bản |
| MT-69-08 | Strain: buổi tập, mục tiêu, tải 7/28 | Một phần | Như MT-69-07 |
| MT-69-09 | Đường dẫn sai về trang không tìm thấy | Không đạt | HTTP 200 kèm dấu hiệu 404, nhưng nội dung là chữ tiếng Anh mặc định (Lỗi 2) |
| MT-69-10 | Không cuộn ngang, vùng chạm, safe-area | Đạt | 19 màn × 2 cỡ: `overflowRight` 0, không mục nào dưới 44×44, h1 nằm dưới đầu trang, không lỗi Console |
| MT-69-11 | Trình đọc màn hình | Một phần | AX: vòng là role `image`, tên "Hồi phục 71%, hồi phục tốt." (đúng). Liên kết "Quay lại" có tên "Quay lại Hôm nay" (phần "liên kết" do VoiceOver tự đọc). Chưa chạy VoiceOver |
| MT-69-12 | Giảm chuyển động | Đạt | `none` khi giảm; `ring-fill` khi tắt |
| MT-69-13 | Quay lại và tab đang chọn | Một phần | `aria-current` và liên kết "Hôm nay" có; chưa đo viền focus |
| MT-69API-09 | Màn điểm lấy từ API thật (`-qa`) | Không đạt | Bước 1, 2 (4/14), 4 đạt trên dữ liệu thật ở hai cỡ. Bước 3 (dòng 1.0.2) không chạy vì dữ liệu chỉ có 1.1.0. Bước 5 (API tắt) không đạt (Lỗi 3) |
| MT-70-05 | `GET /api/scores/:date` | Không thuộc UI | Ca API, không có phần UI; không chạy ở lượt này |
| MT-70-06 | Màn `/diem/…/hoi-phuc` (`-qa`) | Đạt (lệch) | Ba ngày thật: 2026-11-01 (thiếu HRV, cộng thêm "chưa có giấc ngủ chính"), 2026-11-09 (chip kép), 2026-10-22 ("4/14 ngày"). Ngày 08/11 và 09/11 của kịch bản không có trong dữ liệu này |

## Tổng

- Ca trong bảng: 41. Đạt: 30. Không đạt: 4. Một phần: 5. Chưa chạy: 1. Không thuộc UI: 1.
- Kiểm tự động: 604 check ở các trang thử và trang điểm (228 + 300 + 76). 592 đạt, 12 hỏng.
  Trong 12 hỏng: 6 là Lỗi 1 (56 và 59); 2 là hai check sai do truy vấn của tôi (vòng dùng role `image`,
  không phải `img`; tên nút quay lại không có phần "liên kết"); 2 là kỳ vọng "4/14" của dữ liệu thật; 2 là
  câu "Hôm nay không tính điểm…" thay bằng bản có thêm "chưa có giấc ngủ chính" ở ngày 2026-11-01.
- Khung lỗi khi API tắt: 11 check, 6 hỏng (Lỗi 3), các phần còn lại đạt.
- Ảnh PNG: `56` 42 ảnh; `59` 5 ảnh; `69` 38 ảnh (19 màn × 2 cỡ, xem bảng dưới); `69-api` 8 ảnh mới
  (hậu tố `-qa`) cộng 5 ảnh có sẵn; `70-nullable` 6 ảnh mới (hậu tố `-qa`) cộng 2 ảnh có sẵn.
- Ảnh 69: `MT-69-01` Hồi phục 07/11 · `02` Giấc ngủ 07/11 · `03` Strain 07/11 · `04` Hồi phục 22/10 ·
  `05` Giấc ngủ 22/10 · `06` Strain 22/10 · `07` Hồi phục 10/11 · `08` Strain 10/11 · `09` Hồi phục 09/11 ·
  `10` Hồi phục 01/11 · `11` Strain 14/11 · `12` `?mau=thap` · `13` `?mau=thieu-hrv` · `14` `?mau=dang-hoc`
  Hồi phục · `15` `?mau=dang-hoc` Strain · `16` `?mau=tin-cay-thap` Hồi phục · `17` `?mau=tin-cay-thap` Strain
  · `18` `?mau=tran-an-toan` Hồi phục · `19` `?mau=tran-an-toan` Strain. Mỗi số có `-402x874.png` và `-430x932.png`.
- Ảnh 56: `MT-56-01` toàn trang, `MT-56-02…20` là từng mẫu (theo thứ tự `mau-vong-du`… `mau-o-trong`, có `mau-o-du`
  ở ca 20), `MT-56-21` giảm chuyển động, `MT-56-22` viền focus trên `mau-o-du`.

## Môi trường

- Nhánh và worktree: `feat/e3-qa-ui` tại `7a3aa57`; `pnpm install` và `pnpm build` đều thành công.
- Database `kinetiq_e3_qaui` trên `kinetiq-postgres` (127.0.0.1:5433): tạo lại, `db:setup`, `migrate`,
  `queue:migrate`. Giữ nguyên database sau lượt chạy.
- Cổng: API 4752, web 4753, giả lập Garmin 4758. Không dùng cổng nào khác.
- Dữ liệu: một thành viên thử (hồ sơ năm sinh 1988, nữ). Đồng bộ lịch sử 28 ngày (18/10–14/11/2026)
  từ dữ liệu spike qua giả lập Garmin, 4 khúc 7 ngày, đủ 28/28 ngày. `scores:recompute` 28 ngày cho 71 dòng
  (`recovery` 21, `sleep` 22, `strain` 28).
- Trình duyệt: Chromium headless shell có sẵn (HeadlessChrome 159), 402×874 và 430×932, tỉ lệ điểm ảnh 2.
- Node 22.20.0, pnpm 11.22.0, macOS (Darwin 25.6.0).

## Lệch so với kịch bản

1. **Không có Playwright.** `require('playwright')` không giải được từ worktree, `apps/web` hay thư mục chung,
   và kho pnpm không có gói này. Theo chỉ dẫn không cài thêm, tôi điều khiển Chromium có sẵn qua giao thức
   CDP với `--remote-debugging-pipe` (không mở cổng TCP). Các check tương đương Playwright (kích thước,
   `evaluate`, ảnh chụp, tab, chuột, AX) đều làm bằng CDP.
2. **Dữ liệu thật thay cho mẫu cố định.** Dữ liệu spike chỉ tới 14/11/2026, nên các ngày 01/12, 08/11,
   09/11 và 22/10 của kịch bản được thay bằng 07/11 (ngày thường), 22/10 (đang học), 10/11 (chặn an toàn),
   01/11 và 09/11 (thiếu HRV) và 14/11 (thiếu dữ liệu đeo). Giá trị khác mẫu, nên các câu có số cố định
   được đối chiếu trên mẫu `?mau=` còn dữ liệu thật chỉ kiểm cấu trúc.
3. **Dòng algo_version 1.0.2 không có.** Không có dòng điểm 1.0.2 trong dữ liệu, nên bước 3 của 69API-09
   không chạy.
4. **Số cặp tương phản.** Script ghi 69 cặp, kịch bản ghi 68.
5. **Nhãn "liên kết" của nút quay lại.** Tên truy cập là "Quay lại Hôm nay". Phần "liên kết" là vai trò mà
   VoiceOver tự đọc. Tôi coi đây là đạt, không phải lỗi.
6. **MT-70-05 không có UI.** Ca này chỉ kiểm API, không chạy ở lượt UI.
7. **Ảnh toàn trang có thanh đáy đè.** Thanh điều hướng `fixed` đè lên nội dung ở ảnh toàn trang. Kịch bản
   đã nêu điều này, nên đây không tính là lỗi.
8. **Môi trường API.** Lần đầu gọi `PUT /api/sources/garmin` chạy trước khi tôi đặt
   `GARMIN_PERSONAL_API_BASE_URL` cho API, nên kiểm tra key có thể đã gọi tới địa chỉ Garmin mặc định
   (không phải giả lập). Key là key thử, không phải key thật. Sau đó tôi đặt biến trỏ về 4758 và kết nối
   lại, nhận trạng thái `active`. Tiến trình API dừng bất thường giữa chừng (log có `SIGTERM` mà tôi không
   gửi). Tôi khởi động lại trước lượt API tắt và để nó chạy lại ở 4752 khi kết thúc.

## Lỗi tìm thấy

### Lỗi 1: chuỗi "vào null" trong thẻ điểm chưa có dữ liệu (ca MT-56-12, MT-59-07)

- Mức: trung bình. Chữ kỹ thuật lộ ra màn tiếng Việt, và ca 59-07 yêu cầu dòng cuối chỉ có "—" và chip.
- Tái hiện: mở `http://localhost:4753/thu-diem-dai` ở 402×874 (không cần đăng nhập). Cuộn tới ba thẻ
  "Hồi phục", "Giấc ngủ", "Strain" và xem dòng cuối của mỗi thẻ, bên dưới "Chưa có điểm". Dòng phụ hiện
  "vào null" (ba lần). Cùng thành phần cũng nằm ở `http://localhost:4753/thu-diem`.
- Kỳ vọng: dòng phụ của mục không có điểm không hiện mốc làm tròn, hoặc hiện một chữ tiếng Việt hợp lệ.
- Ảnh: `evidence/59/MT-59-11-402x874-full.png` (thấy rõ ba dòng).

### Lỗi 2: trang 404 bằng tiếng Anh (ca MT-69-09)

- Mức: thấp đến trung bình, vi phạm yêu cầu tiếng Việt.
- Tái hiện: `curl -s http://localhost:4753/diem/2026-13-01/hoi-phuc` trả HTTP 200 kèm dấu hiệu
  `NEXT_HTTP_ERROR_FALLBACK;404`. Hiện chữ "This page could not be found." và tiêu đề 404 mặc định của Next.js.
- Kỳ vọng: trang 404 tiếng Việt, ví dụ "Không tìm thấy trang này."
- Kết quả đã ghi: `evidence/69/MT-69-09.txt`.

### Lỗi 3: màn điểm khi API tắt không hiện khung "Chưa tải được điểm" (ca MT-69API-09, bước 5)

- Mức: cần quyết định của phiên điều phối (lệch kịch bản, không chắc là lỗi).
- Tái hiện: API không chạy ở 4752, web vẫn chạy ở 4753. Mở `http://localhost:4753/diem/2026-11-07/hoi-phuc`
  với cookie phiên hợp lệ. Trang hiện lớp "Chưa kiểm tra được phiên đăng nhập" và dòng "Máy chủ Kinetiq chưa
  phản hồi. Dữ liệu của bạn vẫn an toàn, hãy thử lại sau ít phút." kèm nút "Thử lại". Không có h1 "Hồi phục"
  và không có khung "Chưa tải được điểm" hay thông báo "Không kết nối được máy chủ…" trong DOM.
- Kỳ vọng theo kịch bản: server render h1 "Hồi phục" và khung "Chưa tải được điểm".
- Không sập trang. Kết quả: `evidence/69-api/MT-69API-09-api-tat-qa-402x874.png`, `…430x932.png`,
  `MT-69API-09-api-tat-checks.json`.

## Kiểm tra bí mật

- Quét `evidence/` bằng giá trị của các khoá trong `.env` và file bí mật tạm (chỉ đếm, không in): không có
  giá trị nào của mật khẩu, khoá mã hoá, key Garmin hay token. Một khớp là `KINETIQ_PASSKEY_RP_ID` có giá
  trị `localhost`, là dương tính giả.
- Quét mẫu token JWT, mật khẩu sinh ra và tên cookie: không có. Hai tệp `69-api/MT-69API-01.txt` và
  `MT-69API-06.txt` có chữ "password" trong nhãn kịch bản có sẵn, không có giá trị. Không sửa các tệp đó.
- Không lưu email hay tên thành viên thử trong evidence.
- Tệp cookie jar và file bí mật tạm đã xoá khi kết thúc; không có tiến trình nào của QA còn chạy.

## Đối chiếu AC

- #56 (trạng thái học, tạm tính, độ tin cậy thấp): đạt ở mẫu, kể cả nhãn trình đọc màn hình và giảm chuyển động.
  Còn lỗi "vào null" ở thẻ không có điểm.
- #59 (dải điểm): đạt về biên, làm tròn, định dạng số, chữ không phụ thuộc màu. Còn lỗi Lỗi 1; VoiceOver chưa chạy.
- #69 (màn giải thích): đạt "Vì sao", thành phần, trần an toàn, dữ liệu thật và `?mau=`. Còn Lỗi 2 (404 tiếng Anh),
  khung API tắt chưa đúng kịch bản (Lỗi 3), và VoiceOver chưa chạy.

## Việc còn lại

1. Phiên điều phối sửa Lỗi 1 và Lỗi 2, rồi chạy lại 56-12, 59-07, 69-09.
2. Quyết định Lỗi 3: giữ lớp chặn phiên khi API tắt, hoặc để khung "Chưa tải được điểm" hiện bên dưới lớp chặn.
3. Chạy VoiceOver thật cho 59-13 và 69-11.
4. Chạy lại 69API-09 bước 3 khi có dòng điểm 1.0.2.
5. Chạy 70-05 ở lượt API.
