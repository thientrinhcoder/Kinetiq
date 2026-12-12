# Manual test #106: thiết kế biểu đồ dùng chung

Đặc tả: [`docs/design/charts.md`](../../../docs/design/charts.md) (gọi tắt "đặc tả", `§4.5` là mục của tệp
đó). Token: `apps/web/src/styles/tokens.css`; tương phản: [`contrast-report.md`](../../../docs/design/contrast-report.md).
Tiêu chí chung: [backlog](../../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md) "Tiêu chí
chấp nhận chung". AC story: vòng điểm, biểu đồ xu hướng, đường cong trong ngày, bộ chọn 7/30/90 có biến
thể trống, đang học, thiếu dữ liệu.

Ca MT-106-01 tới MT-106-03 chạy ngay trên nhánh `feat/e5-ds-charts`. Các ca còn lại cần trang mẫu
`/thu-bieu-do` do luồng `fe-charts` dựng (đặc tả §11), chạy sau khi đợt 2 đã merge vào `feat/e5-metrics`.

## Chuẩn bị

1. HEAD tách rời của `feat/e5-metrics` sau đợt 2 (hoặc nhánh `feat/e5-ds-charts` cho MT-106-01…03).
   Ở gốc worktree: `pnpm install --frozen-lockfile && pnpm build`.
2. Trang mẫu dùng fixture của `@kinetiq/contracts/fixtures`, không cần database hay API. Chạy web bản build
   trên cổng của luồng QA UI: `pnpm --filter @kinetiq/web exec next start -p 4955`. Gặp "address in use"
   thì `lsof -i :4955`, chỉ dừng tiến trình do mình khởi động; dừng web khi xong.
3. Playwright Chromium, `isMobile: true`, `hasTouch: true`, `deviceScaleFactor: 3`, `locale: "vi-VN"`,
   `timezoneId: "Asia/Ho_Chi_Minh"`, giờ cố định **12/12/2026 14:20** (`page.clock.setFixedTime`). Hai cỡ:
   402×874 và 430×932. Sau mỗi lần mở trang chèn safe-area như E4:
   `:root{--safe-top:62px;--safe-bottom:34px}` (402) và `:root{--safe-top:59px;--safe-bottom:34px}` (430).
4. Ảnh lưu `plans/261212-1556-79-e5-metrics/evidence/106/MT-106-NN-402x874.png` và `…-430x932.png`; chụp
   phần tử (`locator.screenshot()`) của mục đang kiểm, trừ ca ghi `-full`. Số đo lưu `MT-106-NN.json`, lệnh
   và log lưu `MT-106-NN.txt`. Ca này không dùng mật khẩu, cookie hay key.

Đoạn đo dùng chung (chạy trong trang, lưu kết quả vào `.json`):

```js
const box = (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; };
const charts = [...document.querySelectorAll("[data-chart]")];
({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  charts: charts.map((el) => ({ chart: el.dataset.chart, state: el.dataset.state, ...box(el) })),
  smallTargets: charts
    .flatMap((el) => [...el.querySelectorAll('button, [role="slider"], [role="radio"], a')])
    .concat([...document.querySelectorAll('a[data-chart]')])
    .map((el) => ({ label: el.getAttribute("aria-label") ?? el.textContent.trim(), ...box(el) }))
    .filter((t) => t.w < 44 || t.h < 44),
  svgNotHidden: charts.flatMap((el) => [...el.querySelectorAll("svg")]).filter((s) => s.getAttribute("aria-hidden") !== "true").length,
});
```

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-106-01 | Tương phản token mới | Nhánh có token mới | `node docs/design/contrast-check.mjs > MT-106-01.txt; echo "exit=$?" >> MT-106-01.txt`; rồi `node docs/design/contrast-check.mjs --write` và `git diff --exit-code docs/design/contrast-report.md` | `exit=0`; dòng cuối `135 cặp, 135 đạt, 0 không đạt.`; có dòng `ĐẠT` cho `stress-rest`, `stress-low`, `stress-medium`, `stress-high`, `energy-full`, `energy-good`, `energy-low`, `energy-depleted` trên bốn nền ở ngưỡng 4,5 và `activity`, `unmeasured`, `text-subtle` trên `chart-baseline` ở ngưỡng 3; `git diff` không đổi (báo cáo khớp token) |
| MT-106-02 | Token khớp enum contracts | Nhánh có token mới | `grep -oE -- '--color-(stress|energy)-[a-z]+' apps/web/src/styles/tokens.css` và so với `STRESS_BANDS`, `ENERGY_BANDS` trong `packages/contracts/src/derived.ts` | Đúng 8 biến: `stress-rest`, `stress-low`, `stress-medium`, `stress-high`, `energy-full`, `energy-good`, `energy-low`, `energy-depleted`; mỗi dải một biến; mọi giá trị là hex 6 ký tự; `--color-stress-medium` bằng `--color-stress` `#ff9f5a` |
| MT-106-03 | Đặc tả đủ phần | `docs/design/charts.md` | Đọc mục 2–8 | Mỗi thành phần (vòng `sm`, bộ chọn, xu hướng, trong ngày, giai đoạn ngủ, vùng nhịp tim, ô bản đồ) có: giải phẫu, số đo ở 402 và 430, token màu, bảng sáu trạng thái (đầy đủ, trống, đang học, thiếu dữ liệu, `Thiết bị không hỗ trợ`, đang tải) hoặc ghi rõ "không áp dụng" kèm lý do, câu đọc tiếng Việt, chuyển động và bản giảm chuyển động; ghi rõ gói Personal không có hypnogram theo phút và ô `Chưa hỗ trợ bản đồ` |
| MT-106-04 | Không cuộn ngang | `/thu-bieu-do`, cả hai cỡ | Mở trang, cuộn hết, chụp `MT-106-04-402x874-full.png`, `…-430x932-full.png`; chạy đoạn đo | `scrollWidth === clientWidth` (402, 430); mọi `[data-chart]` rộng ≤ 370 (402) hoặc ≤ 398 (430); không nhãn trục nào tràn mép thẻ |
| MT-106-05 | Vòng điểm nhỏ | Mục 1 của trang mẫu, cả hai cỡ | Chụp `MT-106-05-…png`; đo hộp vòng | Bốn thẻ: `72` + `Hồi phục tốt`; `84` + `Tối ưu` + chip `Tạm tính`; `5/14` cung xám + chip `Đang học cơ thể bạn (5/14 ngày)`; `—` + chip `Thiếu HRV đêm qua`. Vòng 56×56, thẻ cao ≥ 88; số không chạm cung |
| MT-106-06 | Bộ chọn khoảng | Mục 2, cả hai cỡ | Chụp `MT-106-06-…png`; bấm `90 ngày`; Tab vào nhóm rồi ← → | Ba đoạn `7 ngày`, `30 ngày`, `90 ngày` cao 44, rộng bằng nhau (123,3 hoặc 132,7 trên nền trang); `30 ngày` khối sáng chữ tối; `role="radiogroup"`, đúng một `aria-checked="true"`; ← → đổi lựa chọn, một điểm Tab; vòng tiêu điểm thấy rõ |
| MT-106-07 | Xu hướng đầy đủ, dải nền | Mục 3, `trendHrv30Fixture`, cả hai cỡ | Chụp `MT-106-07-…png` | Đường trắng 2px trên dải nền đặc, mép nét đứt; chú giải `Nền của bạn 48–60 ms · 3 ngày không có dữ liệu`; dòng đọc số `58 ms`, `Hôm nay · +4 ms so với nền`; trục phải ba mốc; nhãn ngang mỗi Thứ Hai `02/11`, `09/11`…; SVG cao 176 |
| MT-106-08 | Ngày thiếu không nối | Như MT-106-07 | Phóng ảnh quanh 05/11, 14/11, 23/11; chạm đúng 05/11 | Đường đứt tại ba ngày, không đoạn chéo nối qua, không điểm ở 0; vạch `unmeasured` 2px ở đáy; dòng đọc số `—` và `Thứ Năm, 05/11 · Không có dữ liệu` |
| MT-106-09 | Ba khoảng 7/30/90 | `trendRestingHr7Fixture`, `trendHrv30Fixture`, `trendSteps90Fixture`, 402×874 | Chụp ba biểu đồ `MT-106-09a/b/c-402x874.png`; đo bề rộng cột ở 90 ngày | 7 ngày: chấm r 3 mỗi ngày, nhãn `T2`…`CN`; 30 ngày: không chấm trừ hôm nay; 90 ngày: cột rộng khoảng 2,2px (2,5 ở 430), nhãn `Tháng 10`, `Tháng 11`, `Tháng 12`; cột bước chân màu `text`, trục `0`, giữa, đỉnh không chữ `bước` |
| MT-106-10 | Xu hướng trống | `trendWeightNoDataFixture`, cả hai cỡ | Chụp `MT-106-10-…png`; so chiều cao với MT-106-07 | Khối `Chưa có dữ liệu trong 7 ngày` + `Đồng bộ Garmin để xem xu hướng.` (fixture có 7 ngày); bộ chọn vẫn bấm được; `data-state="empty"`; chiều cao thẻ bằng thẻ đầy đủ (lệch ≤ 1px) |
| MT-106-11 | Xu hướng đang học | `trendRecoveryLearning90Fixture`, cả hai cỡ | Chụp `MT-106-11-…png` | Năm cột cuối màu theo dải Hồi phục; không dải nền; không chữ "so với nền"; chip `Đang học cơ thể bạn (5/14 ngày)`; `data-state="learning"` |
| MT-106-12 | Không hỗ trợ và đang tải | Mục 3: `fitness.training_readiness`, ca đang tải; cả hai cỡ | Chụp `MT-106-12-…png` | Khối `Thiết bị không hỗ trợ` + `Gói Garmin Personal không trả chỉ số này.`, không bộ chọn, không dòng đọc số; khung xương cùng chiều cao, có `aria-busy="true"` và chữ ẩn `Đang tải biểu đồ …` |
| MT-106-13 | Dải chu kỳ | `trendHrvCycleFixture`, cả hai cỡ | Chụp `MT-106-13-…png`; chạm 19/11 | Dải 12px dưới vùng vẽ, các đoạn xen kẽ nền; chữ `Nang noãn`, `Hoàng thể` khi đủ chỗ; dòng đọc số `Thứ Năm, 19/11 · … ms · Hoàng thể`; SVG cao 196 |
| MT-106-14 | Căng thẳng 24 giờ | `stressDayFullFixture`, cả hai cỡ | Chụp `MT-106-14-…png`; chạm 06:30 và 14:20 | Trục `00:00 06:00 12:00 18:00 24:00`; khoảng ngủ trống có `Ngủ`; hai khoảng Vận động gạch 45° (06:12–07:24, 17:45–18:50); cột 10 phút tô theo dải; vạch 25/50/75 nét đứt; đường `Bây giờ` tại 14:20, bên phải để trống; chạm 06:30 → `06:30 · Vận động`; thanh thời gian và chú giải `Nghỉ 5g38p`, `Thấp 4g20p`, `Vừa 1g48p`, `Cao 20p`, `Vận động 2g16p`, `Không đo 1g58p`; chữ `Ước tính từ nhịp tim` |
| MT-106-15 | Thiếu dữ liệu đeo | `stressDayLowWearFixture`, cả hai cỡ | Chụp `MT-106-15-…png` | Khoảng 10:00–18:30 gạch −45° (khác chiều gạch Vận động) có chữ `Không đo`; không cột nào trong khoảng; chip `Thiếu dữ liệu đeo`; `data-state="partial"` |
| MT-106-16 | Căng thẳng trống và đang học | `stressDayNoDataFixture`, `stressDayLearningFixture`, cả hai cỡ | Chụp `MT-106-16a/b-…png` | Trống: `Chưa có dữ liệu hôm nay` + câu hướng dẫn, chú giải ẩn, chiều cao như đầy đủ. Đang học: vẫn vẽ cột, chip `Đang học cơ thể bạn (4/14 ngày)` |
| MT-106-17 | Năng lượng | `energyDayTestVectorFixture`, `energyDayCalibratingFixture`, cả hai cỡ | Chụp `MT-106-17a/b-…png` | Đường đổi màu theo dải; dòng đọc số `29` + `Đang cạn`, `Lúc dậy 94 · nạp 65 · tiêu 66`; chú giải `Dồi dào 76–100`, `Ổn 51–75`, `Đang cạn 26–50`, `Cần nghỉ 5–25`; bản hiệu chỉnh có chip `Đang hiệu chỉnh (2/3 ngày)` |
| MT-106-18 | Cột giai đoạn ngủ, chạm | Mục 5, `sleepScreenFullFixture`, cả hai cỡ | Chạm cột Sâu; chụp `MT-106-18-…png`; chạm lại | Bốn cột Sâu, Nông, REM, Thức rộng 75,5 (82,5 ở 430); số `1g05p`, `3g30p`, `1g37p`, `28p`; dòng `23:30 → 06:10 · Trên giường 6g40p`; sau chạm: viền cột Sâu và dòng đọc số **`Sâu · 1g05p`**, `aria-pressed="true"`; chạm lại về `Ngủ 6g12p · Thức 28p`; ghi chú về gói Personal hiện dưới cột |
| MT-106-19 | Vùng nhịp tim, chạm | Mục 6, `strainScreenFullFixture.hrZones`, cả hai cỡ | Chạm hàng Vùng 2; chụp `MT-106-19-…png` | Năm hàng cao 44; dòng đọc số đúng mẫu `Vùng 2 · <phút>p` (fixture: `Vùng 2 · 24p`; ví dụ AC `Vùng 2 · 32p`), dòng phụ `129–146 nhịp/phút · Nền hiếu khí`; mọi thanh màu `strain`, rãnh `ring-track` |
| MT-106-20 | Vùng công suất không có dữ liệu, ô bản đồ | Mục 6 `activityCirqaWalkFixture`, mục 7; cả hai cỡ | Chụp `MT-106-20-…png`; ghi mọi request mạng của trang vào `MT-106-20.txt` | Vùng công suất: `Không có dữ liệu` (không phải số 0); ô `Chưa hỗ trợ bản đồ` cao 120, biểu tượng ghim gạch, câu `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.`; không request nào tới dịch vụ bản đồ hay chứa `lat`, `lon` |
| MT-106-21 | Vùng chạm | `/thu-bieu-do`, 402×874 | Chạy đoạn đo, lưu `MT-106-21.json` | `smallTargets` rỗng; vùng vẽ xu hướng ≥ 290×144, trong ngày ≥ 290×128; đoạn bộ chọn ≥ 112×44; cột giai đoạn ≥ 75×176; hàng vùng ≥ 338×44 |
| MT-106-22 | Màu không là tín hiệu duy nhất | Mục 3, 4, 6; 402×874 | DevTools → Rendering → Achromatopsia; chụp `MT-106-22-402x874-full.png` | Vẫn đọc được: dải Căng thẳng qua trục 0–100 và dòng đọc số, Vận động và Không đo qua hai chiều gạch, dải nền qua mép nét đứt và chữ chú giải, vùng nhịp tim qua nhãn `Vùng n`, cột ngủ qua tên dưới cột |
| MT-106-23 | Trình đọc màn hình | VoiceOver trên Safari macOS, cửa sổ rộng 402, trang mẫu | Đi qua từng biểu đồ bằng VO + mũi tên; vào slider bằng Tab rồi ← →; ghi lời đọc `MT-106-23.txt`; chạy đoạn đo | `svgNotHidden = 0`; HRV đọc `Xu hướng HRV 30 ngày, từ 02/11 tới 01/12. Trung bình 55 mili giây, hôm nay 58 mili giây, tăng 4 so với nền. Nền của bạn từ 48 tới 60 mili giây. 3 ngày không có dữ liệu.`; slider đọc từng ngày kèm giá trị (`… mili giây`), ngày thiếu đọc `không có dữ liệu`; Căng thẳng đọc đủ sáu thời lượng bằng `giờ … phút`; cột ngủ đọc `Sâu, 1 giờ 5 phút, 18 phần trăm thời gian ngủ`; không đọc `ms` thành chữ cái rời |
| MT-106-24 | Bàn phím | Trang mẫu, máy tính, cỡ 402 | Tab qua trang; trong slider dùng ← → Page Up/Down Home End | Thứ tự: thẻ vòng, bộ chọn (một điểm), slider từng biểu đồ, cột ngủ, hàng vùng; Home → ngày đầu (00:00), End → ngày cuối (bây giờ); vòng tiêu điểm luôn thấy |
| MT-106-25 | Kéo không chặn cuộn | 402×874, chạm thật bằng Playwright `touchscreen` | Vuốt dọc bắt đầu trong vùng vẽ; vuốt ngang trong vùng vẽ | Vuốt dọc cuộn trang; vuốt ngang đổi điểm chọn theo ngón tay, trang không trượt ngang |
| MT-106-26 | Giảm chuyển động | `page.emulateMedia({ reducedMotion: "reduce" })`, 402×874 | Mở trang, chụp ngay sau `domcontentloaded` `MT-106-26-402x874.png`; đổi khoảng | Vòng `sm` ở giá trị cuối ngay lần chụp đầu (`animationName` `none`); không cột mọc, đường tự vẽ hay trượt; đổi khoảng chỉ mờ dần; khung xương đứng yên |
| MT-106-27 | Định dạng | Ảnh của MT-106-07…20 | Đọc mọi số | `7g12p`/`1g05p`/`28p`, `58 ms`, `8.432`/`8.000`, `12,4`, `+4 ms`, dấu trừ `−` (U+2212), `48–60 ms` gạch en, ngày `05/11`, giờ `14:20` 24 giờ; không có `AM/PM`, `12.4`, `8,432`; không chữ tiếng Anh ngoài `HRV`, `Strain`, `REM`, `ms`, `Body Battery (Garmin)` |
| MT-106-28 | Chữ có dấu | Cả hai cỡ, phóng ảnh 200% | Xem chú giải, khối trống, chip | Không dấu nào (`ễ`, `ặ`, `ỗ`, `ừ`) bị cắt hay chạm dòng trên; chip xuống dòng thay vì cắt |

## Tổng hợp

Ghi Đạt / Không đạt từng ca và đường dẫn evidence vào `evidence/results-ui.md`. Ca không đạt ghi vào
`reports/qa-ui-report.md` kèm bước tái hiện và mục đặc tả bị lệch; lỗi đặc tả giao lại luồng `ds-charts`,
lỗi dựng giao lại `fe-charts`.
