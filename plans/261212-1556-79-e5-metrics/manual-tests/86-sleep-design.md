# Manual test #86: thiết kế màn Giấc ngủ và cột giai đoạn ngủ

Đặc tả: [`docs/design/metrics-sleep.md`](../../../docs/design/metrics-sleep.md) (gọi tắt "đặc tả", `§2.1` là mục
của tệp đó); biểu đồ [`charts.md`](../../../docs/design/charts.md); tương phản
[`contrast-report.md`](../../../docs/design/contrast-report.md). Tiêu chí chung DS/FE của
[backlog](../../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md) "Tiêu chí chấp nhận chung".
AC story: **ca mẫu 23:30–06:10; chạm đoạn hiện `Sâu · 1g05p`** (gói Personal không có hypnogram theo phút nên
"đoạn" là cột giai đoạn, quyết định plan 12/12/2026).

MT-86-01 chạy ngay trên nhánh `feat/e5-ds-screens-a`. Các ca còn lại chạy trên màn thật sau khi luồng
`fe-sleep-strain` dựng `/chi-so/giac-ngu` và đợt 3 đã merge vào `feat/e5-metrics`.

## Chuẩn bị (dùng chung cho MT-86, MT-90, MT-96)

1. HEAD tách rời của `feat/e5-metrics` sau đợt 3. Ở gốc worktree QA: `pnpm install --frozen-lockfile && pnpm build`.
2. **Lượt mock** (mọi ca ghi "mock"): fixture `@kinetiq/contracts/fixtures`, ngày fixture **01/12/2026**, không
   cần database. Web bản build, nguồn dữ liệu mặc định là mock (`NEXT_PUBLIC_KINETIQ_DATA_SOURCE` để trống):
   `pnpm --filter @kinetiq/web exec next start -p 4955`. Kịch bản đổi bằng `?kich-ban=` (`learning`, `no-data`,
   `cirqa-only`; trống là đầy đủ). Mock chỉ trả màn đầy đủ cho đúng ngày `2026-12-01`; ngày khác trả ca không có
   dữ liệu.
3. **Lượt api** (mọi ca ghi "api"): database `kinetiq_e5_qaui` trên `kinetiq-postgres:5433`, API cổng **4954**,
   web cổng **4955** dựng lại với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`. Dừng web lượt mock trước khi chạy lượt
   api (cùng cổng; gặp "address in use" thì `lsof -i :4955`, chỉ dừng tiến trình do mình khởi động). Sao lưu
   database trước khi seed hoặc sửa SQL: `docker exec kinetiq-postgres pg_dump -U postgres -Fc kinetiq_e5_qaui >
   $MT/kinetiq_e5_qaui.before.dump`.
4. Tài khoản thử (vai trò `member`) tạo như [MT-72](../../261211-2118-70-e4-today/manual-tests/72-today-api.md):
   mật khẩu sinh vào tệp tạm quyền 600 ngoài repo (`umask 077; MT=$(mktemp -d)`), không ghi vào tệp commit,
   không in. Seed:
   - `qa-day`: `pnpm --filter @kinetiq/db seed:days -- --email <địa chỉ qa-day> --days 90 --seed 7 --end 2026-12-11`,
     rồi `pnpm --filter @kinetiq/worker scores:recompute` (nếu seed chạy `--no-recompute`) và
     `derived:recompute` theo phase-04;
   - `qa-dang-hoc`: như trên, `--days 5 --seed 11`.
5. Playwright Chromium, `isMobile: true`, `hasTouch: true`, `deviceScaleFactor: 3`, `locale: "vi-VN"`,
   `timezoneId: "Asia/Ho_Chi_Minh"`, giờ cố định **12/12/2026 14:20** (`page.clock.setFixedTime`). Hai cỡ 402×874
   và 430×932. Sau mỗi lần mở trang chèn safe-area như E4: `:root{--safe-top:62px;--safe-bottom:34px}` (402) và
   `:root{--safe-top:59px;--safe-bottom:34px}` (430).
6. Ảnh lưu `plans/261212-1556-79-e5-metrics/evidence/86/MT-86-NN-402x874.png` và `…-430x932.png` (màn đầu, trừ
   ca ghi `-full` là cả trang); số đo `MT-86-NN.json`; lệnh, log, lời đọc `MT-86-NN.txt`. Không chụp email,
   cookie, token lên ảnh hoặc log. Dừng web và API khi xong, ghi PID và cổng vào `MT-86-00.txt`.

Đoạn đo dùng chung (chạy trong trang, lưu vào `.json`; `FOLD` là bộ chọn phần tử mốc của từng màn):

```js
const FOLD = '[data-chart="sleep-stages"] button';           // MT-90: '[data-slot="activities"] li:nth-of-type(2)'
const nav = document.querySelector('nav[aria-label="Điều hướng chính"]').getBoundingClientRect();
const box = (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
const fold = [...document.querySelectorAll(FOLD)].map((el) => el.getBoundingClientRect().bottom);
({
  navTop: Math.round(nav.top),
  foldBottom: Math.round(Math.max(...fold)),
  fits: Math.max(...fold) <= nav.top,
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  slots: [...document.querySelectorAll("main [data-slot]")].map((el) => ({ slot: el.dataset.slot, ...box(el) })),
  h1Count: document.querySelectorAll("h1").length,
  smallTargets: [...document.querySelectorAll('main a, main button, main [role="slider"], main [role="radio"]')]
    .map((el) => ({ label: el.getAttribute("aria-label") ?? el.textContent.trim().slice(0, 40), ...box(el) }))
    .filter((t) => t.w < 44 || t.h < 44),
  svgNotHidden: [...document.querySelectorAll("main svg")].filter((s) => !s.closest('[aria-hidden="true"]') && s.getAttribute("aria-hidden") !== "true").length,
});
```

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-86-01 | Đặc tả đủ phần | Nhánh `feat/e5-ds-screens-a`, `docs/design/metrics-sleep.md` | Đọc mục 1–7 | Có: route và `?ngay=`, `?khoang=` (mặc định, sai dạng); thứ tự khối có `data-slot`; tên thành phần trùng charts.md (`Cột giai đoạn ngủ`, `Bộ chọn khoảng`, `Biểu đồ xu hướng`); chữ tiếng Việt cho mọi nhãn; trạng thái đầy đủ, đang học, `Không có dữ liệu`, `Thiết bị không hỗ trợ`, lỗi, đang tải; ánh xạ đủ 40 mã màn `sleep` (so với `metric-dictionary.md` §4, mỗi mã một dòng ở §2.6); phép tính màn đầu 402×874 và 430×932; câu đọc; ca mẫu `23:30 → 06:10`, `Sâu · 1g05p` |
| MT-86-02 | Thứ tự khối | Mock, `/chi-so/giac-ngu?ngay=2026-12-01`, 402×874 | Cuộn hết trang, chụp `MT-86-02-402x874-full.png`; chạy đoạn đo | Từ trên xuống `data-slot`: `back`, `title`, `summary`, `stages`, `tonight`, `naps`, `trends`, `details`; đúng một `h1` `Giấc ngủ`; liên kết `Chỉ số`; nhãn ngày `Thứ Ba, 01/12` |
| MT-86-03 | Màn đầu 402×874 | Như MT-86-02, safe-area 62/34 | Đoạn đo (`FOLD` cột giai đoạn), chụp `MT-86-03-402x874.png` | `fits = true`; `navTop` = 776; `foldBottom` khoảng 738 (±24 do độ rộng chữ); thẻ tóm tắt, bốn cột và tên cột thấy trọn |
| MT-86-04 | Màn đầu 430×932 | Như trên, 430×932, safe-area 59/34 | Như MT-86-03, chụp `MT-86-04-430x932.png` | `fits = true`; `navTop` = 834; `foldBottom` khoảng 735 |
| MT-86-05 | **AC: ca mẫu và chạm giai đoạn** | Mock `?ngay=2026-12-01` (`sleepScreenFullFixture`), cả hai cỡ | Chụp trước khi chạm; chạm cột `Sâu`, chụp `MT-86-05-402x874.png`, `…-430x932.png`; chạm lại cột `Sâu`; chạm cột `REM` | Dòng khung ngủ **`23:30 → 06:10 · Trên giường 6g40p`**; mặc định `Ngủ 6g12p · Thức 28p`; sau chạm Sâu dòng đọc số **`Sâu · 1g05p`**, cột có viền 2px, `aria-pressed="true"` trên đúng một nút; chạm lại về `Ngủ 6g12p · Thức 28p`; chạm REM → `REM · 1g37p` |
| MT-86-06 | Chữ thẻ tóm tắt và cột | Như MT-86-05 | Đọc ảnh | Vòng `84`, nhãn `Đủ` có biểu tượng; `Cập nhật lúc 14:02`; ô `Tổng thời gian ngủ 6g12p` + `−42p so với nền` (dấu `−` U+2212), `Nhu cầu ngủ 7g30p`, `Nợ ngủ 25p`, `Hiệu quả giấc ngủ 93%`; số trên cột `1g05p`, `3g30p`, `1g37p`, `28p`; dưới cột `Sâu 18%`, `Nông 56%`, `REM 26%`, `Thức`; ghi chú `Gói Garmin Personal không có giai đoạn ngủ theo phút, nên Kinetiq hiện tổng thời lượng từng giai đoạn.` |
| MT-86-07 | Tối nay, ngủ trưa | Như MT-86-05, cuộn tới khối 5–6 | Chụp `MT-86-07-…png` | `h3` `Tối 01/12`; `Nên đi ngủ lúc` + `22:30`; `Garmin gợi ý 22:00–23:00 · Nhu cầu ngủ đêm nay (Garmin) 7g50p`; `Ngủ trưa` `25p`, dòng `12:40–13:05 · 25p` |
| MT-86-08 | Xu hướng và bộ chọn | Mock `?ngay=2026-12-01`, 402×874 | Cuộn tới `Xu hướng`, chụp `MT-86-08-402x874-full.png`; bấm `90 ngày`; bấm `‹`; bấm Quay lại của trình duyệt | Sáu thẻ đúng thứ tự `Giấc ngủ`, `Tổng thời gian ngủ`, `Nợ ngủ`, `Giờ đi ngủ`, `Nhịp thở khi ngủ`, `SpO2 khi ngủ`; một bộ chọn, `30 ngày` chọn sẵn; mock không có fixture xu hướng các mã này nên thẻ hiện `Chưa có dữ liệu trong 30 ngày` cùng chiều cao thẻ đầy đủ; bấm `90 ngày` → URL có `khoang=90`, mọi thẻ đổi `Chưa có dữ liệu trong 90 ngày`; `‹` → URL `?ngay=2026-11-30&khoang=90`; Quay lại về `2026-12-01` (không đi qua từng khoảng); cuộn qua thẻ thứ ba thì bộ chọn khoảng dính ngay dưới đầu trang (đỉnh = 114 ở 402 với safe-area 62), nền `bg` che nội dung cuộn dưới, cuộn hết mục Xu hướng thì nhả |
| MT-86-09 | Xu hướng có số, dải nền | Api, `qa-day`, `/chi-so/giac-ngu?ngay=2026-12-11`, cả hai cỡ | Chụp thẻ `Tổng thời gian ngủ` và `Nhịp thở khi ngủ` (`locator.screenshot()`) `MT-86-09a/b-…png` | Cột màu `sleep`, nhãn trục `6g` `7g` `8g`; dải nền đặc, mép nét đứt; chú giải `Nền của bạn …–…` theo dạng `6g26p–7g22p`; nhịp thở là đường `text`, chú giải dạng `13,4–14,6 nhịp thở/phút`; ngày seed thiếu thì đường đứt, không nối |
| MT-86-10 | Chi tiết, không hỗ trợ | Mock `?ngay=2026-12-01`, 402×874 | Cuộn tới `Chi tiết đêm qua`, chụp `MT-86-10-402x874-full.png` | Bốn nhóm đúng thứ tự `Thời gian ngủ`, `Cơ thể khi ngủ`, `Số của Garmin để đối chiếu`, `Garmin không cung cấp`; `Nhịp thở khi ngủ 14,2 nhịp thở/phút` + `+0,2 nhịp thở/phút so với nền`; `Mức gián đoạn hô hấp Không có`; `Độ khớp nhịp sinh học Khớp nhịp sinh học`; `Khung ngủ tối ưu theo nhịp sinh học 23:40–07:00`; dòng **`Giai đoạn ngủ theo phút` · `Thiết bị không hỗ trợ`** có biểu tượng vòng gạch; không chữ thô `NONE`, `ALIGNED` |
| MT-86-11 | Đang học | Mock `?ngay=2026-12-01&kich-ban=learning`, cả hai cỡ | Chụp `MT-86-11-…png`; chạy đoạn đo | Vòng `5/14` cung xám + chip `Đang học cơ thể bạn (5/14 ngày)`; `Tổng thời gian ngủ 6g05p` không dòng so với nền; `Nợ ngủ —`; cột giai đoạn vẫn đầy đủ, không chip; `Cập nhật lúc 07:15`; `fits = true`, `foldBottom` ≤ 750 (402) |
| MT-86-12 | Không có dữ liệu | Mock `?ngay=2026-12-01&kich-ban=no-data` và `?ngay=2026-11-20` (ca trống), cả hai cỡ | Chụp `MT-86-12a/b-…png`, cuộn hết `-full` | Vòng `—`, bốn ô `—` (đọc `Không có dữ liệu`); khối giai đoạn `Chưa có giấc ngủ đêm qua` + `Đeo đồng hồ khi ngủ rồi đồng bộ Garmin.`, cao bằng ca đầy đủ (340, lệch ≤ 1px); `Chưa tính được giờ nên đi ngủ`; khối giấc ngủ trưa `Không có dữ liệu` (câu `Không có giấc ngủ trưa trong ngày này.` chỉ hiện khi giấc ngủ trưa `ok` mà không có lần nào, xem MT-86-13); nhóm chi tiết gộp thành một dòng `… · Không có dữ liệu`; nhóm `Garmin không cung cấp` vẫn có dòng `Thiết bị không hỗ trợ`; không chỗ nào hiện `0` thay cho thiếu |
| MT-86-13 | Lỗi | Api, `qa-day`; dừng tiến trình API do mình chạy | Mở `/chi-so/giac-ngu`, chụp `MT-86-13-402x874.png`; chạy lại API, bấm `Thử lại` | Khối 1–2 vẫn hiện; khối còn lại là `Không tải được dữ liệu` + mô tả + nút `Thử lại`; sau khi API chạy lại, bấm `Thử lại` hiện dữ liệu |
| MT-86-14 | Đang tải | Api, `qa-day`, Playwright CPU chậm 4×, mạng `Slow 3G` | Bấm `‹`, chụp ngay `MT-86-14-402x874.png` | Khung xương giữ chiều cao từng khối (tóm tắt 212, giai đoạn 340); `role="status"` `aria-busy="true"` với chữ ẩn `Đang tải Giấc ngủ…`; khối 1–2 không nhảy |
| MT-86-15 | URL | Mock, 402×874 | Mở `?ngay=2026-12-20`, `?ngay=abc`, `?ngay=2026-12-01&khoang=45`, `?khoang=7`; ở `?ngay=2026-12-12` bấm `›` | Hai URL ngày sai chuyển về `/chi-so/giac-ngu` (giữ `khoang` nếu có), nhãn `Hôm nay, 12/12`, không báo lỗi; `khoang=45` hiện `30 ngày` đang chọn; `khoang=7` hiện `7 ngày`; ở hôm nay `›` tắt, tên đọc `Không có ngày sau hôm nay` |
| MT-86-16 | Không cuộn ngang, Dynamic Island | Mock đầy đủ và `no-data`, cả hai cỡ | Đoạn đo; vuốt ngang trên trang và trong vùng vẽ; cuộn 300px, chụp `MT-86-16-…png` | `scrollWidth === clientWidth` (402, 430); không khối nào rộng quá 370 (398); vuốt ngang trong vùng vẽ chỉ đổi điểm chọn; đầu trang dính, không chữ nào hiện trong 62 (59) px trên cùng |
| MT-86-17 | Vùng chạm | Mock đầy đủ, 402×874 | Đoạn đo, lưu `MT-86-17.json` | `smallTargets` rỗng; `‹ ›` 44×44; liên kết `Chỉ số` cao ≥ 44; cột giai đoạn ≥ 75×176; đoạn bộ chọn ≥ 123×44; vùng vẽ xu hướng ≥ 290×144 |
| MT-86-18 | Tương phản | Mọi ca | `node docs/design/contrast-check.mjs > MT-86-18.txt; echo "exit=$?" >> MT-86-18.txt`; so từng cặp màu thấy trên màn với `contrast-report.md` | `exit=0`, 0 cặp không đạt; mọi cặp dùng trên màn (`sleep` trên `surface`, `text-subtle` trên `surface`, `text-muted` trên `surface`, nét `text` trên `chart-baseline`, `unmeasured` trên `surface`) có trong báo cáo |
| MT-86-19 | Màu không là tín hiệu duy nhất | Mock đầy đủ, 402×874 | DevTools → Rendering → Achromatopsia; chụp `MT-86-19-402x874-full.png` | Vẫn đọc được dải (`Đủ` + biểu tượng), giai đoạn (tên dưới cột), cột đang chọn (viền), dải nền (mép nét đứt + chú giải), dòng không hỗ trợ (chữ) |
| MT-86-20 | Trình đọc màn hình | VoiceOver trên Safari macOS cửa sổ rộng 402, mock đầy đủ | Đi qua màn bằng VO + mũi tên; Tab vào cột giai đoạn; ghi lời đọc `MT-86-20.txt`; chạy đoạn đo | `svgNotHidden = 0`; đọc `Giấc ngủ 84 trên 100, mức Đủ.`; `Tổng thời gian ngủ, 6 giờ 12 phút, giảm 42 phút so với nền`; biểu đồ đọc `Giai đoạn ngủ đêm 30/11 tới 01/12, từ 23:30 tới 06:10. Ngủ 6 giờ 12 phút: Sâu 1 giờ 5 phút, Nông 3 giờ 30 phút, REM 1 giờ 37 phút. Thức 28 phút.`; nút `Sâu, 1 giờ 5 phút, 18 phần trăm thời gian ngủ`, trạng thái nhấn được đọc; `Giai đoạn ngủ theo phút: thiết bị không hỗ trợ.`; không đánh vần `ms`, `g`, `p` |
| MT-86-21 | Giảm chuyển động | Mock đầy đủ, `page.emulateMedia({ reducedMotion: "reduce" })`, 402×874 | Mở trang, chụp ngay sau `domcontentloaded` `MT-86-21-402x874.png`; chạm cột; đổi khoảng | Vòng ở giá trị cuối ngay lần chụp đầu (`animationName` `none`); không cột mọc, không trượt; đổi khoảng chỉ mờ dần |
| MT-86-22 | Định dạng, chữ có dấu | Ảnh MT-86-05…12, phóng 200% | Đọc mọi số và chữ | `6g12p`, `1g05p`, `28p`, `23:30`, `93%`, `14,2 nhịp thở/phút`, `+0,2`, `−42p`, `22:00–23:00` (gạch en); không `AM/PM`, `14.2`, `6h12m`; không dấu nào (`ủ`, `ứ`, `ặ`, `ễ`) bị cắt hay chạm dòng trên; chip xuống dòng thay vì cắt; không chữ tiếng Anh ngoài `REM`, `SpO2`, `Sleep Score (Garmin)`, `Garmin` |

## Tổng hợp

Ghi Đạt / Không đạt từng ca và đường dẫn evidence vào `evidence/results-ui.md`. Ca không đạt ghi vào
`reports/qa-ui-report.md` kèm bước tái hiện và mục đặc tả bị lệch; lỗi đặc tả giao lại `ds-screens-a`, lỗi dựng
giao lại `fe-sleep-strain`.
