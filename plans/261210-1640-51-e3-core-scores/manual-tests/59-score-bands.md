# Kịch bản kiểm thử tay: dải điểm và nhãn chữ

Quy tắc: [`docs/design/score-bands.md`](../../../docs/design/score-bands.md). Đặc tả: §4.4, §5.2, §6.3
của [đặc tả công thức](../../../docs/health-metrics-formula-spec.md).

## Chuẩn bị

1. Từ worktree đang kiểm: `pnpm install && pnpm build`.
2. Chạy web: `pnpm --filter @kinetiq/web exec next start -p <cổng web QA>` (không cần API, không cần
   đăng nhập: đường `/thu-*` mở công khai).
3. Trình duyệt Chromium (Playwright), `deviceScaleFactor` 2, `isMobile` true.
4. Evidence lưu ở `evidence/59/`: ảnh `MT-59-NN-<rộng>x<cao>.png`, lệnh và kết quả `MT-59-NN.txt`.

Trang thử: `/thu-diem-dai` (mục "Dải điểm"); cùng mục cũng nằm trong `/thu-diem` sau khi gộp nhánh.

## Ca kiểm

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-59-01 | Trang mở được | Mở `/thu-diem-dai` | HTTP 200, đúng một `h1` "Dải điểm", thẻ `meta robots` là `noindex, nofollow`; trang không có trong thanh điều hướng đáy |
| MT-59-02 | Biên Hồi phục | Xem thẻ "Hồi phục" | `0` và `33` màu đỏ, chip "Cần nghỉ ngơi" có tam giác chấm than; `34` và `66` màu vàng, chip "Hồi phục vừa" có gạch ngang; `67` và `100` màu xanh lá, chip "Hồi phục tốt" có dấu tích |
| MT-59-03 | Biên Giấc ngủ | Xem thẻ "Giấc ngủ" | `0`, `33`, `34`, `66`, `67`, `69` chip "Thiếu"; `70`, `84` chip "Đủ"; `85`, `100` chip "Tối ưu"; mọi số và chip màu tím |
| MT-59-04 | Biên Strain | Xem thẻ "Strain" | `0,0`, `5,9` "Ít vận động"; `6,0`, `9,9` "Nhẹ"; `10,0`, `13,9` "Vừa"; `14,0`, `17,9` "Cao"; `18,0`, `21,0` "Rất cao"; mọi số màu xanh dương, số vạch trên biểu tượng tăng theo mức |
| MT-59-05 | Làm tròn trước khi xếp dải | Xem các dòng có chữ "làm tròn" | "vào 66,5" hiện `67` xanh "Hồi phục tốt"; "vào 84,5" hiện `85` "Tối ưu"; "vào 9,96" hiện `10,0` "Vừa" |
| MT-59-06 | Định dạng số | Đọc mọi số trên trang | Hồi phục, Giấc ngủ là số nguyên; Strain luôn một chữ số thập phân với dấu phẩy (`11,0`, không `11` hay `11.0`); khoảng trong chú giải dùng gạch en (`67–100`, `14,0–17,9`) |
| MT-59-07 | Thiếu điểm | Dòng cuối mỗi thẻ | Hiện `—` màu xám và chip "Chưa có điểm", thanh tiến độ trống |
| MT-59-08 | Màu không là tín hiệu duy nhất | Bật giả lập mù màu (DevTools → Rendering → Emulate vision deficiencies → Achromatopsia) | Vẫn phân biệt được mọi dải qua chữ và biểu tượng trong chip |
| MT-59-09 | Tương phản | Chạy `node docs/design/contrast-check.mjs` | 68 cặp, 0 không đạt; mọi cặp dùng trên trang (bảng §5 của `score-bands.md`) có mặt trong báo cáo |
| MT-59-10 | Kiểm thử tự động | Chạy `pnpm --filter @kinetiq/web exec vitest run src/components/score` | Các test biên 0, 33, 34, 66, 67, 100 của `scoreBand` đều đạt |
| MT-59-11 | Chụp 402×874 | Viewport 402×874, chụp màn đầu và cả trang | `document.documentElement.scrollWidth === clientWidth` (402); chữ có dấu không bị cắt; ảnh `MT-59-11-402x874.png`, `MT-59-11-402x874-full.png` |
| MT-59-12 | Chụp 430×932 | Viewport 430×932, chụp màn đầu và cả trang | `scrollWidth === clientWidth` (430); ảnh `MT-59-12-430x932.png`, `MT-59-12-430x932-full.png` |
| MT-59-13 | Trình đọc màn hình | VoiceOver (Safari iOS hoặc macOS), đi qua thẻ Hồi phục | Đọc tên thẻ "Hồi phục", chú giải là danh sách, mỗi dòng đọc số rồi nhãn dải; biểu tượng không được đọc (đã `aria-hidden`); thanh tiến độ không được đọc |
