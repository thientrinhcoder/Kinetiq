# Manual test #99: thiết kế màn Stress và năng lượng, Thể lực, Sinh hoạt và cơ thể

Đặc tả: [`metrics-stress-energy.md`](../../../docs/design/metrics-stress-energy.md) (gọi tắt "SE"),
[`metrics-fitness.md`](../../../docs/design/metrics-fitness.md) ("TL"), [`metrics-body.md`](../../../docs/design/metrics-body.md)
("SH"); `SE §1` là mục 1 của tệp SE. Biểu đồ: [`charts.md`](../../../docs/design/charts.md). Tiêu chí chung:
[backlog](../../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md) "Tiêu chí chấp nhận chung".
AC story: **mỗi chỉ số có xu hướng 7/30/90**.

MT-99-01 chạy ngay trên nhánh `feat/e5-ds-screens-b`. Các ca còn lại chạy trên **màn thật** sau đợt 3
(`fe-stress-energy` dựng `/chi-so/stress`, `fe-recovery-body` dựng `/chi-so/the-luc`, `/chi-so/sinh-hoat`), trên
HEAD tách rời của `feat/e5-metrics` đã merge đợt 3. Kịch bản [227](./227-stress-curve-design.md) và
[234](./234-energy-design.md) dùng chung phần Chuẩn bị này.

## Chuẩn bị

1. Ở gốc worktree QA: `pnpm install --frozen-lockfile && pnpm build`.
2. **Bản API** (ca có xu hướng thật): database `kinetiq_e5_qaui` trên `kinetiq-postgres:5433`, API cổng 4954,
   web cổng 4955 (`pnpm --filter @kinetiq/web exec next start -p 4955`, `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`).
   Sao lưu database (`pg_dump`) trước khi seed. Tài khoản thành viên `qa-day` (vai trò `member`) seed 90 ngày
   bằng `pnpm --filter @kinetiq/db seed:days -- --email <địa chỉ> --days 90 --seed 79` của luồng `perf`, rồi
   `scores:recompute` và `pnpm --filter @kinetiq/worker derived:recompute -- --user <id> --from <ngày đầu>`.
   Ngày xem: ngày cuối của seed (`?ngay=` đúng ngày đó).
3. **Bản mock** (trạng thái khó seed): web thứ hai cổng 4956 với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`; mở
   `?ngay=2026-12-01&kich-ban=<ready|learning|no-data|cirqa-only>`. Fixture chỉ có ngày 01/12/2026. Xu hướng mock
   ngoài ba fixture có sẵn trả `no_data`, nên ca xu hướng có số dùng bản API. Ghi rõ trong evidence ca nào chạy
   bằng mock.
4. Mật khẩu, cookie không ghi vào tệp commit và không in: sinh mật khẩu vào tệp tạm quyền 600 ngoài repo
   (`umask 077; MT=$(mktemp -d); …/secrets.env`) như [manual test 72 của E4](../../261211-2118-70-e4-today/manual-tests/72-today-api.md),
   đăng nhập bằng Playwright đọc tệp đó; xoá thư mục tạm khi xong.
5. Playwright Chromium, `isMobile: true`, `hasTouch: true`, `deviceScaleFactor: 3`, `locale: "vi-VN"`,
   `timezoneId: "Asia/Ho_Chi_Minh"`. Giờ giả lập: bản mock **01/12/2026 23:10** (`page.clock.setFixedTime`);
   bản API 23:10 của ngày cuối seed.
6. Safe-area: sau mỗi lần mở trang `page.addStyleTag({ content: ":root{--safe-top:62px;--safe-bottom:34px}" })` ở
   402×874, `":root{--safe-top:59px;--safe-bottom:34px}"` ở 430×932.
7. Ảnh lưu `plans/261212-1556-79-e5-metrics/evidence/99/MT-99-NN-402x874.png` và `…-430x932.png` (màn đầu; ca ghi
   `-full` chụp cả trang); số đo `MT-99-NN.json`; lệnh và log `MT-99-NN.txt`. Không chụp email, cookie, token.
8. Dừng hai web và API khi xong; ghi PID, cổng vào `MT-99-NN.txt`. Gặp "address in use" thì `lsof -i :PORT`, chỉ
   dừng tiến trình do mình khởi động.

Đoạn đo dùng chung (chạy trong trang, lưu vào `.json`):

```js
const nav = document.querySelector('nav[aria-label="Điều hướng chính"]').getBoundingClientRect();
const box = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
const visible = (el) => el.offsetWidth > 0 && el.offsetHeight > 0;
({
  navTop: Math.round(nav.top),
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  h1: [...document.querySelectorAll("h1")].map((h) => h.textContent.trim()),
  slots: [...document.querySelectorAll("[data-slot]")].map((el) => ({ slot: el.dataset.slot, ...box(el) })),
  trends: [...document.querySelectorAll('[data-chart="trend"]')].map((el) => ({ title: el.querySelector("h2,h3")?.textContent.trim(), state: el.dataset.state, ...box(el) })),
  smallTargets: [...document.querySelectorAll('a, button, [role="slider"], [role="radio"]')]
    .filter(visible).map((el) => ({ label: el.getAttribute("aria-label") ?? el.textContent.trim(), ...box(el) }))
    .filter((t) => t.w < 44 || t.h < 44),
  svgNotHidden: [...document.querySelectorAll("[data-chart] svg")].filter((s) => s.getAttribute("aria-hidden") !== "true").length,
});
```

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-99-01 | Đặc tả phủ mọi chỉ số có xu hướng (AC) | Nhánh `feat/e5-ds-screens-b` hoặc sau merge | Chạy đoạn shell ở mục "Lệnh MT-99-01", lưu `MT-99-01.txt` | Mọi mã có `7/30/90` trong `metric-dictionary.md` của ba màn `stress` (6), `fitness` (2), `body` (10) đều có trong bảng ánh xạ của tệp đặc tả tương ứng; dòng cuối `THIẾU 0` |
| MT-99-02 | Màn Stress và năng lượng, đủ dữ liệu | Bản API, `qa-day`, `/chi-so/stress?ngay=<ngày cuối>` cả hai cỡ | Chụp màn đầu và `-full`; chạy đoạn đo | Một `h1` `Stress và năng lượng`; thứ tự `data-slot`: `back`, `title`, `date-stepper`, `stress-day`, `stress-vendor`, `energy-day`, `energy-vendor`, `energy-events` (nếu có sự kiện), `trends` (SE §2); đúng **6** `[data-chart="trend"]` tiêu đề `Căng thẳng`, `Căng thẳng khi ngủ`, `Stress trung bình (Garmin)`, `Năng lượng lúc dậy`, `Năng lượng lúc đi ngủ`, `Body Battery cao nhất (Garmin)`; `stress-day` bắt đầu ở 278 (402) / 275 (430); đáy chú giải ≤ `navTop` (SE §3.1) |
| MT-99-03 | Màn Thể lực, đủ dữ liệu | Bản API `qa-day` (có VO2 max trong seed), `/chi-so/the-luc`, cả hai cỡ | Chụp màn đầu và `-full`; đoạn đo | `h1` `Thể lực`; hai thẻ xu hướng `VO2 max`, `Tuổi thể lực (Garmin)`; dòng đọc số VO2 max dạng `48,6 ml/kg/phút` + `Lần đo gần nhất · <thứ>, <dd/mm>` (giá trị gần nhất, không phải `—` của hôm nay); thẻ VO2 max đáy ≤ 682 (402); thẻ `Vùng nhịp tim` năm hàng `Vùng 1 · Hồi phục chủ động` … `Vùng 5 · Tối đa` với khoảng nhịp `110–128 nhịp/phút` … `từ 170 nhịp/phút` theo mốc của tài khoản; lưới thành phần tuổi thể lực bốn ô |
| MT-99-04 | Năm trường Garmin không có | Bản mock `ready` và bản API, `/chi-so/the-luc` | Cuộn tới thẻ cuối; chụp `MT-99-04-…png` | Thẻ `Không có trong gói Garmin Personal` có đúng năm dòng theo thứ tự `Endurance Score`, `Hill Score`, `Dự đoán thành tích`, `Thích nghi nhiệt`, `Thích nghi độ cao`, mỗi dòng `Thiết bị không hỗ trợ`; câu `Gói Garmin Personal không trả các chỉ số này.`; không có số nào, không `0` |
| MT-99-05 | Tài khoản chỉ Cirqa | Bản mock `cirqa-only`, `/chi-so/the-luc` và `/chi-so/sinh-hoat`, cả hai cỡ | Chụp; đọc `GET` mạng của trang (mock không gọi mạng thì đọc `fitnessScreenCirqaFixture`) | VO2 max: nếu mã màn là `unsupported` → khối `Thiết bị không hỗ trợ` + `Tài khoản Garmin của bạn chưa từng có VO2 max. …` (TL §2); nếu `no_data` (fixture hiện tại) → khối trống `Chưa có dữ liệu trong 30 ngày`; ghi rõ API trả gì vào `MT-99-05.txt`. Tuổi thể lực `38 tuổi`. Sinh hoạt: không có thẻ `Giai đoạn chu kỳ`, không chữ chu kỳ nào; Cơ thể theo SH §3.4 khi `unsupported` |
| MT-99-06 | Màn Sinh hoạt và cơ thể, `8.432 bước` | Bản mock `ready` (`bodyScreenFullFixture`), `/chi-so/sinh-hoat`, cả hai cỡ | Chụp màn đầu; đoạn đo | `h1` `Sinh hoạt và cơ thể`; thẻ đầu `Bước chân` dòng đọc số `8.432 bước`, `Hôm nay · +782 bước so với nền`; thẻ nằm trọn trên `navTop` (đáy ≤ 742 ở 402); chú giải có `Mục tiêu 8.000 bước` |
| MT-99-07 | Xu hướng sinh hoạt và cơ thể đủ | Bản API `qa-day`, `/chi-so/sinh-hoat`, 402×874 | Chụp `-full`; đoạn đo | Đúng **12** thẻ xu hướng theo thứ tự SH §2–§4: `Bước chân`, `Quãng đường đi bộ`, `Tầng leo`, `Phút vận động vừa`, `Phút vận động mạnh`, `Calo vận động`, `Tổng calo`, `Cân nặng`, `BMI`, `Tỷ lệ mỡ`, `Khối lượng cơ`, `Nước đã uống`; ba `h2` `Sinh hoạt`, `Cơ thể`, `Nước`; thẻ `Thành phần cơ thể khác` bốn ô; đơn vị đúng `6,1 km`, `9 tầng`, `34p`, `612 kcal`, `58,4 kg`, `24,6%`, `1.750 ml` (theo số seed) |
| MT-99-08 | Lớp chu kỳ chỉ khi có dữ liệu | Bản mock `ready` (có `cycle.phase` `follicular`) và `cirqa-only`, `/chi-so/sinh-hoat` | Chụp vùng mục Cơ thể ở hai kịch bản | `ready`: thẻ `Giai đoạn chu kỳ hôm nay` chữ `Nang noãn`; `cirqa-only`: không có thẻ đó, không khối trống, không `Thiết bị không hỗ trợ` cho chu kỳ. Dải giai đoạn trên biểu đồ xu hướng kiểm ở MT-104 (luồng `fe-recovery-body`) |
| MT-99-09 | Bộ chọn khoảng điều khiển mọi xu hướng | Bản API, `/chi-so/stress`, 402×874 | Cuộn tới mục Xu hướng; bấm `7 ngày`, rồi `90 ngày`; cuộn tiếp | Bộ chọn dính dưới đầu trang khi cuộn (đỉnh = cao đầu trang 114); URL `?khoang=7` rồi `?khoang=90`; cả sáu thẻ đổi trục: 7 ngày nhãn `T2`…`CN`, 90 ngày `Tháng 10`…; trong lúc tải thẻ giữ hình cũ với `aria-busy="true"`; quay lại màn giữ khoảng đã chọn |
| MT-99-10 | Cả màn không có dữ liệu | Bản mock `no-data`, ba màn, cả hai cỡ | Chụp từng màn; so chiều cao thẻ với MT-99-02, 03, 06 | Mọi thẻ hiện trạng thái trống của nó (SE §3.3, §5; TL §7; SH §7), không `0` ở đâu; chiều cao từng thẻ xu hướng bằng thẻ đầy đủ (lệch ≤ 1px); thẻ `Không có trong gói Garmin Personal` vẫn đủ dòng |
| MT-99-11 | Người mới | Bản mock `learning`, `/chi-so/stress` | Chụp màn đầu và `-full` | Thẻ Căng thẳng có chip `Đang học cơ thể bạn (4/14 ngày)`; thẻ Năng lượng chip `Đang hiệu chỉnh (2/3 ngày)`; xu hướng không có dải nền, không chữ `so với nền` |
| MT-99-12 | Đang tải và lỗi | Bản API; chặn `**/api/metrics/**` bằng `page.route` trễ 3 giây, rồi trả 503 | Chụp khi đang tải và sau lỗi | Đang tải: liên kết quay lại, `h1`, bộ chọn ngày thật; khung xương từng thẻ đúng chiều cao, `aria-busy="true"`, chữ ẩn `Đang tải Stress và năng lượng…`. Lỗi màn: một `ErrorState` `Không tải được dữ liệu` + `Thử lại`, `role="alert"`. Lỗi riêng một xu hướng (`page.route` chỉ `**/api/metrics/trend?metric=stress.avg*`): chỉ thẻ đó thành khối lỗi cùng chiều cao |
| MT-99-13 | Không cuộn ngang, vùng chạm, SVG ẩn | Ba màn, cả hai cỡ, bản API | Chạy đoạn đo ở đầu và cuối trang | `scrollWidth === clientWidth`; `smallTargets` rỗng; `svgNotHidden = 0`; không chữ nào bị cắt (tên dài `Body Battery cao nhất (Garmin)` xuống dòng) |
| MT-99-14 | Trình đọc màn hình | VoiceOver trên Safari macOS cửa sổ rộng 402, bản mock `ready` | Đi theo tiêu đề (VO + Cmd + H) qua ba màn; ghi lời đọc `MT-99-14.txt` | Stress: `Căng thẳng` → `Số của Garmin để đối chiếu` → `Năng lượng` → `Đối chiếu với Body Battery (Garmin)` → `Xu hướng` → sáu `h3`; Thể lực: bốn `h2`; Sinh hoạt: `Sinh hoạt`, các `h3`, `Cơ thể`, `Nước`. Bảng đối chiếu đọc theo ô có tên dòng và cột. Vùng nhịp tim đọc `Vùng 2, nền hiếu khí, từ 129 tới 146 nhịp mỗi phút.` Đơn vị đọc thành lời (`ki lô mét`, `mi li lít`, `ki lô gam`) |
| MT-99-15 | Giảm chuyển động | `page.emulateMedia({ reducedMotion: "reduce" })`, ba màn | Mở, chụp ngay; đổi khoảng | Không cột mọc, không đường tự vẽ; đổi khoảng chỉ mờ dần; khung xương đứng yên |
| MT-99-16 | Màu không là tín hiệu duy nhất | DevTools Rendering → Achromatopsia, `/chi-so/stress`, 402×874 | Chụp `-full` | Dải đọc được qua chip chữ (`Thấp`, `Đang cạn`) và trục 0–100; số Garmin có `(Garmin)`; Vận động và Không đo khác chiều gạch |
| MT-99-17 | Định dạng | Ảnh MT-99-02…11 | Đọc mọi số | `8.432 bước`, `6,1 km`, `45p`/`34p`, `2g22p/tuần`, `48,6 ml/kg/phút`, `24,6%`, `1.750 ml`, `+782 bước`, dấu trừ `−` (U+2212), `110–128` gạch en, ngày `01/12`, giờ 24 giờ; không `AM/PM`, `8,432`, `6.1` |

### Lệnh MT-99-01

```sh
cd docs/design
for screen in "Stress và năng lượng:metrics-stress-energy.md" "Thể lực:metrics-fitness.md" "Sinh hoạt và cơ thể:metrics-body.md"; do
  title=${screen%%:*}; file=${screen##*:}
  awk -v t="### $title" '$0 ~ "^### "{on=index($0,t)==1} on && /7\/30\/90/' metric-dictionary.md \
    | grep -oE '^\| `[a-z0-9_.]+`' | tr -d '|` ' | while read -r code; do
      if grep -q "\`$code\`" "$file"; then echo "CÓ $file $code"; else echo "THIẾU $file $code"; fi
    done
done | tee /tmp/mt-99-01.txt
echo "THIẾU $(grep -c '^THIẾU' /tmp/mt-99-01.txt)"
```

## Tổng hợp

Ghi Đạt / Không đạt từng ca và đường dẫn evidence vào `evidence/results-ui.md`. Ca không đạt giao lại luồng sở hữu
tệp (đặc tả: `ds-screens-b`; màn: `fe-stress-energy` hoặc `fe-recovery-body`) rồi chạy lại đúng ca đó.
