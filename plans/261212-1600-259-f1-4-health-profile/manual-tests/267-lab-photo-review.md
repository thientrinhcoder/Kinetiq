# Manual test #267: chụp phiếu khám, soát, lưu

Đặc tả: [`docs/design/health-profile.md`](../../../docs/design/health-profile.md) §5.1, §5.4, §8. Báo cáo:
[fe-photo-261213-f14-lab-photo-review.md](../../reports/fe-photo-261213-f14-lab-photo-review.md).
API: `GET /api/me/lab-results/extract/status`, `POST /api/me/lab-results/extract` (multipart `file`, `consent=true`),
`POST /api/me/lab-results`.

## Chuẩn bị

- **Chế độ API:** database riêng (ví dụ `kinetiq_f14_photo`) trên `kinetiq-postgres` cổng 5433, đã `db:setup`, `migrate`,
  `seed:admin`. API cổng 4925 (`pnpm --filter @kinetiq/api start`), web cổng 4934 (`next dev --port 4934`,
  `apps/web/.env.local` nguồn dữ liệu `api`, `KINETIQ_API_URL` trỏ 4925). Kiểm cổng trống trước khi chạy.
- **Chế độ mock:** cùng web nhưng chạy với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`; đăng nhập tài khoản mock
  `admin@kinetiq.local`. Mặc định đọc phiếu bật, còn 8/10 lượt, đọc mất 2,5 giây và ra `extractLabResultsFixture`
  (Medlatec 05/12/2026: Glucose 5,8, HbA1c 5,9, Triglycerid đọc không chắc). Kịch bản `?kich-ban=`:
  `lab-extract-off`, `lab-extract-quota`, `lab-extract-down`, `lab-extract-unreadable`, `lab-extract-empty`, `offline`.
  Tải lại trang thì kho mock về lại 8 lượt và danh sách fixture.
- Tệp thử: ảnh JPEG dọc 3024×4032 khoảng 1,8 MB (`phieu-kham-05-12.jpg`), ảnh HEIC từ iPhone (`IMG_0412.HEIC`), PDF
  1 trang, PDF lớn hơn 10 MB, tệp `.txt`. Dùng phiếu đã che thông tin cá nhân.
- Màn 402×874 rồi 430×932. Mật khẩu không ghi vào tệp.

## Ca kiểm

| Mã | Ca | Bước | Kết quả đúng |
|---|---|---|---|
| MT-267-01 | Tắt: ẩn nút | Chế độ API, chưa có khoá Claude; mở `/toi/xet-nghiem` | Hàng hành động chỉ có **Nhập tay** (`primary`, cả hàng), không có liên kết `?cach=chup`; danh sách trống ghi "Nhập tay từng chỉ số trên phiếu khám của bạn." |
| MT-267-02 | Tắt: mở thẳng | Mở `/toi/xet-nghiem/them?cach=chup` | Tab "Chụp phiếu khám · Kinetiq"; màn lỗi "Chưa bật đọc phiếu khám" nhận focus, câu "Tính năng đọc phiếu khám chưa được bật trên Kinetiq này. Bạn vẫn nhập tay được."; **Nhập tay** mở biểu mẫu trống tại chỗ (h1 "Thêm kết quả xét nghiệm"), **Về Kết quả xét nghiệm** về danh sách |
| MT-267-03 | Tắt: API | Gửi multipart có `consent=true` qua web (`/api/...`) | 503 `FEATURE_DISABLED`; thiếu `consent` thì 400 "Cần đồng ý gửi phiếu…"; `status` trả `enabled: false` |
| MT-267-04 | Bật: hai nút | Mock mặc định, mở `/toi/xet-nghiem` | Hàng hai nút cùng rộng: **Chụp phiếu khám** (`primary`, biểu tượng máy ảnh) và **Nhập tay** (`secondary`); chữ không tràn ở 402 (mỗi nút 177 px); danh sách trống ghi "Chụp phiếu khám để Kinetiq đọc số giúp bạn, hoặc nhập tay từng chỉ số. Bạn luôn được soát lại trước khi lưu." |
| MT-267-05 | Đồng ý | Bấm **Chụp phiếu khám** | Bước A: `‹ Kết quả xét nghiệm`, h1 "Chụp phiếu khám", thẻ "Đọc số từ phiếu khám" nhận focus, câu đồng ý đúng nguyên văn `LAB_EXTRACT_CONSENT_TEXT`, dòng phụ về giới hạn tệp; **Huỷ** về danh sách |
| MT-267-06 | Nhớ đồng ý trong phiên | Bấm **Đồng ý**; quay lại danh sách rồi mở lại luồng | `sessionStorage` có `kinetiq.lab-consent = 1`; lần sau vào thẳng bước B. Đóng tab mở tab mới thì hỏi lại |
| MT-267-07 | Bước B | Xem màn chọn cách lấy phiếu | **Chụp ảnh** (`primary`), **Chọn tệp** (`secondary`), ba mẹo chụp có biểu tượng, **Nhập tay** (`ghost`) |
| MT-267-08 | Chụp ảnh và Chọn tệp | Bấm **Chụp ảnh**, rồi **Chọn tệp** | Ô chọn tệp của **Chụp ảnh** có `capture="environment"`; của **Chọn tệp** thì không; cả hai `accept="image/*,application/pdf"`. Trên iPhone: **Chụp ảnh** mở máy ảnh sau, **Chọn tệp** mở bảng Thư viện ảnh / Chụp ảnh / Chọn tệp |
| MT-267-09 | Thu nhỏ ảnh | Chọn JPEG 3024×4032 | "Đang chuẩn bị ảnh…" rồi "Đang đọc phiếu…" (`role=status`, `aria-busy`), "Thường mất 5 đến 20 giây. Hãy giữ màn hình mở.", dòng tên `phieu-kham-05-12.jpg · 197 KB`; canvas 1500×2000, JPEG chất lượng 0,85 |
| MT-267-10 | PDF gửi nguyên | Chọn PDF 1 trang | Không qua bước chuẩn bị ảnh; dòng tên `phieu-kham.pdf · 1 KB` |
| MT-267-11 | Soát | Chờ đọc xong | h1 "Soát kết quả"; khối tóm tắt `role=status`: "Kinetiq đọc được 3 chỉ số. Hãy so từng dòng với phiếu rồi bấm Lưu." · "1 dòng tô vàng chưa đọc chắc: hãy nhập giá trị theo phiếu hoặc bỏ dòng đó." · "Còn 7 lượt đọc phiếu hôm nay."; ngày 05/12/2026, nơi khám Medlatec điền sẵn; mỗi dòng có "Trên phiếu: …"; dòng Triglycerid nền vàng, huy hiệu **Cần soát**, ô Giá trị trống; nút **Lưu 3 kết quả** |
| MT-267-12 | Bỏ dòng và lưu | Bỏ dòng HbA1c, nhập `2,1` cho Triglycerid, **Lưu 2 kết quả** | `POST /api/me/lab-results` một lần, `source: "photo"`, 2 dòng; về `/toi/xet-nghiem` với dải "Đã lưu 2 kết quả của lần khám 05/12/2026."; lần khám Medlatec 05/12 tăng đúng 2 chỉ số |
| MT-267-13 | Đóng màn soát không lưu | Đọc lại một phiếu, bấm `‹ Kết quả xét nghiệm` | Tấm trượt "Bỏ kết quả vừa đọc?" / "Bạn sẽ phải đọc lại phiếu, lượt đã dùng không được hoàn." / **Bỏ kết quả** / **Tiếp tục soát**; **Tiếp tục soát** ở lại; **Bỏ kết quả** về danh sách, danh sách không đổi, không có request `POST /api/me/lab-results` |
| MT-267-14 | Không lưu tự động | Trong cả luồng, theo dõi tab Network | Không có `POST /api/me/lab-results` nào trước khi bấm Lưu; tải lại hoặc đóng tab ở bước soát hiện hộp thoại của trình duyệt |
| MT-267-15 | Huỷ khi đang đọc | Chọn ảnh, bấm **Huỷ** khi "Đang đọc phiếu…" | Yêu cầu bị huỷ (Network: canceled); về bước B với dải "Đã huỷ đọc phiếu. Lượt này vẫn được tính, hôm nay bạn còn {n} lượt." ({n} bằng lượt trước khi gửi trừ 1); `status` sau đó cũng trừ 1 |
| MT-267-16 | Đọc lâu | Chế độ API có khoá thật, phiếu khó hoặc mạng chậm | Sau 20 giây mô tả đổi thành "Phiếu này lâu hơn thường lệ. Kinetiq vẫn đang đọc."; quá 30 giây máy chủ trả 503 và ra màn dịch vụ tạm lỗi. **Hoãn: chưa có khoá** |
| MT-267-17 | HEIC không giải mã được | Chrome máy tính, chọn `IMG_0412.HEIC` | "Chưa mở được tệp này", "Kinetiq chỉ đọc ảnh JPEG, PNG, WebP hoặc tệp PDF. Hãy chọn ảnh JPEG hoặc chụp lại."; không tốn lượt; **Chọn tệp khác** mở ngay ô chọn tệp |
| MT-267-18 | HEIC trên iPhone | Safari iOS, chọn ảnh từ Thư viện | Safari đổi sang JPEG hoặc giải mã được: đi tiếp bước C bình thường. **Hoãn: cần iPhone thật** |
| MT-267-19 | Sai loại, quá lớn | Chọn `.txt`; chọn PDF 12 MB | "Chưa mở được tệp này"; "Tệp lớn hơn giới hạn" với "Ảnh tối đa 5 MB; PDF tối đa 10 trang và 10 MB…", nút **Chọn tệp khác**; không có request gửi đi |
| MT-267-20 | Hết lượt (429) | `?kich-ban=lab-extract-quota` (hoặc API thật sau 10 lượt) | "Đã hết lượt đọc hôm nay", câu của API "Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai."; **Nhập tay** (chính) mở biểu mẫu trống, **Về Kết quả xét nghiệm** (phụ) |
| MT-267-21 | Dịch vụ tạm lỗi (503) | `?kich-ban=lab-extract-down` | "Dịch vụ đọc phiếu đang tạm lỗi", câu của API; **Thử lại** gửi lại đúng tệp đang giữ (không mở ô chọn tệp), lượt được hoàn; **Nhập tay** |
| MT-267-22 | Không đọc được (400) | `?kich-ban=lab-extract-unreadable` | "Chưa đọc được phiếu này", câu của API; **Chụp lại** về bước B, **Nhập tay** |
| MT-267-23 | Đọc ra 0 dòng | `?kich-ban=lab-extract-empty` | Không vào bước soát; "Chưa đọc được phiếu này" với câu mặc định "Ảnh có thể bị mờ, nghiêng hoặc thiếu sáng…" |
| MT-267-24 | Tắt sau khi đã mở (503 `FEATURE_DISABLED`) | API trả `enabled: true` nhưng khoá bị gỡ trước khi gửi | "Chưa bật đọc phiếu khám", **Nhập tay**, **Về Kết quả xét nghiệm**. Đã kiểm bằng test đơn vị; trên trình duyệt **hoãn: chưa có khoá** |
| MT-267-25 | Mất mạng | DevTools Offline sau bước B, chọn ảnh | "Chưa gửi được phiếu", "Không kết nối được máy chủ Kinetiq…", **Thử lại** gửi lại tệp đang giữ |
| MT-267-26 | Màn lỗi và trợ năng | Mọi màn lỗi ở MT-267-17 đến 25 | `role=alert`, focus vào tiêu đề lỗi; nút xếp dọc, rộng hết hàng, chính trên phụ, luôn có **Nhập tay**; giảm chuyển động thì vòng xoay đứng yên |
| MT-267-27 | Không giữ ảnh | Sau cả luồng, DevTools Application | `localStorage` chỉ có khoá sẵn có của app, IndexedDB trống, Cache Storage không có ảnh hay `/api/*`; `sessionStorage` chỉ có `kinetiq.lab-consent` |
| MT-267-28 | Đọc phiếu thật | Chế độ API có `ANTHROPIC_API_KEY`, 3 phiếu thật đã che | Soát đúng số, đơn vị, khoảng tham chiếu; lưu được; tỉ lệ đúng ghi ở MT-266. **Hoãn: chưa có khoá và chưa có phiếu thật** |
| MT-267-29 | Hai kích thước | Chụp mọi bước ở 402×874 và 430×932 | Không tràn ngang; thanh đáy không che nút **Lưu**; không chữ tiếng Anh ngoài thuật ngữ đã chốt |

## Kết quả lần chạy 13/12/2026 (Chrome headless, CDP)

- Chế độ API (DB `kinetiq_f14_photo`, không khoá): MT-267-01, 02, 03 đạt ở 402 và 430. Thêm: PDF 10,0 MB đi qua rewrite
  của Next tới API (503 `FEATURE_DISABLED`, không bị chặn vì cỡ thân).
- Chế độ mock: MT-267-04 đến 15, 17, 19 (tệp `.txt`), 20 đến 23, 26 (focus, `role=alert`), 27, 29 đạt ở 402 và 430.
- Chưa chạy trên trình duyệt: 16, 18, 24, 25, 28 (hoãn như ghi ở từng ca), 19 với PDF 12 MB (đã có test đơn vị
  `classifyPickedFile`), giảm chuyển động.

## Dọn dẹp

Dừng API, web và Chrome headless đã chạy (ghi PID lúc khởi động), kiểm cổng 4925, 4934 trống.
