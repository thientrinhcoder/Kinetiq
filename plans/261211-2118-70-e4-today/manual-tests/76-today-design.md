# Kịch bản kiểm thử tay: thiết kế màn Hôm nay và thẻ khuyến nghị

Đặc tả: [`docs/design/today-screen.md`](../../../docs/design/today-screen.md) (gọi tắt "đặc tả", số mục
như `§2.2` là mục của tệp đó). Tiêu chí chung: [backlog](../../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md)
"Tiêu chí chấp nhận chung". Kịch bản chạy trên **giao diện thật** sau đợt 3 (`fe-wire`), không phải trang
mẫu tĩnh.

## Chuẩn bị

1. HEAD tách rời của `feat/e4-today` sau đợt 3, `pnpm install && pnpm build`.
2. Database `kinetiq_e4_qaui` trên `kinetiq-postgres:5433`, API cổng 4852, web cổng 4853
   (`pnpm --filter @kinetiq/web exec next start -p 4853`). Sao lưu database trước khi seed.
3. Ba tài khoản thành viên (vai trò `member`, không phải Admin để không có banner passkey), seed bằng
   `pnpm --filter @kinetiq/db seed:days -- --email <địa chỉ> --days <N> --seed <hạt giống>` rồi
   `scores:recompute`:
   - `qa-day` 90 ngày (trạng thái Đầy đủ),
   - `qa-tam-tinh` 9 ngày (Tạm tính),
   - `qa-dang-hoc` 5 ngày (Đang học).
4. Trạng thái khó seed (cảnh báo §9, thiếu HRV) chạy thêm bản web mock trên cổng 4854:
   `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`, mở `/?kich-ban=alert`, `?kich-ban=provisional`,
   `?kich-ban=learning`. Ghi rõ trong evidence ca nào chạy bằng mock.
5. Playwright Chromium, `isMobile: true`, `hasTouch: true`, `deviceScaleFactor: 3`, `locale: "vi-VN"`,
   `timezoneId: "Asia/Ho_Chi_Minh"`, giờ giả lập **11/12/2026 07:30** (`page.clock.setFixedTime`).
6. **Mô phỏng safe-area** (Chromium luôn trả `env(safe-area-inset-*) = 0`): sau mỗi lần mở trang chạy
   `page.addStyleTag({ content: ":root{--safe-top:62px;--safe-bottom:34px}" })` ở 402×874 và
   `":root{--safe-top:59px;--safe-bottom:34px}"` ở 430×932.
7. Ảnh lưu ở `plans/261211-2118-70-e4-today/evidence/76/` tên `MT-76-NN-402x874.png` hoặc
   `MT-76-NN-430x932.png` (ảnh màn đầu, không phải cả trang, trừ khi ca ghi `-full`); số đo lưu
   `MT-76-NN.json`. Không chụp cookie, token hay địa chỉ email lên ảnh hoặc log.

Đoạn đo màn đầu dùng chung cho các ca (lưu kết quả vào `.json`):

```js
const nav = document.querySelector('nav[aria-label="Điều hướng chính"]').getBoundingClientRect();
const card = document.querySelector('[data-slot="recommendation"]');
const firstItem = card.querySelector('[data-part="item"]') ?? card.querySelector('[data-part="headline"]');
const rings = document.querySelector('[data-slot="score-row"]').getBoundingClientRect();
({
  navTop: nav.top,
  ringsBottom: rings.bottom,
  badgeBottom: card.querySelector('[data-part="header"]').getBoundingClientRect().bottom,
  firstItemBottom: firstItem.getBoundingClientRect().bottom,
  fits: firstItem.getBoundingClientRect().bottom <= nav.top,
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
});
```

## Ca kiểm

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-76-01 | Thứ tự khối | `qa-day`, 402×874 | Mở `/`, cuộn hết trang, chụp `MT-76-01-402x874-full.png` | Từ trên xuống: bộ chọn ngày (`h1`), hàng "Cập nhật lúc … / Đồng bộ ngay", ba vòng, thẻ "Khuyến nghị hôm nay", "Chỉ số chính" 2×2, "Hoạt động trong ngày", nút "Ghi nhật ký"; mỗi khối có `data-slot` đúng §1; đúng một `h1` |
| MT-76-02 | Màn đầu 402×874 | `qa-day`, 402×874, safe-area 62/34 | Mở `/`, chạy đoạn đo, chụp `MT-76-02-402x874.png` | `fits = true`; ba vòng, badge, headline và dòng đầu (kèm "Strain mục tiêu …") thấy trọn trên thanh đáy; `firstItemBottom` khoảng 556 (sai số ±24 do độ rộng chữ), `navTop` = 776 |
| MT-76-03 | Màn đầu 430×932 | `qa-day`, 430×932, safe-area 59/34 | Như MT-76-02, chụp `MT-76-03-430x932.png` | `fits = true`; `navTop` = 834; `firstItemBottom` khoảng 553 |
| MT-76-04 | Màn đầu ca xấu nhất | Mock `?kich-ban=alert` (có khối cảnh báo); cả hai cỡ | Chạy đoạn đo, chụp `MT-76-04-402x874.png`, `MT-76-04-430x932.png` | Khối cảnh báo, badge, headline, dòng đầu đều trên thanh đáy (`fits = true`) ở cả hai cỡ; ghi `firstItemBottom` |
| MT-76-05 | Không cuộn ngang | `qa-day` và mock `alert`, cả hai cỡ | Đoạn đo; thử vuốt ngang trên trang | `scrollWidth === clientWidth` (402 hoặc 430) ở mọi ca; không phần tử nào tràn mép phải (chụp `MT-76-05-402x874.png`, `MT-76-05-430x932.png`) |
| MT-76-06 | Dynamic Island | `qa-day`, cả hai cỡ, safe-area mô phỏng | Cuộn xuống 300px, chụp `MT-76-06-402x874.png`, `MT-76-06-430x932.png` | Đầu trang dính trên cùng, nền đặc; không chữ hay vòng nào hiện trong 62px (59px) trên cùng; `header.getBoundingClientRect().bottom` = 114 (111) |
| MT-76-07 | Vùng chạm | `qa-day`, 402×874 | Đo `offsetWidth/offsetHeight` của `‹`, `›`, nút đồng bộ, ba liên kết vòng, bốn ô chỉ số, nút Ghi nhật ký, năm mục thanh đáy | Mọi phần tử ≥ 44×44; `‹ ›` đúng 44×44; nút đồng bộ ≥ 176×44; nút Ghi nhật ký cao 48; lưu số đo `MT-76-07.json` |
| MT-76-08 | Tương phản | Mọi ca | Chạy `node docs/design/contrast-check.mjs`; so từng cặp màu dùng trên màn với §8 đặc tả | Báo cáo 0 cặp không đạt; mọi cặp trên màn (kể cả `text` trên `recovery-fair-soft`, `strain` trên `surface`, `text-subtle` trên `bg`) có trong `contrast-report.md`; lưu `MT-76-08.txt` |
| MT-76-09 | Màu không là tín hiệu duy nhất | `qa-day` và mock `alert`, 402×874 | DevTools → Rendering → Emulate vision deficiencies → Achromatopsia; chụp `MT-76-09-402x874.png` | Vẫn đọc được dải ("Hồi phục tốt", "Tối ưu", "Vừa"), badge thẻ, mức cảnh báo ("Lưu ý: …") và Strain buổi tập qua chữ và biểu tượng |
| MT-76-10 | Giảm chuyển động | `qa-day`, 402×874, `page.emulateMedia({ reducedMotion: "reduce" })` | Mở `/`, chụp ngay sau `domcontentloaded` `MT-76-10-402x874.png`; bấm `‹` | Ba cung đã ở giá trị cuối ngay lần chụp đầu; không có xoay, trượt; đổi ngày chỉ mờ dần; `getComputedStyle(arc).animationName` là `none` |
| MT-76-11 | Trạng thái Đầy đủ | `qa-day`, cả hai cỡ | Mở `/`, chụp `MT-76-11-402x874.png`, `MT-76-11-430x932.png` | Ba vòng có số và nhãn dải, không chip; badge Hồi phục khớp dải của vòng Hồi phục; headline một dòng; mỗi dòng có biểu tượng đúng `kind` (§3.3); "Strain mục tiêu 13,5–16,5" dạng dấu phẩy và gạch en |
| MT-76-12 | Trạng thái Tạm tính | `qa-tam-tinh` (9 ngày), cả hai cỡ | Mở `/`, chụp `MT-76-12-…png` | Chip "Tạm tính" (đồng hồ cát) dưới vòng có điểm tạm tính; ô chỉ số không có chip; thẻ khuyến nghị như Đầy đủ |
| MT-76-13 | Trạng thái Đang học | `qa-dang-hoc` (5 đêm có HRV, đêm cuối là ngày đang xem), cả hai cỡ | Mở `/`, chụp `MT-76-13-…png` | n chỉ đếm các đêm **trước** ngày đang xem (formula spec §2.2: ngày đầu có dữ liệu hiện 0/14), nên 5 đêm hiện 4/14. Vòng Hồi phục hiện "4/14 ngày", cung xám, chip "Đang học cơ thể bạn (4/14 ngày)"; badge "Đang học 4/14 ngày"; headline "Chưa đủ dữ liệu để gợi ý"; câu "còn 10 đêm nữa"; ô chỉ số có thanh tiến độ, không có dòng "so với nền" |
| MT-76-14 | `insufficient_data` do thiếu HRV | `qa-day`, đặt HRV ngày 11/12 thành `null` bằng SQL rồi `scores:recompute` (lưu lệnh vào `MT-76-14.txt`); hoặc mock tương ứng | Mở `/`, chụp `MT-76-14-402x874.png` | Vòng Hồi phục `—` kèm chip "Thiếu HRV đêm qua"; badge "Chưa có Hồi phục"; headline "Chưa đủ dữ liệu để gợi ý"; ô HRV `—` (trình đọc: "Chưa có dữ liệu") |
| MT-76-15 | Có cảnh báo §9 | Mock `?kich-ban=alert` (HRV 58 → 52 → 49 ms, dải vàng), cả hai cỡ | Chụp `MT-76-15-…png` | Khối "Lưu ý: HRV thấp 3 ngày liền" nằm trên cùng trong thẻ, nền vàng nhạt, biểu tượng vòng tròn chấm than, mô tả "58 → 52 → 49 ms…"; không có câu "nên đi khám" ở bất cứ đâu |
| MT-76-16 | Ngày cũ và nhãn bộ chọn | `qa-day`, 402×874 | Bấm `‹` ba lần, chụp mỗi lần `MT-76-16a/b/c-402x874.png` | Nhãn lần lượt "Hôm qua, 10/12", "Thứ Tư, 09/12", "Thứ Ba, 08/12"; URL `/?ngay=2026-12-10`, `…-09`, `…-08`; `h2` thẻ đổi thành "Khuyến nghị hôm qua", "Khuyến nghị ngày 09/12"; điểm và hoạt động là của ngày đó |
| MT-76-17 | Nút `›` và quay lại | Tiếp MT-76-16 | Bấm `›` tới hôm nay; bấm nút Quay lại của trình duyệt; mở thẳng `/?ngay=2026-12-20` và `/?ngay=abc` | Ở hôm nay URL là `/`, nhãn "Hôm nay, 11/12", `›` tắt (màu xám, không nhận Tab, tên đọc "Không có ngày sau hôm nay"); Quay lại về ngày trước đó; hai URL sai chuyển về `/` không báo lỗi |
| MT-76-18 | Không có hoạt động | `qa-day`, chọn ngày seed không có buổi tập (hoặc mock), 402×874 | Cuộn tới "Hoạt động trong ngày", chụp `MT-76-18-402x874.png` | Một dòng biểu tượng đồng hồ "Chưa có hoạt động" với câu theo ngày (§4) |
| MT-76-19 | Dòng hoạt động | `qa-day`, 402×874 | Cuộn tới "Hoạt động trong ngày", chụp `MT-76-19-402x874.png` | Mỗi dòng dạng "Chạy bộ" / "06:10 · 45p" / "11,4" + "Strain"; giờ 24h theo giờ Việt Nam; thời lượng `45p`, `1g05p`; Strain một chữ số, dấu phẩy |
| MT-76-20 | Ô chỉ số | `qa-day`, 402×874 | Cuộn tới "Chỉ số chính", chụp `MT-76-20-402x874.png` | Bốn ô theo thứ tự HRV đêm, Nhịp tim nghỉ, Thời lượng ngủ, Số bước; định dạng `58 ms`, `52 bpm`, `7g12p`, `8.432 bước`; chênh `+4 ms so với nền`, dấu trừ `−` (U+2212); bấm ô mở `/chi-so` |
| MT-76-21 | Lỗi tải dữ liệu ngày | `qa-day`, API vẫn chạy; làm `GET /api/today` lỗi mà `GET /api/me` vẫn đạt: `REVOKE SELECT ON daily_metrics FROM kinetiq_app;` trên `kinetiq_e4_qaui` (psql trong container), rồi tải lại `/` | Chụp `MT-76-21-402x874.png`, `MT-76-21-430x932.png`; chạy `GRANT SELECT ON daily_metrics TO kinetiq_app;`, bấm "Thử lại" | Bộ chọn ngày và hàng đồng bộ vẫn hiện; khối "Không tải được dữ liệu" có biểu tượng, câu hướng dẫn và nút "Thử lại" thay cho các khối 3–7; `role="alert"`; sau khi thử lại màn hiện đủ dữ liệu. Nhớ GRANT lại kể cả khi ca hỏng |
| MT-76-21b | Máy chủ không phản hồi | `qa-day`, dừng hẳn API (cổng 4852) rồi tải lại `/` | Chụp `MT-76-21b-402x874.png`; bật lại API, đợi cổng nhận kết nối, bấm "Thử lại" **một lần** | Toàn trang là khối "Chưa kiểm tra được phiên đăng nhập" của bộ chặn tuyến (E1: chưa biết phiên thì không hiện nội dung, kể cả bộ chọn ngày); sau một lần "Thử lại" màn hiện đủ dữ liệu, không còn khối "Không tải được dữ liệu" |
| MT-76-22 | Đang tải | `qa-day`, giả lập mạng chậm (CDP `Network.emulateNetworkConditions` độ trễ 2.000 ms) | Bấm `‹`, chụp trong lúc chờ `MT-76-22-402x874.png` | Khung xương đúng bố cục (ba vòng tròn 104px, khối thẻ, lưới 2×2, khối danh sách); vùng có `aria-busy="true"` và chữ ẩn "Đang tải dữ liệu …"; khi dữ liệu về, đỉnh thẻ khuyến nghị lệch không quá 24px so với khung |
| MT-76-23 | Trình đọc màn hình | `qa-day` và mock `alert`, VoiceOver trên Safari macOS (cỡ cửa sổ 402) | Đi lần lượt bằng VO + mũi tên qua cả màn; ghi lời đọc vào `MT-76-23.txt` | Vòng đọc "Hồi phục 72%, hồi phục tốt. Xem giải thích."; dòng khuyến nghị đọc tên nhóm trước ("Tập luyện: …"); Strain mục tiêu đọc "từ … đến …"; cảnh báo đọc chuỗi "58, rồi 52, rồi 49 mi-li-giây"; dòng hoạt động đọc "Chạy bộ, bắt đầu 06:10, 45 phút, Strain 11,4."; biểu tượng không được đọc |
| MT-76-24 | Bàn phím | `qa-day`, máy tính, cỡ 402 | Nhấn Tab từ đầu trang tới cuối | Thứ tự: `‹`, (`›` khi không ở hôm nay), Đồng bộ ngay, ba vòng, bốn ô chỉ số, Ghi nhật ký, năm mục thanh đáy; vòng focus luôn thấy được |
| MT-76-25 | Không có bộ chọn thành viên | `qa-day` (member), tài khoản Admin, tài khoản chưa có gia đình | Mở `/` với từng tài khoản, chụp `MT-76-25-402x874.png` cho member | Đầu trang chỉ có chữ "Kinetiq"; không có ảnh đại diện hay bộ chọn thành viên với bất kỳ tài khoản nào |
| MT-76-26 | Chữ có dấu | `qa-day`, cả hai cỡ, phóng ảnh 200% | Xem headline, `h2`, chip, dòng khuyến nghị | Không dấu nào (ễ, ặ, ỗ, ừ) bị cắt hay chạm dòng trên; không có chữ tiếng Anh trên màn ngoài "Strain", "HRV", "bpm", "ms" |

## Tổng hợp

Ghi kết quả từng ca (Đạt / Không đạt, đường dẫn ảnh hoặc `.json`) vào `evidence/results-ui.md`. Ca
không đạt ghi vào `reports/qa-ui-report.md` với bước tái hiện và mục đặc tả bị lệch.
