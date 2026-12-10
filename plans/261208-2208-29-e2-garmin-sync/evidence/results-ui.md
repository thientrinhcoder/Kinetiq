# Kết quả kiểm thử giao diện E2: kết nối Garmin và nút "Đồng bộ ngay"

Lượt chạy QA giao diện 08–09/12/2026 (giờ Việt Nam) cho các kịch bản
[`31`](../manual-tests/31-garmin-connect-design.md), [`35`](../manual-tests/35-garmin-connect-screen.md),
[`48`](../manual-tests/48-sync-button-design.md), [`50`](../manual-tests/50-sync-button.md).
Mọi ca chạy bằng Playwright Chromium ở hai cỡ 402×874 và 430×932. Ca đo được thì chấm bằng script
(chữ, thuộc tính ARIA, kích thước, request); ảnh dùng để người xem đối chiếu.

**Tổng:** 75 ca: **71 đạt, 3 không đạt, 1 bỏ qua** ở lượt QA trên `6eaaff0`. Sau khi sửa, MT-35-12 và MT-35-15 chạy lại đạt (xem `35/MT-35-12-15-retest.txt`): **73 đạt, 1 không đạt (MT-48-06, lệch kịch bản trên trang thử), 1 bỏ qua**.

| Story | Số ca | Đạt | Không đạt | Bỏ qua |
|---|---|---|---|---|
| #31 | 17 | 16 | 0 | 1 |
| #35 | 24 | 22 | 2 | 0 |
| #48 | 12 | 11 | 1 | 0 |
| #50 | 22 | 22 | 0 | 0 |

## Lỗi sản phẩm tìm thấy

1. **MT-35-12A: focus không về ô key sau lỗi máy chủ.** Gửi key `loi-may-chu-thu-nghiem-0001` → màn 3 → quay
   lại màn 2 có khối "Máy chủ Kinetiq chưa phản hồi" nhưng `document.activeElement` là phần tử bọc màn
   (`div[tabindex=-1]`), không phải ô `garmin-api-key`. `GarminKeyForm` có gọi `focus()` và `select()` cho ô key
   khi trạng thái khác `idle` (`apps/web/src/components/garmin/garmin-key-form.tsx:102-107`). Nhưng effect của
   màn cha chạy sau effect của con và đặt focus về phần tử bọc màn
   (`apps/web/src/app/toi/garmin/garmin-connect-flow.tsx:155-159`). Kết quả: người dùng bàn phím và VoiceOver
   không được đưa về ô key để dán lại. Lỗi xảy ra ở cả hai cỡ, tái hiện ổn định.
2. **MT-35-15: màn lỗi tải kết nối không có `h1`.** `/toi/garmin?kich-ban=rate-limited` (và `offline`) chỉ có
   `h2` "Chưa tải được kết nối Garmin". Tiêu chí "đúng một `h1`" không đạt ở hai cỡ. Các màn khác của luồng
   đều có đúng một `h1`.
3. **MT-48-06: trang thử `/thu-dong-bo`, mẫu "Thử bản thật: Garmin từ chối".** Sau lỗi, nút hiện "Thử lại" như
   bấm được ngay. Bấm thì khối lỗi biến mất và nút thành "Thử lại sau 04:57", không chạy lại, vì trang thử
   tính giãn cách 5 phút từ lần bấm trước (đúng với lời mô tả của chính trang). Kịch bản mong chạy lại rồi hiện
   lỗi lần nữa. Đây là chỗ lệch giữa kịch bản và trang thử. Màn thật ở chế độ API (MT-50-21) và mock
   (MT-50-07) hiện đếm lùi ngay sau lỗi nên không mắc lỗi này. Mức thấp, chỉ ở trang thử.

## #31 Luồng kết nối Garmin 4 màn (trang thử `/thu-garmin`)

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-31-01 | Chụp ảnh từng trạng thái ở 402×874 | Đạt | 15 ảnh mẫu `MT-31-01-<id>-402x874.png`; không chữ nào tràn; `mau-nap-lich-su` có "Đang nạp lịch sử 12/28 ngày", thanh 42% |
| MT-31-02 | Chụp ảnh từng trạng thái ở 430×932 | Đạt | 15 ảnh mẫu `MT-31-02-<id>-430x932.png`, cùng tiêu chí |
| MT-31-03 | Không cuộn ngang, một h1, vùng chạm ≥ 44×44 | Đạt | 402: sw=cw=402; 430: sw=cw=430; một h1; không vùng chạm < 44×44 (`MT-31-03.json`) |
| MT-31-04 | Màn 1 hướng dẫn tạo key | Đạt | Đủ bốn bước, "Garmin chỉ hiện key một lần", ghi chú một key cho mọi thiết bị; liên kết đúng href, `_blank`, `noopener noreferrer`, chữ ẩn "(mở trang mới)" |
| MT-31-05 | Màn 2 ô key kiểu mật khẩu, hiện/ẩn, không tự điền | Đạt | Mọi thuộc tính ô key khớp; con mắt: `text`/"Ẩn key"/`aria-pressed=true` rồi về `password`/"Hiện key" |
| MT-31-06 | Màn 2 lỗi phía giao diện | Đạt | Ba lỗi đúng lời, `aria-invalid` + `aria-describedby` trỏ tới lỗi, focus ở ô; gõ thêm thì lỗi biến mất |
| MT-31-07 | Bản thật, key sai (AC) | Đạt | Màn 3 không nút; màn 4 "Garmin không nhận key này", 3 bước khắc phục, "Mở Garmin Connect"; quay lại có khối đỏ, ô trống |
| MT-31-08 | Bản thật, đang nạp lịch sử rồi đã kết nối (AC) | Đạt | Ngày tăng 2 mỗi nhịp; `progressbar` max 28, "12 trên 28 ngày"; xong: "Đồng bộ lần cuối HH:MM, 08/12/2026", "Về Hôm nay", "Đổi key" |
| MT-31-09 | Bản thật, Garmin bận và kiểm tra lại | Đạt | "Chưa kết nối được tới Garmin" + "Nhập key khác"; "Kiểm tra lại" qua màn 3 rồi ra nạp lịch sử |
| MT-31-10 | Mỗi lỗi có cách khắc phục (AC) | Đạt | Bốn mẫu lỗi màn 4 có tiêu đề, ≥ 2 bước, nút chính đúng bảng, không có mã thô; offline/server-error đúng lời (`MT-31-10.txt`) |
| MT-31-11 | Key hết hạn (`needs_reauth`) | Đạt | "Key Garmin đã hết hạn", dòng lần cuối 22:00, 07/12/2026, "Nhập key mới"; màn 2 "Nhập key Garmin mới" |
| MT-31-12 | Safari iOS không hỏi lưu key (thiết bị thật hoặc Simulator) | Bỏ qua | Bỏ qua: cần Safari iOS thật hoặc Simulator |
| MT-31-13 | Nhãn trình đọc màn hình | Đạt | Form "Dán key Garmin", ô "Key Personal API" có mô tả, nút bật; màn 3 `aria-busy` + `status`, vòng xoay `aria-hidden`; `progressbar` "12 trên 28 ngày"; lỗi trong `alert`, h3 "Cách khắc phục" |
| MT-31-14 | Màu không là tín hiệu duy nhất, tương phản | Đạt | Ảnh achromatopsia vẫn phân biệt nhờ biểu tượng và tiêu đề; `contrast-check.mjs`: 68/68 cặp đạt |
| MT-31-15 | Giảm chuyển động | Đạt | reduce: vòng xoay `animation: none`, thanh `transition: none`; thường: `sync-spin` |
| MT-31-16 | Bàn phím | Đạt | Tab: ô key → Hiện key → Kiểm tra kết nối → Xem lại cách tạo key; vòng focus 2px `#8ec5ff` trên nút; Enter trong ô gửi biểu mẫu |
| MT-31-17 | Định dạng Việt Nam | Đạt | "22:00, 08/12/2026" và "22:00, 07/12/2026", giờ 24h, không SA/CH; "12/28 ngày" |

## #35 Màn kết nối Garmin `/toi/garmin` (mock MT-35-01…18, API thật MT-35-19…24)

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-35-01 | Lối vào từ `/toi`, chip trạng thái theo kết nối | Đạt | Chip + dòng phụ đúng cả 5 kịch bản, có biểu tượng, hàng cao 62–98px; bấm hàng giữ `?kich-ban=` |
| MT-35-02 | Màn 1: hướng dẫn tạo key | Đạt | Bước 1/4, 4 bước, "Mở Garmin Connect" `_blank`, "Tôi đã có key", "Để sau" về `/toi`; "‹ Tôi" cao 44px; mục "Tôi" được chọn; không giành focus |
| MT-35-03 | Màn 2: dán key, kiểm tra hình thức | Đạt | Focus về `div[tabindex=-1]` của màn 2; ô `password`/`garmin-api-key`/`off`; "Hiện key" 44×44; hai lỗi đúng lời, không sang màn 3 |
| MT-35-04 | Key sai hiện lỗi kèm hướng dẫn (AC) | Đạt | Màn 3 h1 "Đang kiểm tra kết nối", ô key khỏi DOM; màn 4 h1 trong `alert`, 3 bước, không có nút "Kiểm tra kết nối"; quay lại có khối đỏ, ô trống |
| MT-35-05 | Key đúng: đã kết nối, nạp lịch sử tự cập nhật | Đạt | h1 trong `status`; 0 → 4 → 8 → … → 24 → xong, không tải lại, focus ở "Về Hôm nay" suốt; "12 trên 28 ngày"; "Đồng bộ lần cuối HH:MM, 08/12/2026" |
| MT-35-06 | Đang nạp lịch sử khi mở màn, rời màn thì dừng | Đạt | Mở 12/28, thanh 42%; rời lúc 16/28 → hàng `/toi` "Đang nạp lịch sử 16/28 ngày" |
| MT-35-07 | Đã kết nối: nút "Kiểm tra kết nối" | Đạt | h2 "Quản lý kết nối", "Kiểm tra lần cuối 21:14, 08/12/2026"; bấm qua màn 3, giờ đổi sang giờ hiện tại, focus về đầu màn |
| MT-35-08 | Ngắt kết nối có xác nhận | Đạt | `aria-expanded`, nhóm "Xác nhận ngắt kết nối Garmin", focus ở "Giữ kết nối" rồi về nút ngắt; ngắt → "Đã ngắt kết nối Garmin", hàng `/toi` "Chưa kết nối"; nút không bị nav che. "Đang ngắt…" quá nhanh ở mock, không bắt được |
| MT-35-09 | Key hết hạn (`needs_reauth`): cảnh báo và đường nhập key mới | Đạt | h1 trong `alert`, lời tạm dừng, "lần cuối 22:00, 07/12/2026", chỉ còn "Ngắt kết nối Garmin" ở khối quản lý; "Nhập key mới" → màn 2 đúng tiêu đề; key đúng → nạp 0/28 |
| MT-35-10 | Garmin giới hạn lượt kiểm tra | Đạt | 2 bước, "Garmin cho kiểm tra lại từ" = giờ + 2 phút; hàng `/toi` chip "Chưa kiểm tra xong"; "Kiểm tra lại" → "Đã kết nối Garmin" |
| MT-35-11 | Garmin bận | Đạt | Đúng lời "Máy chủ Garmin đang bận…", "Kiểm tra lại"/"Nhập key khác", không có dòng giờ thử lại |
| MT-35-12 | Máy chủ Kinetiq lỗi và ngoại tuyến | Không đạt → Đạt khi chạy lại sau sửa | **Lỗi:** A về màn 2 có khối "Máy chủ Kinetiq chưa phản hồi", ô trống nhưng **focus ở `div[tabindex=-1]` chứ không ở ô key**. B ngoại tuyến: không sang màn 3, khối xám, key còn, focus + chọn sẵn; có mạng đi tiếp màn 3 → 4 |
| MT-35-13 | Key không bị lưu | Đạt | localStorage, sessionStorage, URL, DOM không chứa key thử; màn 3/4 không còn ô key (`MT-35-13.json`); ảnh: màn 4 lúc kiểm (chép từ ảnh MT-35-05 cùng thời điểm) |
| MT-35-14 | Lỗi khi tải trạng thái | Đạt | `alert` "Chưa tải được kết nối Garmin" + "…thử lại sau 2 phút.", "Thử lại" vẫn lỗi; hàng `/toi` "Chưa tải được trạng thái. Mở để thử lại.", `/toi` vẫn dùng được; `offline` cũng ra khối lỗi |
| MT-35-15 | Bố cục: không cuộn ngang, vùng chạm, Dynamic Island | Không đạt → Đạt khi chạy lại sau sửa | **Lỗi:** 40 lần đo đều không cuộn ngang, không vùng chạm nhỏ, nút cuối không bị nav che; nhưng màn lỗi tải (`rate-limited`) **không có h1** ở cả hai cỡ (`MT-35-15.json`); ảnh: màn lỗi tải không có h1 (cùng trạng thái MT-35-14) |
| MT-35-16 | Focus và bàn phím | Đạt | Mỗi lần đổi màn focus ở `div[tabindex=-1]`; Tab màn 2 đúng thứ tự; vòng focus 2px (`MT-35-16.json`) |
| MT-35-17 | Nhãn trợ năng (VoiceOver hoặc cây accessibility) | Đạt | `status`/`alert` đúng chỗ, `aria-busy`, `progressbar` 0–28 + `aria-valuetext`, "Mở Garmin Connect (mở trang mới)", `aria-pressed`, `aria-expanded`; tên hàng `/toi` "Kết nối Garmin Đang nạp lịch sử 12/28 ngày Đã kết nối" (`MT-35-17.txt`) |
| MT-35-18 | Giảm chuyển động | Đạt | reduce: vòng xoay đứng yên, đầu màn 4 chỉ mờ dần (không trượt), thanh tiến độ `transition: none` |
| MT-35-19 | Chưa kết nối → key sai → key đúng | Đạt | GET `not_connected`; PUT key sai 200 `ok:false` `INVALID_KEY` `connection.status: invalid`, màn lấy lời theo mã; PUT key đúng 200 `ok:true`; phản hồi không chứa key (`MT-35-19-api.json`) |
| MT-35-20 | Hỏi lại khi nạp lịch sử và dừng khi rời màn | Đạt | Trên màn 4: 10 GET cách nhau 3,0 giây; màn "Đang chuẩn bị nạp lịch sử 28 ngày" khớp `daysLoaded` 0; rời màn 15 giây chỉ còn 1 GET của hàng `/toi`. Chưa thấy `done` trong 30 giây |
| MT-35-21 | "Kiểm tra kết nối" khi đã kết nối, Garmin giới hạn | Đạt | A: POST check không thân, 200 `ok:true`, "Kiểm tra lần cuối" 23:47 → 23:49. B: 200 `ok:false` `RATE_LIMITED` `retryAfterSec` 120, màn "Garmin cho kiểm tra lại từ 23:51" khớp |
| MT-35-22 | Key hết hạn (`needs_reauth`) | Đạt | Hàng `/toi` "Key đã hết hạn"; GET `needs_reauth` `KEY_EXPIRED`; dòng lần cuối khớp `lastSyncedAt` (23:48, 08/12/2026); dán lại key → PUT 200 `ok:true` |
| MT-35-23 | Ngắt kết nối | Đạt | DELETE 204, màn 1 "Đã ngắt kết nối Garmin", GET sau `not_connected`; DELETE lỗi (chặn mạng) giữ màn và hiện "Chưa ngắt được kết nối" |
| MT-35-24 | Hết phiên | Đạt | Xoá cookie, bấm "Kiểm tra kết nối" → 401 (`check`, rồi `GET /api/me`) → `/dang-nhap?tiep=%2Ftoi%2Fgarmin&ly-do=het-phien`, không hiện lời lỗi máy chủ |

## #48 Nút "Đồng bộ ngay" (trang thử `/thu-dong-bo`)

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-48-01 | Chụp trạng thái "Cập nhật lúc 14:02" (idle) | Đạt | Ba dòng đúng (`Chưa đồng bộ lần nào`, `Cập nhật lúc 14:02`, `Cập nhật lúc 22:45, 01/12/2026`), nút cùng hàng bên phải, không cắt chữ |
| MT-48-02 | Chụp trạng thái đang chạy | Đạt | `Đang đồng bộ…` có vòng xoay, `aria-busy`/`aria-disabled` true, rộng 176px bằng nút idle, dòng trái giữ 14:02 |
| MT-48-03 | Chụp thời gian chờ và kiểm đếm lùi | Đạt | `Thử lại sau 04:12` → 3 giây → `04:09`; rộng không đổi; `aria-disabled` không `disabled`; có dòng phụ |
| MT-48-04 | Chụp trạng thái lỗi | Đạt | Ba khối `alert` có biểu tượng và đúng lời; nút `Thử lại` / `Thử lại sau 03:4x` / `Thử lại`; ảnh đen trắng vẫn nhận ra lỗi |
| MT-48-05 | Bản thật: đồng bộ thành công rồi bấm lại trong 5 phút | Đạt | `Đang đồng bộ…` → `Đồng bộ ngay` + `Cập nhật lúc <giờ hiện tại>` → bấm lại `Thử lại sau 04:57` |
| MT-48-06 | Bản thật: lỗi rồi thử lại | Không đạt | **Lệch:** lỗi đầu đúng (khối lỗi + `Thử lại`); bấm `Thử lại` thì khối lỗi biến mất và nút thành `Thử lại sau 04:57`, không chạy lại, không hiện lỗi lần nữa (trang thử tính giãn cách 5 phút từ lần bấm trước) |
| MT-48-07 | Lời cho trình đọc màn hình (aria-live) | Đạt | Mở rỗng → "Đang đồng bộ dữ liệu Garmin…" → "Đồng bộ xong. Cập nhật lúc HH:MM." → "Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút 57 giây." không đổi 5 giây; mẫu lỗi: live rỗng, có `alert` (`MT-48-07.txt`) |
| MT-48-08 | Focus giữ trên nút khi chuyển trạng thái | Đạt | Bàn phím: focus giữ trên nút, `aria-disabled`, `Thử lại sau 04:57`, vòng focus 2px; Enter thêm không đổi gì |
| MT-48-09 | Không cuộn ngang và vùng chạm ≥ 44×44 | Đạt | sw=cw (402, 430), không vùng chạm nhỏ, một h1, cả lúc đang đếm và đang lỗi |
| MT-48-10 | Chụp vị trí trên màn Hôm nay | Đạt | `Hôm nay` → hàng `Cập nhật lúc 14:02` + nút bên phải → thẻ điểm; không chồng lấn |
| MT-48-11 | Giảm chuyển động | Đạt | reduce: hai ảnh cách 400ms giống hệt, `animationName: none`; thường `sync-spin`; khối lỗi vẫn hiện |
| MT-48-12 | App quay về từ nền vẫn đếm đúng | Đạt | `04:08` → ẩn 20 giây → `03:48` (giảm đúng 20); ẩn tab giả lập |

## #50 Nút "Đồng bộ ngay" trên `/` (mock MT-50-01…14, API thật MT-50-15…22)

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-50-01 | Vị trí và trạng thái lúc mở màn | Đạt | Hàng nút ngay dưới h1, trên thẻ điểm; "Cập nhật lúc 14:02, 01/12/2026" + nút có biểu tượng, cao 44px; `updatedLines` 1; một h1; không cuộn ngang |
| MT-50-02 | Bấm → "Đang đồng bộ…" → "Cập nhật lúc" mới (< 60 giây) | Đạt | Đổi sang "Đang đồng bộ…" ngay (≤ 23 ms), `aria-busy`/`aria-disabled`; xong ở ~4.020 ms → "Cập nhật lúc HH:MM" giờ hiện tại; một `GET ?_rsc` (`MT-50-02.json`) |
| MT-50-03 | Bấm lại trong 5 phút → "Thử lại sau mm:ss" đếm lùi | Đạt | t=5,3 giây → `Thử lại sau 04:55`; 5 giây sau `04:50`; rộng không đổi, focus giữ, có dòng phụ; bấm khi đang đếm không làm gì |
| MT-50-04 | Đúng "Thử lại sau 04:12" (AC) | Đạt | `Thử lại sau 04:12`; live "Bạn vừa đồng bộ. Có thể đồng bộ lại sau 4 phút 12 giây." |
| MT-50-05 | Hết thời gian chờ | Đạt | Không thấy `00:00`; về 0: "Đồng bộ ngay", dòng phụ biến mất, live "Đã có thể đồng bộ lại."; bấm chạy lại |
| MT-50-06 | Lần chạy theo lịch đang dở lúc mở màn | Đạt | Mở là "Đang đồng bộ…", ~4 giây sau "Đồng bộ ngay" + giờ hiện tại |
| MT-50-07 | Lần chạy thất bại | Đạt | Khối đỏ có biểu tượng, đúng lời Garmin, nằm giữa hàng nút và thẻ điểm; dòng trái giữ 14:02; nút `Thử lại sau 04:56`; live rỗng |
| MT-50-08 | Hết giờ chờ 90 giây | Đạt | Báo hết giờ ở giây 90,4, đúng lời; nút `Thử lại sau 03:30` |
| MT-50-09 | Tab ẩn thì ngừng hỏi, hiện lại thì hỏi tiếp | Đạt | Giây 98 khi ẩn: vẫn "Đang đồng bộ…", không lỗi; hiện lại 2,3 giây sau thì báo hết giờ (`MT-50-09.json`); ẩn tab giả lập |
| MT-50-10 | Không tải được dữ liệu Hôm nay, nút vẫn dùng được | Đạt | offline: "Chưa đồng bộ lần nào" + "Chưa tải được dữ liệu"; bấm → "Bạn đang ngoại tuyến…" + `Thử lại`; rate-limited: `Thử lại sau 02:00` |
| MT-50-11 | Phiên hết hạn | Đạt | Bấm → "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." + `Thử lại`, không kẹt; mock ở lại `/` |
| MT-50-12 | Trình đọc màn hình và bàn phím | Đạt | Live đọc lần lượt bốn câu đúng, không đọc từng nhịp đếm; focus ở nút suốt ba bước; biểu tượng `aria-hidden` |
| MT-50-13 | Giảm chuyển động | Đạt | reduce: vòng xoay `none`; khối lỗi vẫn `fade-in 0.16s` |
| MT-50-14 | Bố cục hai cỡ, mọi trạng thái | Đạt | 26 lần đo ở hai cỡ: không cuộn ngang, nút ≥ 44px, không bị đầu trang hay nav che (`MT-50-14.json`); ảnh đại diện: màn idle (chép từ MT-50-01), ảnh từng trạng thái ở MT-50-01…10 |
| MT-50-15 | Mở màn đọc `GET /api/sync/status` | Đạt | Một `GET /api/sync/status` 200, thân đủ khoá `SyncStatus`; dòng "Cập nhật lúc 23:48" khớp `lastSucceededAt` theo giờ Việt Nam; `latestRun` null nên không hỏi lại (`MT-50-15-api.json`) |
| MT-50-16 | Đo thời gian từ bấm tới "Cập nhật lúc" mới (AC < 60 giây) | Đạt | POST `{"source":"garmin"}` → 202 `queued`; hỏi `GET /api/sync/<runId>` cách đúng 2,0 giây tới `succeeded`; có `GET ?_rsc`; dòng mới = `finishedAt`. Bấm → dòng mới: **24.216 / 22.198 / 22.220 / 22.229 ms** (4 lần, cách nhau > 5 phút; lượt đầu bị bỏ dở có thêm 24.232 ms), đều < 60.000 ms |
| MT-50-17 | Bấm lại → 429, "Thử lại sau mm:ss" khớp `retryAfterSec` | Đạt | POST 429, `Retry-After: 273`, `error.retryAfterSec` 273 → nút `Thử lại sau 04:33`, 2 giây sau `04:31` (`MT-50-17-api.json`) |
| MT-50-18 | Rời màn thì ngừng hỏi (đếm request) | Đạt | Worker dừng: 10 giây đầu 4 GET runId; sang "Chỉ số" 20 giây: thêm 0; quay về: `GET /api/sync/status` mới, nút "Đang đồng bộ…", hỏi tiếp (`MT-50-18.json`) |
| MT-50-19 | Tab ẩn thì ngừng hỏi (đếm request) | Đạt | Ẩn 20 giây: 0 GET; hiện lại → GET kế tiếp sau 2.059 ms (`MT-50-19.json`); ẩn tab giả lập |
| MT-50-20 | Hết giờ 90 giây ở API thật | Đạt | Worker dừng: 45 GET rồi báo hết giờ ở giây 91,1, đúng lời, nút `Thử lại sau 03:20`; 10 giây sau không hỏi thêm. Bật lại worker: lần chạy `succeeded` lúc 00:15:48 (kiểm lại theo `runId`, `MT-50-20.json` mục `recheck`); script kiểm sớm 20 giây nên lượt tự động ghi `running` |
| MT-50-21 | Lần chạy thất bại thật | Đạt | Garmin giả `fail-after=1` → `SyncRun.status: failed`, `errorMessage` tiếng Việt hiện đúng trong khối lỗi; nút `Thử lại sau 04:55` khớp `cooldownRemainingSec` 296 (`MT-50-21-api.json`) |
| MT-50-22 | API tắt giữa chừng | Đạt | Tắt API khi đang chạy → sau 3 lần hỏi lỗi (5,3 giây) hiện "Máy chủ Kinetiq chưa phản hồi…", nút `Thử lại`; 10 giây sau không hỏi thêm; đã bật lại API |

## Môi trường

| Mục | Giá trị |
|---|---|
| Mã nguồn | `feat/e2-garmin-sync` commit `6eaaff0` (worktree `.worktrees/qa-ui`, HEAD tách rời) |
| Trình duyệt | Playwright 1.65.2, Chromium 159.0.8154.6 headless; `isMobile`, `hasTouch`, `deviceScaleFactor: 2`, `locale: vi-VN`, `timezoneId: Asia/Ho_Chi_Minh` |
| Cỡ khung nhìn | 402×874 và 430×932 |
| Web | Next.js 16.4.6, cổng 4653. Chế độ mock: `next dev` với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`. Chế độ API: `next build` + `next start` với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://localhost:4652` |
| API | `@kinetiq/api` cổng 4652, `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4654` |
| Worker | `@kinetiq/worker` cùng database, cùng địa chỉ Garmin giả lập; bật/tắt theo từng ca |
| Garmin giả lập | `tools/garmin-fake` cổng 4654, một key thử hợp lệ `GARMIN_FAKE_VALID_KEYS` (chuỗi thử, không phải key thật), dữ liệu spike chỉ đọc |
| Database | `kinetiq_e2_qaui` trên `kinetiq-postgres` 127.0.0.1:5433; `db:setup`, migration 0000–0008, `queue:migrate` |
| Tài khoản thử | Admin tạo bằng `pnpm --filter @kinetiq/api seed:admin`, mật khẩu ngẫu nhiên chỉ nằm ngoài repo; chế độ mock dùng tài khoản giả của `apps/web/src/lib/auth/mock.ts` |

Evidence: ảnh `evidence/<story>/MT-<story>-NN[-bước]-<402x874|430x932>.png`. Kết quả đo `.json`/`.txt` theo tên
kịch bản. Request/response API thật `MT-35-NN-api.json`, `MT-50-NN-api.json` (đã che `Cookie`, `Set-Cookie`,
`Authorization` và giá trị `apiKey`). Ở ca API thật, ảnh 430×932 lấy từ một phiên thứ hai mở cùng trạng thái máy
chủ. Ảnh ẩn lớp chỉ báo của `next dev`. Ảnh chụp riêng một mẫu thì ẩn đầu trang và thanh điều hướng dính để
không che mẫu.

Đã quét evidence: không có `KINETIQ_ENCRYPTION_KEY`, `KINETIQ_AUTH_SECRET`, mật khẩu Admin thử, mật khẩu mock,
cookie phiên, token JWT hay key thử Garmin hợp lệ.

## Chỗ kịch bản lệch thực tế

- **Cổng Garmin giả lập:** kịch bản 35 và 50 ghi `4659`; lượt này dùng `4654` theo phân công. Cổng API và web
  trong `apps/api/.env` của worktree là 4621/4211, nên lượt này truyền `KINETIQ_API_PORT=4652`,
  `KINETIQ_AUTH_URL`, `KINETIQ_WEB_ORIGIN` qua biến môi trường, không sửa `.env`.
- **Tỉ lệ điểm ảnh:** kịch bản ghi 3; lượt này chụp với 2 theo phân công. Không ảnh hưởng phép đo CSS.
- **MT-31-12:** cần Safari iOS thật hoặc Simulator. Chromium không có thanh QuickType hay hộp "Lưu mật
  khẩu?", nên bỏ qua.
- **Ẩn tab (MT-48-12, MT-50-09, MT-50-19):** Chromium headless không đưa tab về nền thật. Lượt này giả lập
  bằng `document.visibilityState = "hidden"` cộng sự kiện `visibilitychange`, đúng cách kịch bản 50 gợi ý.
- **MT-35-14 `offline`:** dùng kịch bản `?kich-ban=offline`, không bật Offline sau khi tải.
- **MT-35-12B:** ngoại tuyến bằng `context.setOffline(true)` của Playwright, tương đương Network → Offline.
- **MT-35-22:** chuyển kết nối sang `needs_reauth` bằng chế độ `expire-after-token` của Garmin giả lập rồi bấm
  "Kiểm tra kết nối" (đường của MT-34-02), không qua một lần đồng bộ của worker. Kết quả API và giao diện như
  mong đợi.
- **MT-35-23 nhánh lỗi:** "tắt API giữa chừng" giả lập bằng cách chặn request `DELETE /api/sources/garmin`
  trong trình duyệt (`connectionrefused`), API vẫn chạy.
- **MT-35-20:** trong 30 giây quan sát, nạp lịch sử ở `running` với `daysLoaded` 0. Garmin giả lập trả chậm
  theo giới hạn nhịp gọi của adapter, nên chưa thấy số ngày tăng hay `done`. Đã kiểm được nhịp hỏi 3 giây, màn
  hiện "Đang chuẩn bị nạp lịch sử 28 ngày" khớp `daysLoaded` 0, và việc ngừng hỏi khi rời màn. Chưa kiểm được việc ngừng hỏi khi `done`.
- **Nạp lịch sử trước #50:** bước chuẩn bị 5 của kịch bản 50 yêu cầu chờ nạp lịch sử xong. Lượt này không
  chờ được: ca MT-35-21B bật giới hạn 429 toàn cục trên Garmin giả lập trong lúc nạp, nên nạp dừng ở 7/28 và
  vào hàng đợi thử lại. Sau đó QA dừng worker bằng SIGTERM khi job `history-backfill` đang chạy, và pg-boss
  giữ job ở `active` tới khi hết hạn (`expire_seconds` 3600). Các ca #50 chạy khi lịch sử đang dở 7/28. Nút
  đồng bộ vẫn chạy đúng (xem MT-50-16).
- **Lượt chạy #50 API hai phần:** phần đầu (MT-50-15, 17, 18, 19) chạy 23:53–23:59 ngày 08/12. Ca hết giờ
  90 giây của phần đầu bị script chờ nhầm khối `alert` "Chưa tải được dữ liệu" (màn Hôm nay ở API thật luôn có
  khối này vì `GET /api/today` trả 404). Vì vậy MT-50-16, 20, 21, 22 chạy lại từ 00:00 ngày 09/12 (script lượt lại chạy lần 1 của MT-50-16 hai lần nên có 4 số đo), với
  bộ chọn chỉ lấy khối lỗi của hàng nút. Lần chạy thất bại này là lỗi của script QA, không phải của sản phẩm.
- **Đồng hồ `Kiểm tra lần cuối` (MT-35-21A):** script chờ sang phút mới rồi mới bấm, để thấy giờ đổi.
- **Garmin giả lập dùng chung cổng:** trong khoảng 23:42 có một phiên khác (agent late-data) gọi nhầm vào
  cổng 4654. Người điều phối đã chuyển phiên đó đi. Lượt này đặt lại chế độ Garmin giả lập (`reset`) trước
  các ca phụ thuộc chế độ (MT-35-21, 22, MT-50-21). Ca đếm request (MT-35-20, MT-50-18…20) đếm từ trình duyệt,
  không từ bộ đếm của Garmin giả lập.

## Ghi chú khác (không tính là lỗi của các story này)

- Khi dừng worker bằng SIGTERM lúc job `history-backfill` đang chạy, job nằm `active` tới khi hết hạn
  (tối đa 1 giờ) mới chạy lại. Đây là hành vi của worker/pg-boss, ngoài phạm vi UI. Nên để agent BE xem lại
  việc dừng êm (graceful shutdown) có trả job về hàng đợi không.
