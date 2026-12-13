# Manual test #107: thư viện biểu đồ dùng chung

Đặc tả: [`docs/design/charts.md`](../../../docs/design/charts.md) ("đặc tả", `§6` là mục của tệp đó). Mã:
`apps/web/src/components/charts/`, trang mẫu `apps/web/src/app/thu-bieu-do/page.tsx`. AC story: mỗi thành phần
có trang mẫu và ảnh chụp ở hai cỡ, cộng tiêu chí chung DS/FE của backlog (không cuộn ngang, vùng chạm ≥ 44,
màu không là tín hiệu duy nhất, đọc được bằng trình đọc màn hình, giảm chuyển động, định dạng tiếng Việt,
đủ trạng thái trống, đang học, thiếu dữ liệu, không hỗ trợ, đang tải).

Ca thiết kế chi tiết từng hình (MT-106-04…27) chạy trên cùng trang này; tệp này kiểm phần hiện thực.

## Chuẩn bị

1. Nhánh `feat/e5-fe-charts` (hoặc `feat/e5-metrics` sau khi merge). Ở gốc worktree:
   `pnpm install --frozen-lockfile && pnpm build`.
2. Web bản mock, không cần database, API hay tệp env: `pnpm --filter @kinetiq/web dev -p 4932`. Gặp "address
   in use" thì `lsof -i :4932`, chỉ dừng tiến trình do mình khởi động. Dừng web khi xong.
3. Playwright Chromium, `isMobile: true`, `hasTouch: true`, `deviceScaleFactor: 3`, `locale: "vi-VN"`,
   `timezoneId: "Asia/Ho_Chi_Minh"`, giờ cố định **12/12/2026 14:20** (`page.clock.setFixedTime`). Hai cỡ
   402×874 và 430×932. Sau khi mở trang chèn safe-area như E4: `:root{--safe-top:62px;--safe-bottom:34px}`
   (402) và `:root{--safe-top:59px;--safe-bottom:34px}` (430).
4. Ảnh lưu **ngoài repo** (thư mục tạm của người chạy), tên `MT-107-NN-402x874.png`, `…-430x932.png`. Ảnh một
   mục chụp bằng `page.screenshot({ fullPage: true, clip })` theo hộp của `#muc-*` để thanh đầu và thanh điều
   hướng dính không đè lên thẻ. Không dùng mật khẩu, cookie hay key.
5. Trang mẫu coi ngày fixture 01/12/2026 là hôm nay; mọi đường trong ngày có `Bây giờ` lúc 14:20, riêng
   Năng lượng test vector là ngày trọn tới 23:05 (mốc cập nhật của fixture).

Đoạn đo dùng chung (chạy trong trang, lưu kết quả vào `MT-107-NN.json`), mở rộng đoạn đo của MT-106:

```js
const box = (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; };
const charts = [...document.querySelectorAll("[data-chart]")];
const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  charts: charts.length,
  smallTargets: charts
    .flatMap((el) => [...el.querySelectorAll('button, [role="slider"], [role="radio"], a')])
    .concat([...document.querySelectorAll("a[data-chart]")])
    .map((el) => ({ label: el.getAttribute("aria-label") ?? el.textContent.trim(), ...box(el) }))
    .filter((t) => t.w < 44 || t.h < 44),
  svgNotHidden: charts.flatMap((el) => [...el.querySelectorAll("svg")]).filter((s) => s.getAttribute("aria-hidden") !== "true").length,
  duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
  overflowing: [...document.querySelectorAll("[data-chart] *")].filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5).length,
});
```

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-107-01 | Cổng chất lượng | Gốc worktree | `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `node docs/design/metric-dictionary.mjs --check`; ghi exit từng lệnh | Mọi lệnh exit 0; lint không lỗi (cảnh báo có sẵn ở `garmin-key-form.tsx` không thuộc story); test chỉ có `it.todo` mới, không ca bị bỏ qua; dòng cuối dictionary `KHỚP  196 mã, bảng dịch và tệp sinh ra đều khớp.` |
| MT-107-02 | Trang mẫu mở được, không lập chỉ mục | Web mock 4932 | `curl -s localhost:4932/thu-bieu-do` rồi tìm `<meta name="robots"`; mở trang ở 402×874 | HTTP 200; `noindex, nofollow`; đúng một `h1` `Thư viện biểu đồ`; bảy `h2` đúng thứ tự: Vòng điểm nhỏ, Bộ chọn khoảng, Xu hướng, Trong ngày, Giai đoạn ngủ, Vùng nhịp tim, Bản đồ; không lỗi console; không request nào ra ngoài `localhost:4932` |
| MT-107-03 | Không cuộn ngang, ảnh cả trang | Cả hai cỡ | Chụp `MT-107-03-402x874-full.png`, `…-430x932-full.png`; chạy đoạn đo | `scrollWidth === clientWidth` (402, 430); `overflowing = 0`; `duplicateIds` rỗng; 36 `[data-chart]` |
| MT-107-04 | Vòng điểm nhỏ (sm) | Mục 1, cả hai cỡ | Chụp `MT-107-04-…png` | Bảy thẻ: `72` + `Hồi phục tốt` có `›`; `84` + `Đủ` + chip `Tạm tính`; `5/14` cung xám + chip `Đang học cơ thể bạn (5/14 ngày)`; `—` + chip `Thiếu HRV đêm qua`; Năng lượng `29` + `Đang cạn` (cung vàng); Năng lượng `49` + `Đang cạn` + chip `Đang hiệu chỉnh (2/3 ngày)`; Căng thẳng `38` + `Thấp`. Vòng 56×56, thẻ cao ≥ 88 |
| MT-107-05 | Bộ chọn khoảng đổi `?khoang=` | Mục 2, cả hai cỡ | Chụp; chạm `7 ngày`; chụp lại `MT-107-05b-…png`; mở `/thu-bieu-do?khoang=abc` | Trước: `30 ngày` khối sáng, thẻ HRV 30 ngày có số. Sau chạm: URL `/thu-bieu-do?khoang=7`, trang không cuộn về đầu, `7 ngày` được chọn, thẻ HRV `Chưa có dữ liệu trong 7 ngày` (không có fixture 7 ngày, không bịa số). `?khoang=abc` về 30 ngày. Bản `demoState="focus"` có vòng tiêu điểm quanh `30 ngày` |
| MT-107-06 | Xu hướng đường, dải nền, ngày thiếu | Mục 3, `trendHrv30Fixture`, cả hai cỡ | Chụp `MT-107-06-…png` | `58 ms`, `Hôm nay · +4 ms so với nền`; đường đứt ở ba ngày thiếu, không đoạn nối chéo, vạch 2px ở đáy; dải nền có mép nét đứt; nhãn ngang `02/11`, `09/11`, `16/11`, `23/11`, `30/11` (nhãn đầu đẩy vào trong mép, không bị bỏ); chú giải `Nền của bạn 49–60 ms` và `3 ngày không có dữ liệu` |
| MT-107-07 | 7 ngày đang chọn, 90 ngày cột | `trendRestingHr7Fixture`, `trendSteps90Fixture` | Chụp | 7 ngày: nhãn `T4`…`T3`, `T3` đậm (hôm nay), ngày 26/11 có đường chọn, dòng đọc số `55 nhịp/phút`, `Thứ Năm, 26/11 · −1 nhịp/phút so với nền` (dấu trừ U+2212). 90 ngày: cột hẹp màu `text`, trục `0`, `6.000`, `12.000` không có chữ `bước`, nhãn `Tháng 10`, `Tháng 11`, `Tháng 12`; `8.432 bước`, `+182 bước so với nền` |
| MT-107-08 | Trạng thái xu hướng | `trendRecoveryLearning90Fixture`, `trendWeightNoDataFixture`, `fitness.training_readiness`, ca đang tải | Chụp; đo chiều cao bốn thẻ so với MT-107-06 | Đang học: năm cột cuối màu dải Hồi phục, không dải nền, không chữ "so với nền", chip `Đang học cơ thể bạn (5/14 ngày)`. Trống: `Chưa có dữ liệu trong 7 ngày` + `Đồng bộ Garmin để xem xu hướng.`. Không hỗ trợ: `Thiết bị không hỗ trợ` + `Gói Garmin Personal không trả chỉ số này.`. Đang tải: khung xương, `aria-busy="true"`, chữ ẩn `Đang tải biểu đồ …`. Bốn thẻ cao bằng thẻ đầy đủ (lệch ≤ 1px), rộng hết cột |
| MT-107-09 | Dải chu kỳ | `trendHrvCycleFixture` | Chụp; chạm một ngày giữa 07/11 và 15/11 | Dải 12px dưới vùng vẽ, các đoạn xen nền; chữ `Nang noãn`, `Hoàng thể` khi đủ chỗ; dòng phụ thêm tên giai đoạn, ví dụ `Hôm nay · +4 ms so với nền · Hành kinh` |
| MT-107-10 | Căng thẳng 24 giờ | Mục 4, `stressDayFullFixture`, cả hai cỡ | Chụp `MT-107-10-…png`; chạm khoảng 06:30 và 10:00 | Trục `00:00 06:00 12:00 18:00 24:00`; dải tím `Ngủ` 00:00–06:10 kèm biểu tượng trăng; gạch Vận động 06:12–07:24; gạch Không đo 13:00–14:00; cột 10 phút theo dải; vạch 25/50/75 nét đứt; đường `Bây giờ` nét chấm lúc 14:20, bên phải trống. `38` + chip `Thấp`, `Trung bình hôm nay · cao nhất 93`; chú giải `Nghỉ 4g56p`, `Thấp 5g06p`, `Vừa 2g06p`, `Cao 56p`, `Vận động 2g16p`, `Không đo 1g00p` (thời lượng giây chia 60). Chạm 06:30 → `— · 06:30 · Vận động`; chạm 10:00 → số + dải, `10:00–10:10` |
| MT-107-11 | Thiếu đeo, đang học, trống | `stressDayLowWearFixture`, `stressDayLearningFixture`, `stressDayNoDataFixture` | Chụp ba thẻ | Thiếu đeo: chip `Thiếu dữ liệu đeo`, gạch `Không đo` từ 10:00 tới đường `Bây giờ`, không cột trong khoảng, `data-state="partial"`. Đang học: vẫn vẽ cột, chip `Đang học cơ thể bạn (4/14 ngày)`. Trống: `Chưa có dữ liệu hôm nay` + `Đeo đồng hồ và đồng bộ Garmin để xem Căng thẳng trong ngày.`, không gạch hay nhãn đè lên câu, chú giải ẩn, chiều cao bằng thẻ đầy đủ |
| MT-107-12 | Năng lượng | `energyDayTestVectorFixture`, `energyDayCalibratingFixture` | Chụp; chạm khoảng 14:20 trên thẻ đầu | Đầu: đường đổi màu theo dải, Body Battery nét chấm xám, `29` + `Đang cạn`, `Lúc dậy 94 · nạp 65 · tiêu 66`; bốn dòng chú giải `Dồi dào 76–100`, `Ổn 51–75`, `Đang cạn 26–50`, `Cần nghỉ 5–25` và `Body Battery (Garmin), để đối chiếu`. Chạm 14:20 → số, dải, `14:20`. Hiệu chỉnh: chip `Đang hiệu chỉnh (2/3 ngày)`, đoạn trong khoảng Không đo vẽ nét đứt |
| MT-107-13 | Chuỗi Garmin trong ngày | `hr.series` của `strainScreenFullFixture` | Chụp | Tiêu đề `Nhịp tim trong ngày`; `50–152 nhịp/phút`, `Thấp nhất và cao nhất trong ngày` (không hiện `—`); trục phải `50`, `110`, `170`; gạch Vận động 06:12–06:54; đường dừng ở 14:20 |
| MT-107-14 | Giai đoạn ngủ, chạm | Mục 5, cả hai cỡ | Chụp; chạm cột Sâu của thẻ đầu, đọc dòng đọc số; chạm lại | Số `1g05p`, `3g30p`, `1g37p`, `28p`; tỷ lệ `18%`, `56%`, `26%`, Thức không có; `23:30 → 06:10 · Trên giường 6g40p`. Sau chạm: **`Sâu · 1g05p`**, viền 2px quanh thanh, `aria-pressed="true"`; chạm lại về `Ngủ 6g12p · Thức 28p`. Thẻ thứ hai chọn sẵn Sâu; thẻ trống `Chưa có giấc ngủ đêm qua`; đang tải bốn khung xương |
| MT-107-15 | Vùng nhịp tim và công suất, chạm | Mục 6, cả hai cỡ | Chụp; chạm hàng Vùng 3 của thẻ đầu | Thẻ đầu chọn sẵn **`Vùng 2 · 32p`**, `129–146 nhịp/phút · Nền hiếu khí`; chạm Vùng 3 → `Vùng 3 · 22p`, `147–159 nhịp/phút · Tempo`. Năm hàng cao 44, thanh cùng màu `strain`. Công suất: `Tổng 42p trong năm vùng`. Cirqa: `Không có dữ liệu vùng công suất` (không có số 0). Không hỗ trợ: `Thiết bị không hỗ trợ` + `Gói Garmin Personal không trả chỉ số này.`. Đang tải năm hàng khung xương |
| MT-107-16 | Ô bản đồ | Mục 7 | Chụp; ghi mọi request mạng của trang | `Chưa hỗ trợ bản đồ`, `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.`, cao 120; không request tới dịch vụ bản đồ hay chứa `lat`, `lon` |
| MT-107-17 | Vùng chạm và câu đọc | 402×874, đoạn đo | Lưu `MT-107-17.json` | `smallTargets` rỗng; `svgNotHidden = 0`; mỗi `figure[data-chart]` có `aria-labelledby` tới tiêu đề và `aria-describedby` tới câu tóm tắt ẩn tiếng Việt (ví dụ HRV: `Xu hướng HRV 30 ngày, từ 02/11 tới 01/12. …`) |
| MT-107-18 | Bàn phím trên slider | Thẻ HRV 30 ngày của mục 3 | Tab tới slider `Chọn ngày trên biểu đồ HRV`; Home, End, ←, →, PageUp, Esc | Home → `aria-valuetext` `Thứ Hai, 02/11: 52 mili giây, giảm 2 so với nền`; End → `Thứ Ba, 01/12: 58 mili giây, tăng 4 so với nền`; ← → đi một ngày, PageUp/PageDown bảy ngày; Esc bỏ chọn; vòng tiêu điểm thấy rõ |
| MT-107-19 | Giảm chuyển động | `page.emulateMedia({ reducedMotion: "reduce" })`, 402×874 | Mở trang, chụp ngay; đổi khoảng | Vòng sm ở giá trị cuối ngay lần chụp đầu; không cột mọc, không đường tự vẽ; đổi khoảng chỉ thay nội dung |
| MT-107-20 | Định dạng và một nguồn nhãn | Ảnh MT-107-04…16; `docs/design/metric-dictionary.md` | Đọc mọi số; tìm `412g00p` và bảng `energy.vendor_events` trong từ điển | `7g12p`/`1g05p`/`28p`, `58 ms`, `8.432`, `+4 ms`, `−1`, `49–60 ms` gạch en, `05/11`, `14:20`; không `AM/PM`, `12.4`, `8,432`. Từ điển: 12 mã thời lượng Căng thẳng ví dụ theo giây (`6g52p`, không còn `412g00p`); §5 có bảng `energy.vendor_events` (trường `type`): `SLEEP` Ngủ, `NAP` Ngủ trưa, `ACTIVITY` Vận động, `RECOVERY` Nghỉ ngơi, `STRESS` Stress |
| MT-107-21 | Kịch bản mock mới | Web mock 4932 | Mở `/` (kịch bản `ready`), `/?kich-ban=learning`; gọi `getMetricsScreen("stress")` với kịch bản `stress-low-wear` (ví dụ trong một trang thử dùng `loadMetricsScreen("stress", undefined, { scenario: "stress-low-wear" })`) | `ready`: `GET today` trả thẻ Năng lượng 58 mức Ổn, cập nhật 16:12; mốc đồng bộ gần nhất cũng 16:12. `learning`: Năng lượng 50 đang hiệu chỉnh. `stress-low-wear`: `stressDay.lowWear = true`, phủ 48%, `stress.self_avg = 32,7`, nền Căng thẳng giữ như ca đầy đủ |
| MT-107-22 | Bộ nạp màn Chỉ số chuyển cookie | Bản `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`, đã đăng nhập (không ghi cookie vào log) | Trong trang server gọi `loadMetricTrends({ metrics: ["hrv.night_avg","fitness.vo2max"], range: 30 })`; tắt API giữa chừng | Request tới API mang cookie phiên của người dùng như `load-today.ts`; mỗi mã một kết quả `{ ok, trend }` hoặc `{ ok: false, error }`, một mã lỗi không làm hỏng mã khác; bản mock đọc fixture qua data-source, không gọi mạng |

## Kết quả lần chạy của luồng fe-charts (12/12/2026)

Chạy MT-107-01…18 và 20 bằng script Playwright ngoài repo; ảnh lưu ở thư mục tạm, không commit.

| Ca | Kết quả |
|---|---|
| MT-107-01 | Mọi lệnh exit 0; lint 1 cảnh báo có sẵn; dictionary `KHỚP 196 mã` |
| MT-107-02, 03 | 200, noindex; 1 `h1`, 7 `h2`; `scrollWidth` 402/402 và 430/430; `overflowing` 0; `duplicateIds` rỗng; 36 biểu đồ; 0 lỗi console; 0 request ngoài |
| MT-107-05 | Chạm `7 ngày` → `/thu-bieu-do?khoang=7`, tóm tắt `Xu hướng HRV 7 ngày: chưa có dữ liệu.` |
| MT-107-14 | `Sâu · 1g05p`, `aria-pressed="true"`; chạm lại `Ngủ 6g12p · Thức 28p` |
| MT-107-15 | `Vùng 3 · 22p`, `147–159 nhịp/phút · Tempo` |
| MT-107-17 | `smallTargets` rỗng, `svgNotHidden` 0 ở cả hai cỡ |
| MT-107-18 | Home `Thứ Hai, 02/11: 52 mili giây, giảm 2 so với nền`; End `Thứ Ba, 01/12: 58 mili giây, tăng 4 so với nền` |
| MT-107-04, 06…13, 16, 20 | Đã xem ảnh hai cỡ, khớp mong đợi |
| MT-107-19, 21, 22 | Chưa chạy (cần giả lập giảm chuyển động, trang thử bộ nạp và bản API) |

## Bổ sung: khe và tham số mới của biểu đồ

| Mã | Mục đích | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-107-23 | Chân thẻ `DayCurve` | Màn Stress mock, thẻ Căng thẳng và Năng lượng | Chữ cuối thẻ nằm trong cùng thẻ `figure`, dưới chú giải, không có khe lệch nền |
| MT-107-24 | `TrendChart` `aside` | Màn Stress, hai thẻ Căng thẳng | `Ước tính từ nhịp tim` ở bên phải tiêu đề `h3` ở cả khung xương và thẻ có số |
| MT-107-25 | `MiniRing` tên và dòng phụ | Vòng buổi tập, vòng trong thẻ Năng lượng | Tên tuỳ biến hiện cạnh vòng và đầu câu đọc; vòng `flat` không có nền, đệm, viền riêng |
