# Spike: PWA trên iOS (bàn phím, cookie, passkey)

Issue: #206. Trang thử: `/thu-pwa` (mã ở `apps/web/src/app/thu-pwa/`). Liên quan: #205 (manifest,
service worker, trang ngoại tuyến, mở lại đúng tab).

Tài liệu này là checklist để chủ dự án chạy trên iPhone thật. Mọi cột kết quả đang để trống: chưa
có số đo nào trên máy thật. Kết quả tự động ở cuối tài liệu đo bằng Chrome headless trên máy Mac,
không thay được iPhone.

## Mục tiêu

Trả lời ba câu hỏi trước khi dựng màn đăng nhập và màn nhập liệu:

1. **Bàn phím:** khi bàn phím ảo mở trong PWA đã cài, ô nhập ở cuối trang và thanh điều hướng đáy
   có bị che hay lệch không; `visualViewport` báo số đo đáng tin không.
2. **Cookie và phiên:** đóng hẳn app rồi mở lại từ màn hình chính, cookie và `localStorage` còn
   không; cookie phiên (không hạn) sống tới khi nào.
3. **Passkey:** PWA standalone trên iOS có `PublicKeyCredential`, trình xác thực trên máy (Face ID)
   và tự gợi ý passkey (conditional mediation) không, để quyết định có dùng passkey của Better Auth
   ngay từ đầu.

Kèm theo: xác nhận AC của #205 (cài được, mở lại đúng tab, màn chờ, không nằm dưới Dynamic Island).

## Cách mở trang thử trên iPhone

### Dựng bản production trên máy Mac

```sh
pnpm install
pnpm --filter @kinetiq/contracts build
pnpm --filter @kinetiq/web build
pnpm --filter @kinetiq/web exec next start -p 4221
```

Service worker chỉ đăng ký ở bản production (hoặc `next dev` với `NEXT_PUBLIC_KINETIQ_SW_DEV=1`).
Xong thì dừng bằng `Ctrl+C` và kiểm `lsof -nP -iTCP:4221 -sTCP:LISTEN` không còn dòng nào.

### Giới hạn của `http://<ip-LAN>:4221`

Mở thẳng `http://192.168.x.y:4221` từ iPhone cùng Wi-Fi là nhanh nhất nhưng **không phải ngữ cảnh
an toàn** (`window.isSecureContext === false`), nên:

- service worker không đăng ký (trang thử báo "Chưa điều khiển trang"), không kiểm được ngoại tuyến;
- `PublicKeyCredential` không có, mục passkey sẽ báo "Không" dù iPhone hỗ trợ;
- cookie `Secure` không đặt được (trang thử tự bỏ `Secure` khi chạy qua http).

Vẫn dùng được để kiểm bàn phím, safe-area, biểu tượng, màn chờ và mở lại đúng tab. Kết quả cookie
qua http **không** đại diện cho bản thật (bản thật chạy HTTPS).

### Cách khả thi để có HTTPS

Chọn một, ưu tiên theo thứ tự:

1. **Đường hầm HTTPS tạm** (dễ nhất): ví dụ Cloudflare quick tunnel
   `cloudflared tunnel --url http://localhost:4221` cho một địa chỉ `https://<ngẫu-nhiên>.trycloudflare.com`
   có chứng chỉ hợp lệ, iPhone mở được không cần cài gì. Lưu ý: tên miền đổi mỗi lần chạy, nên mỗi
   lần là một "app" khác với iOS (phải thêm lại vào màn hình chính, dữ liệu cũ không mang sang).
   Giữ đường hầm chạy suốt một lượt kiểm cookie.
2. **Tailscale Serve** (nếu Mac và iPhone cùng tailnet): tên miền `*.ts.net` cố định, chứng chỉ
   hợp lệ, không lộ ra internet.
3. **`next dev --experimental-https`**: chứng chỉ tự ký; iPhone phải cài và tin gốc CA (mkcert)
   trong Cài đặt → Cài đặt chung → Giới thiệu → Cài đặt tin cậy chứng nhận. Rườm rà, và đây là bản
   dev nên service worker cần thêm `NEXT_PUBLIC_KINETIQ_SW_DEV=1`.

Passkey còn cần tên miền thật làm RP ID; trang thử chỉ hỏi khả năng nên mọi cách trên đều đủ.

### Cài lên màn hình chính

1. Mở `https://<địa-chỉ>/` bằng **Safari** (không dùng Chrome iOS: không có mục thêm đầy đủ).
2. Chờ khoảng 2 giây ở màn Hôm nay: tấm trượt "Cài Kinetiq lên màn hình chính" hiện ra. Làm theo
   ba bước. Muốn xem lại tấm trượt: mở `/thu-pwa` → **Cho hướng dẫn tự hiện lại**.
3. Mở Kinetiq từ biểu tượng. PWA không có thanh địa chỉ, nên để vào `/thu-pwa` hãy build với cờ
   `NEXT_PUBLIC_KINETIQ_PWA_SPIKE=1` (xem dưới): đầu trang có thêm liên kết **Thử PWA** ở góc phải.
   Bản build thường không có liên kết này.

```sh
NEXT_PUBLIC_KINETIQ_PWA_SPIKE=1 pnpm --filter @kinetiq/web build
pnpm --filter @kinetiq/web exec next start -p 4221
```

## Checklist

Thiết bị: iPhone 16 Pro (402×874 pt) và iPhone 15 Pro Max (430×932 pt). Ghi phiên bản iOS ở cột kết
quả. "Đạt" nghĩa là đúng cột "Mong đợi".

### A. Cài đặt và khung (AC #205)

| # | Bước | Mong đợi | Kết quả trên iPhone 16 Pro | Kết quả trên iPhone 15 Pro Max |
|---|---|---|---|---|
| A1 | Safari, mở `/`, chờ 2 giây | Tấm trượt hướng dẫn hiện, lời văn tiếng Việt, không lệch khỏi màn hình | | |
| A2 | Bấm **Đã hiểu**, tải lại trang | Tấm trượt không hiện lại | | |
| A3 | Chia sẻ → Thêm vào MH chính | Tên đề xuất "Kinetiq", biểu tượng vòng ba màu và chữ K, không viền trắng | | |
| A4 | Mở từ biểu tượng | Màn chờ nền `#0a0c0f` có biểu tượng giữa màn, rồi vào app không chớp trắng | | |
| A5 | Nhìn đầu trang | Chữ "Kinetiq" nằm dưới Dynamic Island, thanh trạng thái chữ trắng trên nền tối | | |
| A6 | Nhìn thanh đáy | Năm mục không bị thanh home che, mỗi mục bấm dễ | | |
| A7 | Kéo ngang trên mọi tab | Không cuộn ngang | | |
| A8 | Vào tab **Nhật ký**, vuốt app lên để đóng hẳn, mở lại từ biểu tượng | App mở ở **Nhật ký**, thanh địa chỉ không có (standalone) | | |
| A9 | Lặp A8 với tab **Tôi** và **Hôm nay** | Mở lại đúng tab vừa dùng | | |
| A10 | Mở app, bật Chế độ máy bay, chạm một tab chưa mở | Trang "Bạn đang ngoại tuyến" với nút **Thử lại**; tắt Chế độ máy bay, bấm Thử lại thì về đúng trang | | |
| A11 | Cài đặt → Trợ năng → Chuyển động → Giảm chuyển động, mở lại tấm trượt từ `/thu-pwa` | Tấm trượt chỉ mờ dần, không trượt lên | | |
| A12 | Bật VoiceOver, mở tấm trượt | Đọc "Cài Kinetiq lên màn hình chính", ba bước đọc "1 trên 3…", nút × đọc "Đóng hướng dẫn cài đặt" | | |

### B. Bàn phím (`/thu-pwa`, khối cuối trang)

| # | Bước | Mong đợi | Kết quả trên iPhone 16 Pro | Kết quả trên iPhone 15 Pro Max |
|---|---|---|---|---|
| B1 | Ghi số đo "visualViewport" và "innerHeight" khi chưa mở bàn phím | `offsetTop 0`, chiều cao bằng innerHeight | | |
| B2 | Chạm **Ô nhập chữ thử** | Ô nhập cuộn lên trên bàn phím, không bị che | | |
| B3 | Khi bàn phím mở, nhìn thanh điều hướng đáy | Ghi lại: bị bàn phím che, nổi lên trên bàn phím, hay lơ lửng giữa màn | | |
| B4 | Ghi "Phần bị che" khi bàn phím mở | Gần bằng chiều cao bàn phím (khoảng 300–340 px) | | |
| B5 | Chạm **Ô nhập số thử** | Bàn phím số thập phân có dấu phẩy | | |
| B6 | Đóng bàn phím (bấm Xong), ghi lại số đo | `offsetTop` về 0, thanh đáy về đúng chỗ, không lệch | | |
| B7 | Lặp B2–B6 trong tab Safari (chưa cài) để so sánh | Ghi khác biệt giữa Safari và PWA | | |

### C. Cookie và phiên (`/thu-pwa`, khối "Cookie và phiên")

| # | Bước | Mong đợi | Kết quả trên iPhone 16 Pro | Kết quả trên iPhone 15 Pro Max |
|---|---|---|---|---|
| C1 | Trong PWA, bấm **Đặt giá trị thử** | Ba dòng đều "Còn · tuổi vừa xong" | | |
| C2 | Chuyển sang app khác 1 phút rồi quay lại | Ba dòng "Còn", tuổi khoảng 1 phút | | |
| C3 | Vuốt PWA lên để đóng hẳn, chờ 5 phút, mở lại, vào `/thu-pwa` | Ghi từng dòng còn/mất và tuổi; đặc biệt cookie phiên | | |
| C4 | Khởi động lại iPhone, mở lại PWA | Ghi từng dòng còn/mất | | |
| C5 | Không mở PWA 2–3 ngày, rồi mở lại | Ghi từng dòng còn/mất (liên quan giới hạn 7 ngày, xem Rủi ro) | | |
| C6 | Mở `/thu-pwa` trong Safari (không phải PWA) | Ghi: PWA và Safari có thấy giá trị của nhau không | | |
| C7 | Bấm **Xoá giá trị thử** | Ba dòng "Mất" | | |

Cookie trong trang thử do JavaScript đặt nên không thể `HttpOnly`. Cookie phiên thật của Better Auth
(`HttpOnly`, `Secure`, do máy chủ đặt) cần kiểm lại theo đúng C1–C6 khi có màn đăng nhập.

### D. Passkey (`/thu-pwa`, khối "Passkey")

| # | Bước | Mong đợi | Kết quả trên iPhone 16 Pro | Kết quả trên iPhone 15 Pro Max |
|---|---|---|---|---|
| D1 | Trong PWA qua HTTPS, đọc dòng **PublicKeyCredential** | "Có" | | |
| D2 | Đọc dòng **Có trình xác thực trên máy** | "Có (true)" khi đã bật Face ID và mật mã | | |
| D3 | Đọc dòng **conditional mediation** | Ghi true/false | | |
| D4 | Đọc dòng **getClientCapabilities** | Ghi nguyên danh sách (có thể "Không có getClientCapabilities") | | |
| D5 | Lặp D1–D4 trong tab Safari | Ghi khác biệt giữa Safari và PWA | | |
| D6 | Lặp D1 qua `http://<ip>` | "Không" (xác nhận giới hạn http) | | |

Trang thử không gọi `navigator.credentials.create/get`. Việc tạo và dùng passkey thật kiểm ở story
Better Auth.

### E. Thông tin máy (`/thu-pwa`, khối "Chế độ hiển thị")

| # | Mục | Kết quả trên iPhone 16 Pro | Kết quả trên iPhone 15 Pro Max |
|---|---|---|---|
| E1 | Đang chạy như (PWA mở từ biểu tượng phải là "Ứng dụng độc lập") | | |
| E2 | Safe-area đo được (mong đợi trên khoảng 62 px, dưới khoảng 34 px khi dọc) | | |
| E3 | Cửa sổ và DPR | | |
| E4 | Service worker (qua HTTPS phải là "Đang điều khiển trang" sau lần mở thứ hai) | | |
| E5 | User agent (dán nguyên chuỗi) | | |

## Rủi ro đã biết của PWA trên iOS

Tra ngày 01/12/2026. Phần lớn nguồn là báo lỗi và thảo luận, không phải tài liệu chính thức của
Apple; mỗi mục cần đối chiếu với kết quả checklist.

1. **Lưu trữ tách khỏi Safari.** App trên màn hình chính có kho cookie và lưu trữ riêng, không dùng
   chung với Safari: đăng nhập trong Safari không mang sang PWA, người dùng phải đăng nhập lại sau
   khi cài. Nguồn: [WebKit bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849). Kiểm ở C6.
2. **Giới hạn 7 ngày cho lưu trữ do script ghi.** ITP xoá lưu trữ do script ghi sau 7 ngày không
   dùng trong Safari; app trên màn hình chính có bộ đếm riêng theo số ngày dùng app, và theo kỹ sư
   WebKit thì tên miền chính của app trên màn hình chính được miễn ITP, trừ cookie do JavaScript tạo.
   Nguồn: [WebKit: Updates to Storage Policy](https://webkit.org/?p=14403),
   [WebKit bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350). Hệ quả: phiên đăng nhập nên
   là cookie do máy chủ đặt (`HttpOnly`), không lưu token bằng JavaScript. Kiểm ở C5.
3. **Cookie phiên bị đặt lại ngẫu nhiên trong app trên màn hình chính** (iOS 17.x).
   Nguồn: [WebKit bug 272325](https://bugs.webkit.org/show_bug.cgi?id=272325). Hệ quả: cookie phiên
   của Better Auth nên có `Max-Age` thay vì cookie không hạn. Kiểm ở C3, C4.
4. **Lưu trữ khác origin không được giữ** trong app trên màn hình chính, nên luồng đăng nhập qua tên
   miền khác hoặc iframe dễ mất phiên. Nguồn: [WebKit bug 181850](https://bugs.webkit.org/show_bug.cgi?id=181850).
   Kinetiq gọi `/api/*` cùng origin qua rewrite của Next nên tránh được rủi ro này.
5. **Bàn phím và `visualViewport`.** iOS không co cửa sổ bố cục khi bàn phím mở, bàn phím phủ lên
   trang ([WebKit bug 254861](https://bugs.webkit.org/show_bug.cgi?id=254861)); `visualViewport.height`
   từng không đáng tin trong PWA standalone ([WebKit bug 218983](https://bugs.webkit.org/show_bug.cgi?id=218983));
   trên iOS 26 có báo cáo `visualViewport.offsetTop` không về 0 sau khi đóng bàn phím làm phần tử
   `position: fixed` (thanh đáy) lệch ([Apple Developer Forums 800125](https://developer.apple.com/forums/thread/800125));
   thẻ `interactive-widget` không có tác dụng trong PWA đã cài theo một báo cáo cộng đồng
   ([DEV Community](https://dev.to/cederhook/fixing-the-ios-standalone-pwa-keyboard-bug-that-shrinks-your-viewport-for-good-63d)).
   Kiểm ở B3, B6.
6. **Passkey trong app trên màn hình chính.** Conditional UI có trên Safari từ iOS 16 và phát hiện
   bằng `isConditionalMediationAvailable()` ([passkeys.dev: iOS](https://passkeys.dev/docs/reference/ios),
   [web.dev: passkey form autofill](https://web.dev/articles/passkey-form-autofill)); có báo cáo lỗi
   xác thực passkey khi mở trang đăng nhập từ biểu tượng màn hình chính trên iOS 18.6.2
   ([Apple Developer Forums 815784](https://developer.apple.com/forums/thread/815784)). Chưa tìm
   được tài liệu chính thức của Apple về passkey trong chế độ standalone, nên D1–D5 là bằng chứng
   quyết định.
7. **Service worker trên iOS** không chạy nền lâu; trình duyệt có thể dừng SW bất cứ lúc nào, nên SW
   của Kinetiq chỉ phục vụ trang ngoại tuyến và tài sản tĩnh, không giữ trạng thái.
   Nguồn: [Next.js: PWAs](https://nextjs.org/docs/app/guides/progressive-web-apps) (yêu cầu HTTPS,
   header cho `sw.js`).
8. **`start_url` và mở lại đúng tab.** iOS dùng `start_url` của manifest khi mở app; nếu bản iOS
   đang dùng lấy địa chỉ trang lúc bấm Thêm thay vì `start_url`, app vẫn khôi phục tab khi địa chỉ
   đó là `/?nguon=pwa`, còn nếu thêm từ trang khác thì app mở đúng trang đã thêm. Chưa tìm được nguồn
   chính thức; A8 là bằng chứng quyết định. Khi app chỉ bị treo nền (không đóng hẳn), iOS trả lại
   đúng trang đang xem mà không cần khôi phục.

## Kết quả tự động trên máy Mac (không thay iPhone)

Chạy ngày 01/12/2026 bằng Chrome headless qua giao thức DevTools trên bản `next build` ở
`http://localhost:4221`, giả lập 402×874 và 430×932 @3x:

- Service worker đăng ký, kích hoạt, điều khiển trang sau lần tải thứ hai; cache `kinetiq-static-v1`
  chứa `/offline` cùng CSS/JS của trang đó và biểu tượng, không có `/api/*` hay HTML trang khác.
- Dừng máy chủ rồi mở `/chi-so`: hiện "Bạn đang ngoại tuyến" có CSS, URL giữ `/chi-so`; `/api/health`
  trả lỗi mạng (SW không trả từ cache).
- Không cuộn ngang ở `/`, `/chi-so`, `/offline`, `/thu-pwa` cả hai khung; mọi nút, liên kết, ô nhập
  ≥ 44×44.
- Ghi nhớ tab: `/nhat-ky` được lưu, `/thu-pwa` không ghi đè; giả lập `navigator.standalone = true`
  thì `/?nguon=pwa` chuyển về `/nhat-ky`; giá trị lưu bị sửa thành URL ngoài thì không chuyển; tab
  trình duyệt thì không chuyển và bỏ `?nguon=pwa`.
- Tấm trượt: với user agent Safari iPhone hiện sau khoảng 2 giây, `aria-modal`, tiêu điểm ở tiêu đề,
  nền `inert`, Esc và **Đã hiểu** đóng và ghi khoá, không hiện lại; giảm chuyển động thì chỉ mờ dần;
  user agent Chrome iOS không hiện.

Chưa kiểm được ngoài iPhone thật: cài lên màn hình chính, màn chờ, Dynamic Island và safe-area thật,
bàn phím ảo, cookie sau khi đóng hẳn app, passkey trên iOS, VoiceOver.

## Kết luận

_Để trống, chủ dự án điền sau khi chạy checklist._

| Câu hỏi | Kết luận | Bằng chứng (mục checklist) |
|---|---|---|
| Bàn phím có cần xử lý riêng cho thanh đáy (ẩn thanh đáy khi bàn phím mở, hoặc dùng `visualViewport`)? | | |
| Phiên đăng nhập giữ được sau khi đóng hẳn app? Cookie cần `Max-Age` bao lâu? | | |
| Dùng passkey ngay ở bản đầu, hay mật khẩu trước rồi passkey sau? | | |
| AC #205: cài được trên iPhone, mở lại đúng tab | | |

Tiêu chí ra quyết định:

- **Bàn phím:** nếu B3 hoặc B6 cho thấy thanh đáy che ô nhập hay lệch sau khi đóng bàn phím trên
  bất kỳ máy nào, màn nhập liệu phải ẩn thanh đáy khi ô nhập có tiêu điểm (hoặc đặt ô nhập ngoài phần
  tử `position: fixed`) trước khi làm màn Nhật ký.
- **Phiên:** nếu cookie bền 30 ngày còn ở cả C3, C4 và C5 thì giữ cookie phiên máy chủ của Better
  Auth với `Max-Age`; nếu cookie phiên (không hạn) mất ở C3 thì không dùng cookie không hạn. Nếu cookie
  bền cũng mất ở C5, ghi rủi ro "đăng nhập lại sau vài ngày không mở app" vào tài liệu sản phẩm.
- **Passkey:** dùng passkey ở bản đầu chỉ khi D1 và D2 đạt trong PWA standalone trên cả hai máy;
  conditional mediation (D3) là điểm cộng, không bắt buộc. Nếu D1 hoặc D2 không đạt trong PWA nhưng đạt
  trong Safari, đăng nhập bằng mật khẩu (hoặc liên kết email) trước, passkey sau.
- **AC #205** đạt khi A3, A4, A5, A8, A9 đạt trên cả hai máy.
