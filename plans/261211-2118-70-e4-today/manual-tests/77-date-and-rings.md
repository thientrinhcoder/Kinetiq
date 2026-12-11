# Kịch bản kiểm thử tay: bộ chọn ngày và ba vòng điểm

Đặc tả: [`docs/design/today-screen.md`](../../../docs/design/today-screen.md) §1, §2, §5, §7, §8.
Hai đường chạy: chế độ mock (fixture `@kinetiq/contracts`, ca MT-77-01 đến MT-77-15) và API thật
(mục "Đường API thật" bên dưới, ca MT-77-16 đến MT-77-19). Trang chủ nay ghép đủ thẻ khuyến nghị, ô chỉ số,
hoạt động và nút Ghi nhật ký; báo cáo [fe-wire-report.md](../reports/fe-wire-report.md).

## Chuẩn bị

1. `pnpm install`, rồi `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p 4832`
   (kiểm cổng trống bằng `lsof -i :4832`; xong thì dừng tiến trình đã mở).
2. Chromium, `mobile: true`, `deviceScaleFactor: 2` hoặc 3, múi giờ `Asia/Ho_Chi_Minh`, **hôm nay là Thứ Sáu
   11/12/2026** (đồng hồ máy chạy đúng ngày này, hoặc giả lập; trang đọc ngày từ `Date.now()` của máy chủ).
3. Mở `/dang-nhap` một lần rồi đặt phiên giả:
   `localStorage.setItem('kinetiq.mockAuth', JSON.stringify({sessionEmail:'admin@kinetiq.local',attempts:{}}))`.
   (Tài khoản Admin có thể hiện banner passkey ở giữa hàng đồng bộ và ba vòng; banner này nằm ngoài phép tính
   màn đầu.)
4. Mô phỏng safe-area: sau khi mở trang chèn `:root{--safe-top:62px;--safe-bottom:34px}` (402×874) hoặc
   `59px`/`34px` (430×932).
5. Ảnh lưu ở `evidence/77/` tên `MT-77-NN-402x874.png`, `MT-77-NN-430x932.png`. Ảnh dev đã có ở
   `evidence/77/dev-*.png` và số đo `dev-measurements.json`.

Đoạn đo dùng chung:

```js
const rows = document.querySelector('[data-slot="score-row"]').getBoundingClientRect();
({
  h1: [...document.querySelectorAll('h1')].map((h) => h.textContent),
  ringsTop: rows.top, ringsBottom: rows.bottom,
  links: [...document.querySelectorAll('[data-slot="score-row"] a')].map((a) => [a.getAttribute('href'), a.offsetWidth, a.offsetHeight]),
  stepper: [...document.querySelectorAll('[data-slot="date-stepper"] a, [data-slot="date-stepper"] button')]
    .map((b) => [b.tagName, b.offsetWidth, b.offsetHeight, b.disabled, b.getAttribute('aria-label')]),
  scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth,
});
```

## Đường API thật

Dùng cho MT-77-16 đến MT-77-19, MT-78-11 đến MT-78-14. Cổng API **4823**, web **4834**, database
`kinetiq_e4_wire` trên `kinetiq-postgres` (127.0.0.1:5433). Cách tạo database, tài khoản, seed 90 ngày và chạy
API giống hệt [72-today-api.md](72-today-api.md) "Chuẩn bị" (đổi `DBNAME` thành `kinetiq_e4_wire`, `API` thành
`http://localhost:4823`; `KINETIQ_WEB_ORIGIN=http://localhost:4834` trong `apps/api/.env` để đăng nhập từ trình
duyệt qua được kiểm tra nguồn gốc). Mật khẩu chỉ ở tệp tạm quyền 600 ngoài repo, không in.

```sh
pnpm --filter @kinetiq/db seed:days -- --email "$MEMBER_A_EMAIL" --days 90 --seed 7 --end 2026-12-11
# web: bản production (lệnh build do người có quyền chạy; rewrite /api ghi lúc build nên phải đặt KINETIQ_API_URL lúc build)
NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://localhost:4823 pnpm --filter @kinetiq/web build
KINETIQ_API_URL=http://localhost:4823 pnpm --filter @kinetiq/web start -p 4834
# hoặc để xem nhanh: NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://localhost:4823 pnpm --filter @kinetiq/web exec next dev -p 4834
```

Đăng nhập bằng `$MEMBER_A_EMAIL` / `$MEMBER_A_PW` ở `http://localhost:4834/dang-nhap` (hoặc đặt cookie phiên từ
jar `curl` vào trình duyệt). Ngày xem là `2026-12-11`; số kỳ vọng của ngày trước `--end` lấy từ
72-today-api.md (ví dụ `2026-11-20`: Hồi phục `20`, Giấc ngủ `83`, Strain `11,4`). Trang `/thu-hom-nay`
(mẫu cố định, không cần đăng nhập) dùng cho trạng thái khó dựng bằng dữ liệu thật.

## Ca kiểm

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-77-01 | Thứ tự khối và `h1` | Mock `/?kich-ban=ready`, 402×874 | Mở, chạy đoạn đo | Từ trên xuống: `date-stepper`, `sync`, `score-row`; đúng một `h1` = `Hôm nay, 11/12`; ba vòng đặt thẳng trên nền (không `Card`); tiếp theo là các vùng `recommendation`, `metrics`, `activities`, `journal` theo đúng thứ tự (không còn vùng ẩn) |
| MT-77-02 | Nhãn ngày | `/?ngay=2026-12-10`, `/?ngay=2026-12-09`, `/?ngay=2025-12-31` | Mở từng URL | `h1` lần lượt `Hôm qua, 10/12`, `Thứ Tư, 09/12`, `Thứ Tư, 31/12/2025` (thứ đúng theo lịch) |
| MT-77-03 | `›` tắt ở hôm nay | `/` | Đo `stepper`; bấm Tab từ đầu trang | `›` là `BUTTON` `disabled`, 44×44, `aria-label` `Không có ngày sau hôm nay`, không nhận Tab; `‹` là liên kết 44×44, `aria-label` `Xem ngày trước, Thứ Năm 10/12` |
| MT-77-04 | Đổi ngày bằng `‹ ›` | `/` | Bấm `‹` hai lần, rồi `›` hai lần, rồi Quay lại của trình duyệt | URL lần lượt `/?ngay=2026-12-10`, `/?ngay=2026-12-09`, `/?ngay=2026-12-10`, `/`; ở 10/12 `›` là liên kết `Xem ngày sau, Thứ Sáu 11/12` tới `/`; Quay lại về ngày trước đó; liên kết ba vòng đổi theo ngày |
| MT-77-05 | `?ngay=` không hợp lệ | URL: `/?ngay=2026-12-12` (tương lai), `/?ngay=abc`, `/?ngay=2026-02-30`, `/?ngay=2026-12-11&ngay=2026-12-10` | Mở từng URL | Mọi ca chuyển về `/` và hiện `Hôm nay, 11/12`; `?ngay=2026-12-12&kich-ban=alert` về `/?kich-ban=alert` |
| MT-77-06 | Liên kết giải thích | `/?ngay=2026-12-09` | Đo `links`; bấm vòng Giấc ngủ | `href` là `/diem/2026-12-09/hoi-phuc`, `/giac-ngu`, `/strain`; mỗi liên kết ≥ 44×44 (402: 115×154); bấm mở màn giải thích đúng điểm và ngày; lời đọc của liên kết kết thúc `Xem giải thích.` |
| MT-77-07 | Trạng thái Đủ | `/?kich-ban=ready` | Chụp 402×874 và 430×932 | `72` `Hồi phục tốt`, `84` `Đủ`, `12,4` `Vừa`; không chip; cột cao 154; đỉnh ba vòng ở y = 234 (402) / 231 (430) |
| MT-77-08 | Trạng thái Tạm tính | `/?kich-ban=provisional` | Chụp hai cỡ | Chip `Tạm tính` chỉ dưới vòng Hồi phục (`58`, `Hồi phục vừa`); cột cao 182 |
| MT-77-09 | Trạng thái Đang học | `/?kich-ban=learning` (dữ liệu mẫu, bản build chế độ mock; trên API thật dùng MT-76-13, nơi n không tính đêm của ngày đang xem) | Chụp hai cỡ | Vòng Hồi phục `5/14 ngày`, cung xám, chip `Đang học cơ thể bạn (5/14 ngày)`; Giấc ngủ `68` `Thiếu`, Strain `8,7` `Nhẹ`; cột cao 190 |
| MT-77-10 | Cảnh báo | `/?kich-ban=alert` | Chụp hai cỡ | `49` `Hồi phục vừa`, `71` `Đủ`, `6,8` `Nhẹ`; không chip (khối cảnh báo thuộc thẻ khuyến nghị, đợt sau) |
| MT-77-11 | Biên Hồi phục | `/thu-diem-dai` (mẫu `0, 33, 34, 66, 67, 100, 66.5`) và `/thu-diem` | Đọc nhãn và màu từng mẫu | `0`, `33`: `Cần nghỉ ngơi` đỏ; `34`, `66`: `Hồi phục vừa` vàng; `67`, `100`: `Hồi phục tốt` xanh; `66,5` hiện `67` và xanh. Hàng ba vòng dùng đúng `scoreBand` và `ScoreRing` của trang này |
| MT-77-12 | Biên Giấc ngủ, Strain | `/thu-diem-dai` | Đọc nhãn từng mẫu | Giấc ngủ: `69` `Thiếu`, `70` `Đủ`, `84` `Đủ`, `85` `Tối ưu`. Strain: `5,9` `Ít vận động`, `6,0` `Nhẹ`, `9,9` `Nhẹ`, `10,0` `Vừa`, `13,9` `Vừa`, `14,0` `Cao`, `17,9` `Cao`, `18,0` `Rất cao` |
| MT-77-13 | Không cuộn ngang | Cả bốn kịch bản, `/?ngay=2026-12-09`, hai cỡ | Đoạn đo | `scrollWidth === clientWidth` (402 hoặc 430); nhãn dài nhất `Chủ Nhật, 28/12/2025` (`?ngay=2025-12-28`) không làm tràn |
| MT-77-14 | Màn đầu | Mỗi kịch bản, safe-area mô phỏng | Đo `ringsBottom` | 402: Đủ 388, Tạm tính 416, Đang học 424 (đều nhỏ hơn 776); 430: 385, 413, 421 (nhỏ hơn 834); đáy dòng đầu của thẻ khuyến nghị: Đủ 556, Tạm tính 584, Đang học 572 (402), cũng nhỏ hơn 776 |
| MT-77-15 | Trình đọc màn hình | `/` | VoiceOver hoặc đọc cây truy cập | Mỗi vòng đọc ví dụ `Hồi phục 72%, hồi phục tốt. Xem giải thích.`; có `h2` ẩn `Điểm trong ngày`; `‹` đọc `Xem ngày trước, Thứ Năm 10/12` |
| MT-77-16 | Đọc API thật theo ngày | Đường API thật; người A | Mở `/`, rồi `/?ngay=2026-11-20` | `h1` `Thứ Sáu, 20/11`; ba vòng `20` `Cần nghỉ ngơi`, `83` `Đủ`, `11,4` `Vừa` khớp `GET /api/today?date=2026-11-20`; thẻ có `h2` `Khuyến nghị ngày 20/11`; mỗi ngày một số khác nhau (khác fixture mock) |
| MT-77-17 | Chuyển cookie ở server | Đường API thật | Mở `/` với phiên hợp lệ; xem nhật ký API | Yêu cầu `GET /api/today?date=…` từ máy chủ web tới 200 (không 401); cùng phiên mở `/?ngay=…` đổi dữ liệu |
| MT-77-18 | 401 về đăng nhập | Đường API thật | (a) Mở tab mới với cookie phiên sai hoặc không có cookie, vào `/?ngay=2026-11-20`. (b) Đang đăng nhập và đang xem `/`, xoá phiên ở máy chủ (`DELETE FROM sessions WHERE user_id = …` trên database QA), rồi bấm `‹` | (a) Chuyển tới `/dang-nhap?tiep=%2F%3Fngay%3D2026-11-20`, **không** có `ly-do` (E1: lần đầu mở không phân biệt được phiên hết hạn với chưa đăng nhập). (b) Chuyển tới `/dang-nhap?tiep=…&ly-do=het-phien`, trang đăng nhập hiện thông báo hết phiên. Cả hai: không hiện khối lỗi; đăng nhập xong quay lại đúng ngày |
| MT-77-19 | API lỗi | Đường API thật | Làm `GET /api/today` lỗi như MT-76-21 (`REVOKE SELECT ON daily_metrics FROM kinetiq_app;`), tải lại `/`; dừng hẳn API là ca MT-76-21b | `h1` và bộ chọn ngày vẫn hiện, nút `Đồng bộ ngay` vẫn có; thay các khối 3–7 là `Không tải được dữ liệu` (`role="alert"`) và nút `Thử lại`; `GRANT` lại rồi bấm `Thử lại` thì màn hiện dữ liệu không cần tải lại tay |
| MT-77-20 | Đồng bộ rồi làm mới | Đường API thật, Garmin chưa nối (`sync` trả lỗi nguồn) hoặc mock `?kich-ban=sync-running` | Bấm `Đồng bộ ngay` | Mock: sau 4 giây nút về `Đồng bộ ngay`, dòng `Cập nhật lúc` đổi, dữ liệu màn tải lại (`router.refresh`) không mất vị trí cuộn; API thật không nối Garmin: hiện khối lỗi nguồn, dữ liệu cũ giữ nguyên |

## Ghi chú cho QA

- Biên ở MT-77-11 và MT-77-12 chạy qua trang thử vì fixture mock chỉ có bốn bộ điểm cố định; trang chủ và
  trang thử dùng cùng `scoreBand`.
- Chế độ mock bỏ qua `?ngay=` (fixture cố định); chỉ API thật mới đổi điểm theo ngày (MT-77-16).
- `ringLabel` và trạng thái từ `calibration` có test case `it.todo` ở `apps/web/src/lib/today/`.
