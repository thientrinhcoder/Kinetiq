# Báo cáo QA giao diện E6: nhật ký hằng ngày

Ngày chạy 14/12/2026, khoảng 18:30–18:55, luồng `qa-ui`, nhánh `feat/e6-daily-journal` (HEAD `1ed63c2`). Web
`http://localhost:4211` nối API thật `http://localhost:4111`, DB local `kinetiq`, tài khoản admin seed.

## Kết quả

Mười một ca nghiệp vụ trong phase 6 đều chạy được trên dữ liệu thật; có hai ca trượt, cả hai về giao diện, không ca nào
chặn chức năng. Luồng chính đạt: đổi liều Kẽm sang 25 mg thì form tối nay hiện 25 mg; đổi giờ nhắc thì form tối và thẻ
điền bù hiện đúng theo giờ máy chủ; "Dùng lại" điền sẵn đủ mục, liều và thang; "Bỏ qua" ghi `skipped` và không hỏi lại;
ghi 8 mục mất 1,2 giây khi chạy tự động; ngày ốm hiện trần 50 và Strain mục tiêu tối đa 8 kèm lý do.

Hai ca trượt:

- **MT-E6-UI-04b:** thanh nút dính của tấm form cách đáy tấm 16 px, nên nội dung cuộn lộ ra bên dưới thanh. Lỗi này
  hiện ra khi danh mục bật nhiều hơn khoảng 9 mục.
- **MT-E6-UI-11:** ô chọn giờ nhắc chỉ cao 42 px, dưới ngưỡng vùng chạm 44 px.

| Mã | Ca | Kết quả | Ảnh chính |
|---|---|---|---|
| MT-E6-UI-01 | `/toi/nhat-ky` ba nhóm; dòng "Danh mục nhật ký" ở Tôi; nút "Ghi nhật ký" ở Hôm nay trỏ `/nhat-ky` | Đạt | `MT-E6-UI-01-catalog.png` |
| MT-E6-UI-02 | Sửa liều Kẽm 15 → 25 mg (và lỗi khi nhập 0) | Đạt | `MT-E6-UI-02-dose-sheet.png` |
| MT-E6-UI-03 | Thêm mục "Vitamin C" 500 mg, rồi lưu trữ | Đạt | `MT-E6-UI-03-add-sheet.png` |
| MT-E6-UI-04 | Giờ nhắc 18:00 → form "Nhật ký tối nay · 14/12/2026" tự hiện | Đạt | `MT-E6-UI-04-evening-sheet.png` |
| MT-E6-UI-04b | Thanh nút dính sát đáy tấm (thiết kế mục 4.3) | **Trượt** | `MT-E6-UI-11-sheet-bar-gap.png` |
| MT-E6-UI-05 | Ghi 8 mục và lưu, đo thời gian | Đạt, 1,23 s | `MT-E6-UI-05-saved-notice.png` |
| MT-E6-UI-06 | Giờ nhắc 23:30, 13/12 trống → tấm và thẻ điền bù ba nút | Đạt | `MT-E6-UI-06-backfill-sheet.png` |
| MT-E6-UI-07 | Dùng lại → form điền sẵn, chưa lưu | Đạt | `MT-E6-UI-07-reuse-prefilled.png` |
| MT-E6-UI-08 | Bỏ qua → tải lại không hỏi | Đạt | `MT-E6-UI-08-after-skip-reload.png` |
| MT-E6-UI-09 | Lịch sử 14 ngày | Đạt | `MT-E6-UI-09-history.png` |
| MT-E6-UI-10 | Ngày 12/12 có Ốm: trần Hồi phục, lý do, Strain mục tiêu ≤ 8 | Đạt | `MT-E6-UI-10-explain-recovery.png` |
| MT-E6-UI-11 | Nền tối, vùng chạm ≥ 44, không cuộn ngang ở 402 và 430 | **Trượt** | `MT-E6-UI-06-reminder-2330.png` |
| **Tổng** | | **10 đạt, 2 trượt** | |

Ảnh và kết quả từng bước nằm trong
[`evidence/ui/`](../261214-1806-109-e6-daily-journal/evidence/ui/results.json) (34 ảnh, 5,7 MB).

## Ca trượt

### MT-E6-UI-04b: thanh nút của tấm form không sát đáy, nội dung lộ ra dưới thanh

Danh mục có 11 mục bật nên form dài hơn tấm (tấm cao 743 px, nội dung 881 px). Đáy thanh **Bỏ qua / Lưu nhật ký** luôn
cách đáy tấm 16 px, ở đầu lẫn cuối cuộn, ở cả 402×874 và 430×932. Trong dải 16 px đó thấy chữ của mục kế tiếp
(`MT-E6-UI-04-evening-sheet.png`, `MT-E6-UI-07-reuse-prefilled.png`). Thiết kế mục 4.3 yêu cầu thanh nằm sát mép. Trên
iPhone dải này sẽ rộng 16 px cộng safe-area, khoảng 50 px.

Nguyên nhân nghi ngờ: `apps/web/src/components/journal/journal-form.tsx:299` đặt `sticky bottom-0` trong khung cuộn của
`apps/web/src/components/ui/bottom-sheet.tsx:97`, mà khung này có `pb-[calc(var(--safe-bottom)+16px)]`. Chrome tính mốc
dính trừ phần padding của khung cuộn, còn `-mb-[…]` chỉ có tác dụng ở cuối nội dung. Thử trong trình duyệt: đặt
`bottom: calc(-1 * (var(--safe-bottom) + 16px))` cho thanh thì khoảng hở về 0 ở cả đầu và cuối cuộn. Cách này không phải
sửa `bottom-sheet.tsx`. FE kiểm bằng mock chỉ có 8 mục, tấm không cuộn, nên chưa gặp lỗi này.

### MT-E6-UI-11: ô chọn giờ nhắc cao 42 px

Đã đo hộp bao của mọi phần tử bấm được: ô tích và radio đo theo nhãn bọc ngoài. Form trong trang đạt 51/51, tấm form đạt
38/38, danh mục đạt 99/100. Phần tử chưa đạt là `<select>` giờ nhắc, đo được 94×42. Hộp viền bên ngoài cao 44, nhưng viền
1 px không nhận chạm. Không màn nào cuộn ngang ở 402 hay 430, và nền tối `rgb(10,12,15)` ở mọi màn.

Nguyên nhân nghi ngờ: `apps/web/src/app/toi/nhat-ky/journal-catalog-panel.tsx:288` dùng `span h-11 border` bọc `select`
`h-full` (`:294`), nên ô chọn chỉ còn 44 − 2 = 42. Hậu quả nhỏ, vì nhãn "Giờ nhắc nhật ký" cũng mở được ô chọn.

## Thời gian ghi 8 mục (MT-E6-UI-05)

- Bản chạy tự động bắt đầu khi tấm hiện, gồm các bước: tích Kẽm, Magie, Omega-3; bấm chip Cà phê, nhập 2, chọn **Dùng
  liều này** (mục tự tích); tích QA Collagen, Rượu bia, Giãn cơ; chọn Năng lượng 4; bấm **Lưu nhật ký**. Thông báo
  "Đã lưu nhật ký 14/12/2026" hiện sau **1,23 s**. Trong đó 0,84 s là chụp ảnh và chờ hoạt ảnh, phần thao tác thật chỉ
  0,39 s.
- Người dùng thật cần khoảng 13 lần chạm (9 lần tích hoặc chọn, 3 lần cho tấm liều, 1 lần Lưu) và một lần cuộn. Với
  1,2–1,5 s mỗi lần chạm, mất khoảng **15–20 s**. Nếu không sửa liều thì còn khoảng 10 lần chạm, 10–12 s. Cả hai đều
  dưới mốc 30 s.
- Kết quả trên server: `filled` với 8 entry. Liều trong ngày là Cà phê 2 tách, còn liều mặc định vẫn 1 tách như tấm liều
  ghi.

## Lệch so với thiết kế

- Thanh nút dính của tấm không sát đáy (MT-E6-UI-04b ở trên).
- Ở thẻ điền bù trong `/nhat-ky`, ngày 05/12 ghi "6 mục", còn lịch sử ghi "8 mục" cho cùng ngày. Tấm điền bù tóm tắt
  "… và 3 mục khác", lịch sử tóm tắt "… và 5 mục khác". Thẻ lấy số từ `GET …/suggestion`, mà API chỉ trả entry của mục
  đang bật và chưa lưu trữ (`apps/api/src/me/journal-days.service.ts:245`). 05/12 có hai entry của mục đang tắt (Ghi chú,
  Nước). Xem câu hỏi 1.
- `aria-current="page"` chưa có trên dòng lịch sử của ngày đang mở. FE đã ghi nhận lệch này trong báo cáo phase 5.
- Tiêu đề khuyến nghị khi xem một ngày cũ vẫn ghi "Bạn ghi ốm / mệt **hôm nay**: nên nghỉ" (xem 12/12 vào ngày 14/12).
  Lý do trần cũng ghi "nhật ký hôm nay ghi ốm hoặc mệt". Câu này do API sinh ra. Không sai với ngày D, nhưng đọc lạ khi
  xem lại ngày cũ.
- `facts.skipped` của khuyến nghị 12/12 có `journal_habits: "Chưa có nhật ký"`, dù ngày đó có nhật ký. Quy tắc này thuộc
  E8, nên chỉ ghi lại để E8 xử lý.
- Phần còn lại khớp ảnh thiết kế: danh mục, tấm liều Kẽm, tấm và thẻ điền bù, form tối, lịch sử. Thứ tự mục khác ảnh vì
  code theo `sortOrder` (đã ghi trong phase 5). Ô giờ nhắc là `<select>`, không phải `input time`; đây là quyết định của
  phase 5.
- Trên mọi ảnh có biểu tượng "N" của Next dev ở góc trái dưới. Biểu tượng này chỉ có ở `next dev`, không phải lỗi giao
  diện. Ở tấm form, nó che chữ **Bỏ qua**.

## Cách chạy và dữ liệu

- Trình duyệt là `chrome-headless-shell` 1255 chạy qua `playwright-core` của codex runtime, khổ 402×874 (và 430×932 cho
  MT-11), `deviceScaleFactor 2`, `isMobile`, `hasTouch`, nền tối, `vi-VN`, giờ Việt Nam. Script nằm trong
  `/private/tmp/claude-501/s/051654022362/scratchpad/qa-ui/`. Đăng nhập bằng `POST /api/auth/sign-in/email` qua cổng
  web, cookie lưu vào `storageState`.
- Không dùng `page.clock`, vì lời nhắc tính theo giờ máy chủ (khoảng 18:50). Đổi khung giờ bằng cách đặt giờ nhắc qua
  giao diện: đặt 23:30 thì đang ở khung điền bù, đặt 18:00 thì đang ở khung form tối.
- Thứ tự thực hiện: danh mục, Kẽm 25 mg, Vitamin C, bật mục, rồi giờ nhắc 23:30. Sau đó điền bù 13/12: chạy "Dùng lại"
  (nguồn 05/12 do agent API ghi), đóng tấm không lưu, rồi bấm "Bỏ qua". Tiếp theo đặt giờ nhắc 18:00 và ghi 14/12 trong
  form tối. Cuối cùng chụp lịch sử, rồi ngày 12/12.
- MT-10 dùng ngày 12/12 có Ốm do agent API ghi; worker đã tính lại trước khi tôi mở. Tôi không tick Ốm cho 13/12 hay
  14/12.
- Có ba lần chặn request **chỉ đọc** trong trình duyệt, không ghi gì vào DB:
  - mở lại tấm form để đo MT-11 và thanh nút, bằng cách giả `GET /prompt` = evening và `GET /days/2026-12-14` = empty;
  - kiểm thang 1–5 khi "Dùng lại", bằng cách giả `GET /suggestion` trả bản 05/12 đã ghi trước đó, vì lúc này nguồn đã
    đổi sang 12/12.
- Dữ liệu tôi đã ghi:
  - giờ nhắc hiện là 18:00, tự hiện đang bật;
  - 14/12 `filled` với 8 entry, 13/12 `skipped`;
  - Kẽm 25 mg và đang bật; tôi bật thêm Omega-3 và Năng lượng;
  - "Vitamin C" đã tạo rồi lưu trữ.

  Theo yêu cầu, tôi không dọn dữ liệu.
- Agent API chạy song song trên cùng tài khoản nên:
  - danh mục có thêm 3 mục "QA …" đang bật, và form có 11 mục chứ không phải 8;
  - Magie đổi từ 400 sang 350 rồi 300 mg trong lúc chạy;
  - hai tên mục 40 ký tự xuống dòng đúng như thiết kế.

## Vòng kiểm lại sau sửa

Chạy tối 14/12/2026 trên `feat/e6-daily-journal` `5e5bb70`, sau khi web (`next dev` 4211) và API (4111) khởi động lại.
**Cả bảy ca kiểm lại đều đạt; hai ca trượt của vòng đầu đã được sửa.** Vòng này không ghi dữ liệu mới.

| Mã | Kiểm | Kết quả | Ảnh |
|---|---|---|---|
| MT-E6-UI-04b | Thanh nút sát đáy tấm khi bật 11 mục. Khoảng đáy ở đầu, giữa, cuối cuộn: 402×874 là 0 / 0 / 0 (nội dung 938 px, tấm 742 px); 430×932 là 0 / 0 / 0,2 (lệch subpixel). Điểm ảnh sát đáy tấm thuộc thanh nút, không còn chữ lộ ra | Đạt | `MT-E6-UI-04b-retest-402-top.png` (+ middle, end, 430) |
| MT-E6-UI-11 | Ô chọn giờ nhắc 96×44. Quét lại vùng chạm: danh mục 100/100, form trang 32/32, tấm 21/21 (402) và 19/19 (430). Không cuộn ngang | Đạt | `MT-E6-UI-11-retest-reminder-select.png` |
| MT-E6-UI-06 (nhãn) | Ngày 11/12 đang trống. Tấm điền bù ghi "Dùng lại như ngày 05/12 (6 mục)", số mục khớp 6 entry của suggestion | Đạt | `MT-E6-UI-06-retest-backfill-label.png` |
| MT-E6-UI-07 (không Ốm) | Dùng lại cho 11/12 thì tích đủ 6 mục, gồm Năng lượng 4/5; đóng bằng **Để sau**, 11/12 vẫn trống. Với 13/12 (nguồn là 12/12, có Ốm / mệt và Giãn cơ), suggestion chỉ trả Giãn cơ; form chỉ tích Giãn cơ, Ốm / mệt để trống | Đạt | `MT-E6-UI-07-retest-reuse-11.png`, `MT-E6-UI-07-retest-reuse-no-sick.png` |
| Khoá `localStorage` | Đóng tấm bằng **Để sau** thì ghi đúng một khoá `kinetiq:journal-prompt:<userId>:evening:2026-12-14`, user id khớp phiên | Đạt | — |
| MT-E6-UI-10 (câu chữ) | Tiêu đề "Bạn ghi ốm / mệt trong nhật ký: nên nghỉ". Hồi phục: "Trần an toàn: Đã giới hạn Hồi phục ở 50% vì nhật ký ghi ốm hoặc mệt". Strain: "Không quá 8,0 vì nhật ký ghi ốm hoặc mệt" | Đạt | `MT-E6-UI-10-retest-today-12.png`, `…-explain-hoi-phuc.png`, `…-explain-strain.png` |
| MT-E6-UI-09 (`aria-current`) | Mở `?ngay=2026-12-12` thì chỉ dòng 12/12 có `aria-current="page"`; không có tham số thì dòng 14/12 có | Đạt | `MT-E6-UI-09-retest-aria-current.png` |

Cách chạy:

- 14/12 đã ghi và 13/12 đã bỏ qua, nên tấm form và tấm điền bù không tự hiện nữa. Tôi mở lại chúng bằng cách chặn
  request GET trong trình duyệt:
  - tấm form: `GET /prompt` trả evening 14/12, `GET /days/2026-12-14` trả empty;
  - tấm điền bù: `GET /prompt` trả backfill 11/12.
- Các request khác đều là thật, gồm suggestion, danh mục và ngày 11/12.

Kết quả chi tiết nằm ở khoá `retest` trong `evidence/ui/results.json`.

Hai câu hỏi đầu dưới đây đã được giải quyết trong bản sửa:

- Câu 1: thiết kế mới ghi số mục dùng lại được vào nút, dạng "(N mục)".
- Câu 2: bản điền sẵn bỏ mục Ốm / mệt.

Câu 3 cũng đã xong: câu chữ không còn ghi "hôm nay".

## Câu hỏi còn mở

1. Số mục của "ngày gần nhất đã ghi" trên thẻ điền bù nên đếm mọi entry của ngày (giống lịch sử, ra "8 mục") hay chỉ
   các entry dùng lại được (như hiện tại, ra "6 mục")? Nếu giữ cách hiện tại, nên đổi chữ thành "6 mục dùng lại được"
   để khỏi lệch với lịch sử.
2. "Dùng lại" chép cả mục **Ốm / mệt**. Hiện ngày gần nhất là 12/12 có Ốm, nên bấm "Dùng lại" cho 13/12 sẽ điền sẵn
   Ốm. Nếu lưu, ngày đó bị trần Hồi phục 50. Quyết định PO 7 nói chép nguyên ngày. Cần PO xác nhận có giữ như vậy
   không, hay bỏ `sick` khỏi bản điền sẵn.
3. Câu "hôm nay" trong tiêu đề khuyến nghị và lý do trần khi xem ngày cũ: có cần đổi theo ngày đang xem không? Phần
   này thuộc API khuyến nghị, nằm ngoài phạm vi E6 web.
