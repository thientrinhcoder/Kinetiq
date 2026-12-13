# Kịch bản kiểm thử tay: thiết kế hồ sơ sức khoẻ và kết quả xét nghiệm

Đặc tả: [`docs/design/health-profile.md`](../../../docs/design/health-profile.md) (gọi tắt "đặc tả", số mục
như `§3.2` là mục của tệp đó). Danh mục và câu đồng ý: [`lab-results-catalog.md`](../../../docs/lab-results-catalog.md).
Kịch bản đối chiếu **giao diện thật** sau đợt 3 (`fe-profile`, `fe-labs`, `fe-photo` đã merge) với đặc tả;
không kiểm lại logic API (đã có ở `manual-tests/262-*`, `264-*`, `266-*`).

## Chuẩn bị

1. HEAD tách rời của `feat/f1.4-health-profile` sau đợt 3, `pnpm install && pnpm build`.
2. Database `kinetiq_f14_qa` trên `kinetiq-postgres:5433`, API cổng 4951, web cổng 4952
   (`pnpm --filter @kinetiq/web exec next start -p 4952`). Sao lưu database trước khi seed.
3. Tài khoản thành viên (vai trò `member`):
   - `qa-ho-so-trong`: hồ sơ mặc định (mọi trường `null`, giới tính và hút thuốc `unspecified`), không có
     kết quả xét nghiệm.
   - `qa-ho-so-day`: năm sinh 1988, Nam, 68,5 kg, 172 cm, nhu cầu ngủ `null`, đã bỏ thuốc năm 2019; có
     11 kết quả theo bảng "Dữ liệu mẫu" ở §5.5 đặc tả (hai lần khám 05/12/2026 và 14/06/2026, 3 dòng
     ngoài khoảng). Seed bằng `POST /api/me/lab-results` với phiên của tài khoản đó, lưu lệnh vào
     `evidence/261/seed.txt` (đã che cookie).
4. API có `ANTHROPIC_API_KEY` cho ca chụp phiếu; ca "tính năng tắt" chạy thêm một API trên cổng 4953 với
   khoá rỗng và web trỏ vào cổng đó.
5. Phiếu mẫu đã che họ tên, ngày sinh, mã bệnh nhân, số điện thoại: một ảnh chụp rõ, một ảnh nghiêng hoặc
   mờ, một PDF. Không commit ảnh phiếu gốc.
6. Playwright Chromium, `isMobile: true`, `hasTouch: true`, `deviceScaleFactor: 3`, `locale: "vi-VN"`,
   `timezoneId: "Asia/Ho_Chi_Minh"`, giờ giả lập **13/12/2026 09:00** (`page.clock.setFixedTime`).
7. Mô phỏng safe-area sau mỗi lần mở trang: `":root{--safe-top:62px;--safe-bottom:34px}"` ở 402×874,
   `":root{--safe-top:59px;--safe-bottom:34px}"` ở 430×932.
8. Ảnh lưu ở `plans/261212-1600-259-f1-4-health-profile/evidence/261/` tên `MT-261-NN-402x874.png` hoặc
   `MT-261-NN-430x932.png` (thêm `-full` nếu chụp cả trang); số đo lưu `MT-261-NN.json`. Không chụp cookie,
   email hay ảnh phiếu chưa che lên ảnh hoặc log.

Đoạn đo dùng chung (lưu kết quả vào `.json`):

```js
const small = [...document.querySelectorAll('a, button, input, select, label:has(input[type=radio])')]
  .filter((el) => el.offsetParent !== null)
  .map((el) => ({ text: (el.innerText || el.getAttribute('aria-label') || el.name || '').trim().slice(0, 40), w: el.offsetWidth, h: el.offsetHeight }))
  .filter((r) => r.w < 44 || r.h < 44);
({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  h1Count: document.querySelectorAll('h1').length,
  navTop: document.querySelector('nav[aria-label="Điều hướng chính"]')?.getBoundingClientRect().top,
  smallTargets: small,
});
```

Ô `input[type=radio]` thật bị ẩn bằng `appearance-none` nằm trong `label` 48 cao; đo `label`, không đo
input. Ô nhập trong `TextField` đo hộp bao (`div` cha), không đo `input`.

## Ca kiểm

### Thẻ Hồ sơ sức khoẻ trên `/toi`

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-261-01 | Vị trí và thứ tự | `qa-ho-so-day`, 402×874 | Mở `/toi`, chụp `MT-261-01-402x874.png` và `-full` | Dưới `h1` "Tôi" là section `data-slot="health-profile"` có `h2` "Hồ sơ sức khoẻ", **trên** "Hồ sơ và gia đình"; sáu dòng đúng thứ tự Năm sinh, Giới tính, Cân nặng, Chiều cao, Nhu cầu ngủ, Hút thuốc; dòng cuối thẻ là "Kết quả xét nghiệm" / "Nhập tay hoặc chụp phiếu khám" có mũi tên |
| MT-261-02 | Giá trị và dòng giải thích | `qa-ho-so-day`, 402×874 | Đọc từng dòng, so với §2 đặc tả | `1988` · "Dùng cho nhu cầu ngủ mặc định và nhịp tim tối đa khi Garmin không gửi."; `Nam` · "Dùng để tính Strain."; `68,5 kg` · "Dùng để tính lượng nước gợi ý mỗi ngày."; `172 cm` · "Chưa dùng cho chỉ số nào. Sau này dùng cho Tuổi Kinetiq."; `7g30p` · "Mặc định theo tuổi. Dùng để chấm điểm Giấc ngủ và gợi ý giờ đi ngủ."; `Đã bỏ từ 2019` · "Chưa dùng cho chỉ số nào. Sau này dùng cho Tuổi Kinetiq." Không dòng nào bị cắt chữ |
| MT-261-03 | Hồ sơ trống | `qa-ho-so-trong`, 402×874 và 430×932 | Mở `/toi`, chụp hai cỡ | Năm dòng hiện `Chưa nhập` màu `text-subtle`; Nhu cầu ngủ `7g30p` · "Mặc định vì chưa có năm sinh. …"; có lời nhắc biểu tượng `Info` "Nhập năm sinh và giới tính để điểm Strain và Giấc ngủ chính xác hơn."; không có khối `EmptyState` |
| MT-261-04 | Màn đầu và không cuộn ngang | `qa-ho-so-day`, hai cỡ | Chạy đoạn đo, chụp hai cỡ | `scrollWidth === clientWidth`; đúng một `h1`; ở 402×874 cả sáu dòng nằm trên `navTop` = 776; ở 430×932 thẻ kết thúc trên `navTop` = 834 và đầu mục "Hồ sơ và gia đình" lộ ra (đặc tả §3.2, sai số ±40) |
| MT-261-05 | Liên kết Sửa và vùng chạm | `qa-ho-so-day`, 402×874 | Đo liên kết **Sửa**, dòng **Kết quả xét nghiệm**; bấm **Sửa** | `smallTargets` rỗng; **Sửa** cao 44, tên truy cập "Sửa hồ sơ sức khoẻ"; bấm mở `/toi/ho-so`; sáu dòng không bấm được và không nhận Tab |
| MT-261-06 | Đang tải và lỗi tải | `qa-ho-so-day`; độ trễ mạng 2.000 ms; sau đó dừng API rồi tải lại | Chụp lúc chờ `MT-261-06a-402x874.png`; chụp khi lỗi `MT-261-06b-402x874.png`; bật API, bấm **Thử lại** | Lúc chờ: đầu thẻ thật, sáu dòng khung xương, có `aria-busy` và chữ ẩn "Đang tải hồ sơ sức khoẻ…". Lỗi: khối "Không tải được hồ sơ sức khoẻ" `role="alert"` có **Thử lại**, nút **Sửa** ẩn, dòng "Kết quả xét nghiệm" vẫn hiện. Sau thử lại hiện đủ sáu dòng |

### Trang sửa hồ sơ `/toi/ho-so`

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-261-07 | Bố cục và điều khiển | `qa-ho-so-day`, hai cỡ | Mở `/toi/ho-so`, chụp `-full` hai cỡ, chạy đoạn đo | `‹ Tôi`, `h1` "Sửa hồ sơ sức khoẻ"; Năm sinh, Cân nặng (`kg`), Chiều cao (`cm`) là ô nhập; Giới tính 3 lựa chọn `Nam`, `Nữ`, `Chưa trả lời`; Nhu cầu ngủ là select với lựa chọn đầu `Mặc định theo tuổi (7g30p)` và 13 mức `6g30p`…`9g30p`; Hút thuốc 4 lựa chọn `Chưa từng hút`, `Đã bỏ`, `Đang hút`, `Chưa trả lời`; gợi ý dưới ô trùng câu giải thích của thẻ; **Lưu hồ sơ** `primary` và **Huỷ** `ghost` ở cuối, không bị thanh đáy che; `smallTargets` rỗng; không cuộn ngang |
| MT-261-08 | Ô bàn phím số | `qa-ho-so-day`, 402×874 | Đọc thuộc tính `inputMode` các ô | Năm sinh, năm bỏ thuốc `numeric`; cân nặng, chiều cao `decimal`; chữ ô 16px |
| MT-261-09 | Năm bỏ thuốc hiện theo điều kiện | `qa-ho-so-day`, 402×874 | Chọn `Đang hút`, chụp; chọn lại `Đã bỏ`, chụp | Chọn `Đang hút`: ô "Năm bỏ thuốc" biến mất. Chọn lại `Đã bỏ`: ô hiện ngay dưới lựa chọn `Đã bỏ`, vẫn giữ `2019`; focus không tự nhảy vào ô |
| MT-261-10 | Lỗi cạnh ô | `qa-ho-so-day`, 402×874 | Nhập năm sinh `1890`, cân nặng `25`, chiều cao `abc`, năm bỏ thuốc `1980`; bấm **Lưu hồ sơ**; chụp `MT-261-10-402x874.png` | Không gửi request (xem tab Network). Khối tóm tắt `role="alert"` nhận focus: "Có 3 ô cần sửa. Hồ sơ của bạn chưa thay đổi." kèm liên kết tới từng ô. Câu cạnh ô: "Năm sinh phải từ 1900 đến 2026.", "Cân nặng phải từ 30 đến 250 kg.", "Chiều cao phải là số, ví dụ 172.". Năm bỏ thuốc chỉ được so với năm sinh đang nhập khi năm sinh đó hợp lệ; ở đây năm sinh sai nên ô năm bỏ thuốc không báo lỗi (API vẫn chặn, xem MT-263-15). Mỗi ô lỗi có viền đỏ, biểu tượng, `aria-invalid="true"`; không câu nào chứa `null`, `male`, `unspecified` |
| MT-261-11 | Dấu phẩy thập phân | `qa-ho-so-day`, 402×874 | Nhập cân nặng `69,2`, bấm **Lưu hồ sơ** | Thân `PUT` chỉ có `{ "weightKg": 69.2 }`; về `/toi`, dòng Cân nặng `69,2 kg` |
| MT-261-12 | Đang lưu | `qa-ho-so-day`, độ trễ mạng 2.000 ms | Đổi chiều cao `173`, bấm **Lưu hồ sơ**, chụp lúc chờ | Nút thành "Đang lưu…" có `aria-busy`; ô `readOnly` (không đổi màu vô hiệu); bấm lại nút không gửi request thứ hai |
| MT-261-13 | Lưu xong, có tính lại điểm | `qa-ho-so-day`, 402×874 | Đổi năm sinh `1987`, lưu; chụp `/toi` | Về `/toi`; dải `role="status"` "Đã lưu hồ sơ sức khoẻ. Kinetiq đang tính lại điểm 28 ngày gần nhất, có thể mất vài phút." nền `surface-raised`, biểu tượng dấu tích; dòng Năm sinh `1987`; tải lại trang thì dải không hiện lại |
| MT-261-14 | Lưu xong, không tính lại | `qa-ho-so-day` | Chỉ đổi hút thuốc sang `Chưa từng hút`, lưu | Thân `PUT` có `smokingStatus: "never"` và `smokingQuitYear: null`; dải chỉ "Đã lưu hồ sơ sức khoẻ."; dòng Hút thuốc `Chưa từng hút` |
| MT-261-15 | Không đổi gì | `qa-ho-so-day` | Mở `/toi/ho-so`, bấm **Lưu hồ sơ** ngay | Không có request `PUT`; về `/toi`, không có dải "Đã lưu" |
| MT-261-16 | Lỗi 503 | `qa-ho-so-day`; làm job tính lại không xếp được (dừng Redis/hàng đợi của API QA, ghi lệnh vào `MT-261-16.txt`) | Đổi giới tính sang `Nữ`, lưu; chụp `MT-261-16-402x874.png`; bật lại hàng đợi, bấm **Lưu hồ sơ** lần nữa | Dải `role="alert"` trên đầu biểu mẫu, tiêu đề "Hệ thống đang bận", mô tả đúng câu "Chưa lưu được hồ sơ vì hệ thống tạm chưa tính lại được điểm. Hồ sơ của bạn chưa thay đổi, hãy thử lại sau ít phút."; lựa chọn `Nữ` vẫn giữ; lần lưu sau thành công |
| MT-261-17 | Nhu cầu ngủ mặc định theo tuổi | `qa-ho-so-day` | Đổi năm sinh `1958` (68 tuổi), xem select; chọn `8g00p`, lưu; mở lại, chọn `Mặc định theo tuổi`, lưu | Lựa chọn đầu đổi thành `Mặc định theo tuổi (7g00p)` ngay khi nhập năm sinh; sau khi lưu `8g00p`, thẻ hiện `8g00p` · "Bạn tự chỉnh. …"; chọn mặc định gửi `sleepNeedBaseMin: null` và thẻ hiện `7g` · "Mặc định theo tuổi. …" |

### Trang Kết quả xét nghiệm `/toi/xet-nghiem`

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-261-18 | Thứ tự khối và nhóm theo lần khám | `qa-ho-so-day`, 402×874 | Mở `/toi/xet-nghiem`, chụp `-full` | `‹ Tôi`, `h1` "Kết quả xét nghiệm", mô tả có "Kinetiq không chẩn đoán"; hàng **Chụp phiếu khám** (`primary`) + **Nhập tay** (`secondary`); thẻ "Nên liên hệ cơ sở y tế"; lần khám `05/12/2026` "Bệnh viện Đại học Y Dược TP.HCM · 9 chỉ số" trước `14/06/2026` "Phòng khám Đa khoa Hoà Hảo · 2 chỉ số"; mỗi lần khám là `section` có `h2`; dòng trong lần khám theo thứ tự danh mục |
| MT-261-19 | Dòng kết quả và khoảng tham chiếu | `qa-ho-so-day`, 402×874 | Đọc từng dòng lần khám 05/12 | `Glucose lúc đói` `5,8 mmol/L` "Tham chiếu 3,9–6,4 mmol/L"; `HDL-C` `1,24 mmol/L` "Tham chiếu ≥ 1,03 mmol/L"; `Cholesterol toàn phần` "Tham chiếu ≤ 5,2 mmol/L"; `Huyết áp tâm thu` `128 mmHg` "Phiếu không ghi khoảng tham chiếu"; dấu phẩy thập phân, gạch en; giá trị không bị quy đổi đơn vị |
| MT-261-20 | Cờ ngoài khoảng không chỉ bằng màu | `qa-ho-so-day`, 402×874; DevTools Achromatopsia | Chụp `MT-261-20-402x874.png` ở chế độ mù màu | Ba dòng (Cholesterol toàn phần, Triglycerid, Vitamin D (25-OH)) có huy hiệu biểu tượng cờ + chữ "Ngoài khoảng tham chiếu" nằm **dưới** dòng tham chiếu, không ở cột phải; tên chỉ số không bị ép cụt; vẫn phân biệt được khi không có màu |
| MT-261-21 | Thẻ Nên liên hệ cơ sở y tế | `qa-ho-so-day`; rồi xoá 3 dòng ngoài khoảng | Chụp thẻ; xoá ba dòng; mở lại trang | Thẻ có `h2` "Nên liên hệ cơ sở y tế", biểu tượng ống nghe, câu "Có 3 kết quả nằm ngoài khoảng tham chiếu in trên phiếu. Điều này chưa có nghĩa là bạn có bệnh. Hãy hỏi bác sĩ hoặc nơi đã làm xét nghiệm để được giải thích."; không tên bệnh, không lời khuyên điều trị, không `role="alert"`. Sau khi xoá ba dòng, thẻ biến mất |
| MT-261-22 | Chưa có kết quả | `qa-ho-so-trong`, hai cỡ | Mở trang, chụp hai cỡ | Hàng hai nút vẫn hiện; khối `role="status"` biểu tượng bình thí nghiệm "Chưa có kết quả xét nghiệm nào" với mô tả §5.4; không có nút trong khối trống; không có thẻ liên hệ |
| MT-261-23 | Tính năng đọc tắt | Web trỏ API cổng 4953 (khoá rỗng), `qa-ho-so-day` | Mở trang; mở thẳng `/toi/xet-nghiem/them?cach=chup` | Không có nút **Chụp phiếu khám**; **Nhập tay** thành `primary` cả hàng. Mở thẳng đường dẫn chụp: màn "Chưa bật đọc phiếu khám" có **Nhập tay** (`primary`) và **Về Kết quả xét nghiệm** |
| MT-261-24 | Đang tải và lỗi tải | `qa-ho-so-day`; độ trễ 2.000 ms; sau đó `REVOKE SELECT ON lab_results FROM kinetiq_app;` (lưu lệnh, nhớ `GRANT` lại) | Chụp lúc chờ; chụp khi lỗi; `GRANT`, bấm **Thử lại** | Lúc chờ: khung xương có `aria-busy`, chữ ẩn "Đang tải kết quả xét nghiệm…". Lỗi: "Không tải được kết quả xét nghiệm" `role="alert"` có **Thử lại**, hàng nút ẩn. Thử lại thì hiện đủ |
| MT-261-25 | Vùng chạm, cuộn ngang, hai cỡ | `qa-ho-so-day` | Đoạn đo ở 402×874 và 430×932, chụp hai cỡ | `smallTargets` rỗng; hai nút đầu trang cao 48 và không cắt chữ; dòng kết quả cao ≥ 56; không cuộn ngang |

### Sửa, xoá một dòng `/toi/xet-nghiem/[id]`

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-261-26 | Mở và sửa | `qa-ho-so-day`, 402×874 | Bấm dòng `Glucose lúc đói` 05/12; đổi giá trị `5,9`; **Lưu thay đổi** | Trang `h1` "Sửa kết quả" có Ngày đo, Nơi khám và một dòng (không nút thêm, bỏ dòng); gợi ý "Đổi ngày hoặc nơi khám sẽ chuyển kết quả này sang lần khám khác."; `PATCH` chỉ có `{ "value": 5.9 }`; về danh sách với dải "Đã lưu thay đổi cho Glucose lúc đói." |
| MT-261-27 | Xác nhận xoá | `qa-ho-so-day`, 402×874 | Mở dòng Glucose, bấm **Xoá kết quả này**, chụp tấm trượt; nhấn `Esc`; mở lại, bấm **Xoá kết quả** | Tấm trượt `role="dialog"` `aria-modal="true"`, focus ở tiêu đề "Xoá kết quả Glucose lúc đói ngày 05/12/2026?", mô tả "Kết quả đã xoá không khôi phục được.", nút **Xoá kết quả** (`danger`) và **Giữ lại**; nền sau không bấm được; `Esc` đóng và focus về nút **Xoá kết quả này**. Xoá xong về danh sách với dải "Đã xoá kết quả Glucose lúc đói ngày 05/12/2026." |
| MT-261-28 | Dòng không tồn tại | `qa-ho-so-day` | Mở `/toi/xet-nghiem/00000000-0000-4000-8000-000000000000` và id của dòng thuộc tài khoản khác | Cả hai: "Không tìm thấy kết quả này" · "Kết quả có thể đã bị xoá trên máy khác." và nút **Về Kết quả xét nghiệm**; không lộ dữ liệu người khác |

### Biểu mẫu nhập tay `/toi/xet-nghiem/them`

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-261-29 | Bố cục ban đầu | `qa-ho-so-trong`, hai cỡ | Bấm **Nhập tay**, chụp hai cỡ | `h1` "Thêm kết quả xét nghiệm"; khối "Lần khám" có Ngày đo (bắt buộc, trống) và Nơi khám; đúng một dòng "Chỉ số 1" không có nút bỏ; **Thêm chỉ số**, **Lưu 1 kết quả**, **Huỷ**; không cuộn ngang |
| MT-261-30 | Chọn chỉ số và đơn vị | 402×874 | Lần lượt chọn `Glucose lúc đói`, `Huyết áp tâm thu`, `Chỉ số khác` | Select chỉ số có `Chọn chỉ số` rồi 12 tên theo thứ tự danh mục, cuối `Chỉ số khác`. Glucose: ô Đơn vị là select `mmol/L`, `mg/dL`. Huyết áp: không có ô Đơn vị, ô Giá trị có hậu tố `mmHg` và chiếm cả hàng. Chỉ số khác: hiện ô "Tên chỉ số (bắt buộc)" và ô Đơn vị nhập tự do |
| MT-261-31 | Thêm, bỏ dòng | 402×874, VoiceOver hoặc đọc vùng live | Bấm **Thêm chỉ số** hai lần; bỏ dòng 2 | Sau mỗi lần thêm, focus ở ô Chỉ số của dòng mới, vùng live đọc "Đã thêm chỉ số 2.", "…3."; nút bỏ (44×44, tên "Bỏ chỉ số 2, …") chỉ hiện khi có ≥ 2 dòng; bỏ dòng 2 thì đọc "Đã bỏ chỉ số 2.", dòng 3 đánh lại thành "Chỉ số 2"; nút lưu đổi "Lưu 2 kết quả" |
| MT-261-32 | Tối đa 40 dòng | 402×874 | Bấm **Thêm chỉ số** tới 40 dòng (script) | Ở dòng 40, **Thêm chỉ số** vô hiệu, dưới nút có câu "Đã đủ 40 chỉ số, mức tối đa cho một lần khám. Hãy lưu lần này rồi thêm tiếp." nối `aria-describedby` |
| MT-261-33 | Lỗi kiểm tra | 402×874 | Để trống ngày đo; dòng 1 chọn Chỉ số khác, để trống tên; dòng 2 giá trị `abc`, Từ `6,4`, Đến `3,9`; bấm lưu; chụp | Không gửi request; khối tóm tắt `role="alert"` nhận focus "Có 4 ô cần sửa. Kinetiq chưa lưu kết quả nào."; câu cạnh ô: "Chọn ngày làm xét nghiệm.", "Cần nhập tên chỉ số", "Giá trị phải là số, ví dụ 5,8.", "Cận trên phải lớn hơn hoặc bằng cận dưới" (ở ô Đến) |
| MT-261-34 | Ngày tương lai | 402×874 | Đặt ngày đo `2026-12-14` bằng script, lưu | "Ngày đo không được sau hôm nay (13/12/2026)."; ô ngày có `max="2026-12-13"` |
| MT-261-35 | Lưu xong | `qa-ho-so-trong`, 402×874 | Ngày `05/12/2026`, nơi khám "Bệnh viện Chợ Rẫy", hai dòng Glucose `5,8 mmol/L` (3,9–6,4) và HbA1c `5,6 %`; lưu | Một `POST` có `source: "manual"`, hai `items`; về danh sách với dải "Đã lưu 2 kết quả của lần khám 05/12/2026."; lần khám mới hiện đúng |
| MT-261-36 | Rời trang khi chưa lưu | 402×874 | Nhập một giá trị, bấm `‹ Kết quả xét nghiệm`; bấm **Tiếp tục nhập**; bấm **Huỷ**, rồi **Bỏ kết quả** | Tấm trượt "Bỏ các kết quả chưa lưu?" · "Những số bạn vừa nhập sẽ mất." với **Bỏ kết quả** (`danger`) và **Tiếp tục nhập**; tiếp tục thì số còn nguyên; bỏ thì về danh sách, không có request |

### Luồng chụp phiếu `/toi/xet-nghiem/them?cach=chup`

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-261-37 | Câu đồng ý | `qa-ho-so-day`, phiên mới (xoá `sessionStorage`), 402×874 | Bấm **Chụp phiếu khám**, chụp `MT-261-37-402x874.png` | Thẻ "Đọc số từ phiếu khám" có câu **nguyên văn** "Phiếu khám (ảnh hoặc PDF) được gửi tới Claude API (Anthropic) để đọc số và không được lưu lại. Kết quả chỉ để tham khảo, không phải chẩn đoán." (so từng ký tự với `LAB_EXTRACT_CONSENT_TEXT`); đoạn phụ riêng về định dạng và giới hạn; **Đồng ý** (`primary`) và **Huỷ**; chưa có input tệp nào trong DOM nhận được bấm trước khi đồng ý |
| MT-261-38 | Đồng ý một lần mỗi phiên | Tiếp MT-261-37 | Bấm **Đồng ý**; quay lại danh sách; bấm **Chụp phiếu khám** lần nữa; đóng tab, mở tab mới | Sau đồng ý hiện bước chọn: **Chụp ảnh** (`primary`), **Chọn tệp**, ba mẹo chụp, **Nhập tay**. Lần thứ hai trong cùng phiên vào thẳng bước chọn. Tab mới hỏi lại đồng ý |
| MT-261-39 | Input tệp | Bước chọn | Đọc thuộc tính hai input | **Chụp ảnh**: `accept="image/*,application/pdf"` và `capture="environment"`; **Chọn tệp**: cùng `accept`, không `capture` |
| MT-261-40 | Đang đọc | Phiếu ảnh rõ; độ trễ mạng 3.000 ms | Chọn tệp, chụp trong lúc chờ | Khối `role="status"` `aria-busy` "Đang đọc phiếu…" · "Thường mất 5 đến 20 giây. Hãy giữ màn hình mở." kèm tên tệp và cỡ (`1,2 MB`); nút **Huỷ**; không có thanh phần trăm. Bật giảm chuyển động: vòng không xoay |
| MT-261-41 | Huỷ khi đang đọc | Như MT-261-40 | Bấm **Huỷ** khi đang chờ | Request bị huỷ (Network: `(canceled)`); về bước chọn với dải "Đã huỷ đọc phiếu."; không có gì được lưu |
| MT-261-42 | Màn soát, phiếu rõ | Phiếu ảnh rõ | Chọn tệp, đợi xong, chụp `-full` hai cỡ | `h1` "Soát kết quả"; khối tóm tắt "Kinetiq đọc được N chỉ số. …" và "Còn 9 lượt đọc phiếu hôm nay." (theo `remainingToday`); ngày đo, nơi khám điền sẵn; mỗi dòng có "Trên phiếu: …" nguyên văn; nút "Lưu N kết quả"; không request `POST /api/me/lab-results` nào trước khi bấm lưu |
| MT-261-43 | Dòng cần soát tô vàng | Phiếu nghiêng hoặc mờ (hoặc chặn response và thay một dòng thành `confidence: "low", value: null`, ghi rõ trong evidence) | Chụp `MT-261-43-402x874.png`, rồi ở chế độ mù màu | Dòng cần soát nền `attention-soft`, viền vàng, huy hiệu biểu tượng + chữ "Cần soát"; ô Giá trị trống với gợi ý "Nhập số đúng như trên phiếu."; "Trên phiếu: …" màu chữ chính; khối tóm tắt có câu "… dòng tô vàng chưa đọc chắc …"; chế độ mù màu vẫn thấy chữ "Cần soát". Bấm lưu khi còn trống báo "Nhập giá trị in trên phiếu." |
| MT-261-44 | Không đọc được ngày | Chặn response, đặt `measuredOn: null` | Vào màn soát | Ô Ngày đo trống, khối Lần khám tô vàng, gợi ý "Không đọc được ngày trên phiếu, hãy chọn ngày làm xét nghiệm." |
| MT-261-45 | Lưu từ ảnh | Tiếp MT-261-42 | Bỏ một dòng, sửa một giá trị, bấm lưu | `POST` có `source: "photo"`; về danh sách với dải "Đã lưu … kết quả của lần khám …"; rời màn soát trước khi lưu thì hỏi "Bỏ kết quả vừa đọc?" · "Bạn sẽ phải đọc lại phiếu, lượt đã dùng không được hoàn." |
| MT-261-46 | Lỗi ảnh mờ | Ảnh đen hoặc ảnh không phải phiếu | Chọn tệp, chụp màn lỗi | `role="alert"` "Chưa đọc được phiếu này" với câu của API hoặc câu §8.6; **Chụp lại** (`primary`) và **Nhập tay**; bấm **Nhập tay** mở biểu mẫu trống tại chỗ |
| MT-261-47 | Hết lượt | Đặt bộ đếm lượt hôm nay của tài khoản lên 10 bằng SQL (lưu lệnh) | Chọn tệp, chụp | "Đã hết lượt đọc hôm nay" với câu "Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai."; **Nhập tay** là `primary`, phụ **Về Kết quả xét nghiệm** |
| MT-261-48 | Tệp quá lớn, sai loại | Ảnh PNG 12 MB không nén được dưới 5 MB (hoặc PDF 11 MB), tệp `.txt` | Chọn từng tệp | Báo lỗi ngay ở trình duyệt, **không** có request extract: "Tệp lớn hơn giới hạn" · "Ảnh tối đa 5 MB; PDF tối đa 10 trang và 10 MB. …" và "Chưa mở được tệp này" · "Kinetiq chỉ đọc ảnh JPEG, PNG, WebP hoặc tệp PDF. …"; mỗi màn có **Chọn tệp khác** và **Nhập tay** |
| MT-261-49 | Dịch vụ tạm lỗi | Chặn response extract trả 503 `SERVICE_UNAVAILABLE` (route Playwright) | Chọn tệp; bấm **Thử lại** sau khi bỏ chặn | "Dịch vụ đọc phiếu đang tạm lỗi" với câu API hoặc "Lượt này không bị trừ. Hãy thử lại sau ít phút hoặc nhập tay."; **Thử lại** gửi lại cùng tệp không phải chọn lại; có **Nhập tay** |
| MT-261-50 | Mất mạng | Chặn mạng (`context.setOffline(true)`) khi bấm chọn tệp | Chọn tệp | "Chưa gửi được phiếu" · "Không kết nối được máy chủ Kinetiq. …"; **Thử lại** và **Nhập tay** |

### Chung

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-261-51 | Tương phản | Mọi màn | `node docs/design/contrast-check.mjs`; so cặp màu trên màn với đặc tả | 0 cặp không đạt; cặp `attention`/`attention-soft`, `text`/`attention-soft` có trong `contrast-report.md` (đề xuất §9 đặc tả đã làm); lưu `MT-261-51.txt` |
| MT-261-52 | Trình đọc màn hình | VoiceOver Safari macOS, cửa sổ rộng 402; `qa-ho-so-day` | Đi qua `/toi`, `/toi/ho-so`, `/toi/xet-nghiem`, màn soát; ghi lời đọc vào `MT-261-52.txt` | Thẻ hồ sơ đọc cặp "Năm sinh, 1988, Dùng cho …"; radio đọc tên nhóm "Giới tính"; dòng kết quả đọc "Cholesterol toàn phần, Tham chiếu nhỏ hơn hoặc bằng 5,2 mmol/L, Ngoài khoảng tham chiếu, 5,8 mmol/L"; dòng cần soát đọc "Chỉ số 2, cần soát"; biểu tượng không được đọc |
| MT-261-53 | Bàn phím | Máy tính, cỡ 402 | Tab qua `/toi/ho-so` và biểu mẫu nhập tay | Thứ tự theo thứ tự hiển thị; vòng focus luôn thấy; mũi tên đổi lựa chọn radio; tấm trượt giữ focus bên trong cho tới khi đóng |
| MT-261-54 | Chữ có dấu, không tiếng Anh | Mọi màn, phóng 200% | Xem tiêu đề, nhãn, huy hiệu | Không dấu nào bị cắt (ễ, ặ, ỗ, ừ, ợ); không chữ tiếng Anh ngoài tên riêng và thuật ngữ ở §10 đặc tả |

## Tổng hợp

Ghi kết quả từng ca (Đạt / Không đạt, đường dẫn ảnh hoặc `.json`) vào `evidence/results-ui.md`. Ca không
đạt ghi vào `reports/qa-ui-report.md` với bước tái hiện và mục đặc tả bị lệch.
