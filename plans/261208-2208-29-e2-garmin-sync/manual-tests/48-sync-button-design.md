# Manual test #48: Nút "Đồng bộ ngay" bốn trạng thái (DS)

AC: đủ bốn trạng thái (đang chạy; "Cập nhật lúc 14:02"; chờ "Thử lại sau 04:12" đếm lùi; lỗi kèm
lời và cách thử lại), cộng tiêu chí chấp nhận chung cho DS/FE trong
`plans/reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md`. Thiết kế:
`docs/design/sync-button.md`. Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-ds-sync`
(Chromium, giả lập 402×874 và 430×932): MT-48-05, 07 (phần bản thật), 08, 09 **đạt**; xem mắt
thường bốn trạng thái ở 402×874 không thấy lỗi. Các ca chụp ảnh và các ca còn lại chờ agent QA. Agent QA chạy lại bằng Playwright và lưu evidence vào `evidence/48/`:
`MT-48-NN-402x874.png`, `MT-48-NN-430x932.png` cho ảnh, `MT-48-NN.txt` cho kết quả đo bằng script.

## Chuẩn bị

- Ở gốc worktree QA: `pnpm install`, rồi `pnpm --filter @kinetiq/web dev -- -p 4653` (cổng của
  `qa-ui` theo plan; agent phát triển dùng 4632). Trang thử không cần đăng nhập hay API.
- Trang: `http://localhost:4653/thu-dong-bo`. Ba mục: `#trang-thai` (01 Bốn trạng thái),
  `#ban-that` (02 Bản thật), `#vi-tri` (03 Vị trí).
- Playwright, Chromium có sẵn: hai context `viewport: { width: 402, height: 874 }` và
  `{ width: 430, height: 932 }`, `deviceScaleFactor: 3`, `isMobile: true`, `hasTouch: true`,
  `locale: "vi-VN"`, `timezoneId: "Asia/Ho_Chi_Minh"`.
- Chụp từng mẫu: `page.locator("figure", { hasText: "<chú thích>" }).screenshot(...)`; tên tệp
  theo mã ca và kích thước. Sau mỗi ca chụp ảnh ở 402×874 thì lặp lại ở 430×932.
- Dữ liệu mẫu lấy từ fixture hợp đồng: `syncCooldownErrorFixture.error.retryAfterSec = 252`,
  `syncFailedFixture.errorMessage = "Garmin tạm thời từ chối yêu cầu, hệ thống sẽ thử lại sau."`.

## Các ca

### MT-48-01 Chụp trạng thái "Cập nhật lúc 14:02" (idle)

Bước: mở trang, chụp ba mẫu "Chưa đồng bộ lần nào", "Đã đồng bộ hôm nay", "Lần đồng bộ cuối ở ngày
khác".
Mong đợi: dòng trái lần lượt `Chưa đồng bộ lần nào`, `Cập nhật lúc 14:02`,
`Cập nhật lúc 22:45, 01/12/2026`; nút viền xám `⟳ Đồng bộ ngay` bên phải, cùng hàng, không chữ nào
bị cắt. Ảnh: `MT-48-01-402x874.png`, `MT-48-01-430x932.png` (có thể ghép ba mẫu trong một ảnh trang).

### MT-48-02 Chụp trạng thái đang chạy

Bước: chụp mẫu "Đang chạy".
Mong đợi: nút `Đang đồng bộ…` có vòng xoay thay biểu tượng, bề rộng nút bằng nút idle; dòng trái giữ
`Cập nhật lúc 14:02`. `button` có `aria-busy="true"` và `aria-disabled="true"`. Ghi thuộc tính vào
`MT-48-02.txt`.

### MT-48-03 Chụp thời gian chờ và kiểm đếm lùi

Bước: tải lại trang, ngay lập tức đọc chữ nút của mẫu "Bấm lại trong 5 phút, đếm lùi", chờ 3 giây
rồi đọc lại; chụp ảnh.
Mong đợi: lần đọc đầu `Thử lại sau 04:12` (hoặc `04:11` nếu chậm hơn 1 giây), sau 3 giây giảm đúng 3
(ví dụ `04:09`), định dạng luôn `mm:ss` hai chữ số. Biểu tượng đồng hồ, nền và chữ xám như vô hiệu,
dòng phụ `Đồng bộ thủ công cách nhau 5 phút.`; `aria-disabled="true"`, không có thuộc tính
`disabled`. Bề rộng nút không đổi giữa hai lần đọc (`offsetWidth` bằng nhau). Ghi hai lần đọc vào
`MT-48-03.txt`.

### MT-48-04 Chụp trạng thái lỗi

Bước: chụp ba mẫu "Lỗi, thử lại được ngay", "Lỗi, còn thời gian chờ", "Lỗi mạng, không có lời từ máy
chủ".
Mong đợi: khối viền đỏ có biểu tượng vòng tròn chấm than, tiêu đề `Chưa đồng bộ được`, câu dưới lần
lượt là lời của fixture (hai mẫu đầu) và
`Máy chủ Kinetiq chưa phản hồi. Dữ liệu đang hiện vẫn an toàn, hãy thử lại sau ít phút.` (mẫu ba).
Nút: `⟳ Thử lại` ở mẫu một và ba; `Thử lại sau 03:45` (đếm lùi) ở mẫu hai. Khối có `role="alert"`.
Lỗi nhận ra được khi xem ảnh đen trắng (có biểu tượng và chữ, không chỉ màu đỏ).

### MT-48-05 Bản thật: đồng bộ thành công rồi bấm lại trong 5 phút

Bước: ở mục `#ban-that`, bấm "Đồng bộ ngay" của mẫu "Thử bản thật: đồng bộ thành công"; chụp ngay;
chờ 3 giây, chụp; bấm lại nút, chụp.
Mong đợi: ngay sau bấm nút thành `Đang đồng bộ…`; sau khoảng 2,5 giây trở lại `Đồng bộ ngay`, dòng
trái `Cập nhật lúc <giờ:phút hiện tại>`; bấm lại thì nút `Thử lại sau 04:5x` đếm lùi, không gọi
lại lần chạy (không hiện `Đang đồng bộ…`). Ảnh `MT-48-05-<bước>-402x874.png` và 430×932.
Lần chạy thử của agent phát triển: `Đang đồng bộ…` → `Cập nhật lúc 22:21` → `Thử lại sau 04:56`.

### MT-48-06 Bản thật: lỗi rồi thử lại

Bước: bấm "Đồng bộ ngay" của mẫu "Thử bản thật: Garmin từ chối"; chờ 3 giây; bấm "Thử lại".
Mong đợi: `Đang đồng bộ…` → khối lỗi `Chưa đồng bộ được` + lời fixture, nút `Thử lại` → bấm thì khối
lỗi biến mất, nút `Đang đồng bộ…`, rồi khối lỗi hiện lại.

### MT-48-07 Lời cho trình đọc màn hình (aria-live)

Bước: trong mẫu "Thử bản thật: đồng bộ thành công", đọc `figure [role=status].sr-only` lúc mở
trang, sau khi bấm, sau khi xong, sau khi bấm lại; làm tương tự với mẫu lỗi. Theo dõi thêm 5 giây
trong thời gian chờ. (Tuỳ chọn: bật VoiceOver macOS và nghe.)
Mong đợi:

| Lúc | Nội dung vùng sống |
|---|---|
| Mở trang | rỗng (không đọc gì) |
| Sau bấm | `Đang đồng bộ dữ liệu Garmin…` |
| Xong | `Đồng bộ xong. Cập nhật lúc HH:MM.` |
| Bấm lại trong 5 phút | `Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút 5x giây.` và **không đổi** trong 5 giây sau dù nút vẫn đếm |
| Mẫu lỗi, sau lỗi | rỗng; khối lỗi `role="alert"` chứa `Chưa đồng bộ được` |

Ghi bảng thực tế vào `MT-48-07.txt`.

### MT-48-08 Focus giữ trên nút khi chuyển trạng thái

Bước: Tab tới nút của mẫu thành công, Enter; chờ xong; Enter lần nữa; đọc `document.activeElement`.
Mong đợi: focus vẫn ở nút (vòng focus xanh nhạt 2px nhìn thấy), nút `aria-disabled="true"`, chữ
`Thử lại sau 04:5x`; nhấn Enter tiếp không đổi gì. Lần chạy thử: `focused=true aria-disabled=true`.

### MT-48-09 Không cuộn ngang và vùng chạm ≥ 44×44

Bước: ở mỗi kích thước, chạy trên trang:

```js
const d = document.documentElement;
const small = [...document.querySelectorAll("main button, main a")]
  .filter((e) => e.offsetWidth < 44 || e.offsetHeight < 44)
  .map((e) => `${e.textContent}:${e.offsetWidth}x${e.offsetHeight}`);
({ sw: d.scrollWidth, cw: d.clientWidth, small, h1: document.querySelectorAll("h1").length });
```

Mong đợi: `sw === cw` (402 và 430), `small` rỗng, `h1` = 1. Lặp lại khi mẫu đang ở `Thử lại sau
04:12` và khi mẫu lỗi đang hiện. Lần chạy thử: `{sw:402,cw:402,small:[],h1:1}` và
`{sw:430,cw:430,small:[]}`. Ghi vào `MT-48-09.txt`.

### MT-48-10 Chụp vị trí trên màn Hôm nay

Bước: cuộn tới `#vi-tri`, chụp mẫu "Đầu màn Hôm nay" ở hai kích thước.
Mong đợi: `Hôm nay` ở trên, ngay dưới là hàng `Cập nhật lúc 14:02` bên trái và nút bên phải, rồi ba
thẻ điểm; không chồng lấn, nội dung không nằm dưới Dynamic Island (đầu trang dính có `--safe-top`).

### MT-48-11 Giảm chuyển động

Bước: context Playwright `reducedMotion: "reduce"`; chụp mẫu "Đang chạy" hai lần cách nhau 400ms và
so ảnh; đọc `getComputedStyle(svg).animationName` của vòng xoay.
Mong đợi: hai ảnh giống hệt (vòng xoay đứng yên), `animationName` là `none`; chữ `Đang đồng bộ…`
vẫn hiện. Khối lỗi vẫn hiện đủ. Ở chế độ thường, `animationName` khác `none`.

### MT-48-12 App quay về từ nền vẫn đếm đúng

Bước: ở mẫu thời gian chờ, ghi chữ nút; mở tab khác 20 giây rồi quay lại; ghi chữ nút ngay.
Mong đợi: số giảm khoảng 20 giây so với lần ghi đầu (đếm theo đồng hồ máy, tính lại ở
`visibilitychange`), không đứng yên tại chỗ cũ.
