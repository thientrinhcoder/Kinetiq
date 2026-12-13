# Manual test #96: thiết kế màn Hồi phục và thẻ cảnh báo lệch nền

Đặc tả: [`docs/design/metrics-recovery.md`](../../../docs/design/metrics-recovery.md) (gọi tắt "đặc tả"); khung
chung [`metrics-sleep.md`](../../../docs/design/metrics-sleep.md) §1; biểu đồ
[`charts.md`](../../../docs/design/charts.md) §4.4, §4.5, §5.5; lời văn chốt PO #94
([po-decisions](../reports/po-decisions.md)). AC story: **có dải nền cá nhân trên biểu đồ**. Thiết kế còn phải
cho phép kiểm AC của #97 (ngày thiếu để trống, không nối liền) và #95 (không cảnh báo từ dữ liệu một đêm).

MT-96-01 chạy ngay trên nhánh `feat/e5-ds-screens-a`. Các ca còn lại chạy trên màn thật sau khi luồng
`fe-recovery-body` dựng `/chi-so/hoi-phuc`, đợt 3 đã merge.

## Chuẩn bị

Như [MT-86 "Chuẩn bị"](86-sleep-design.md#chuẩn-bị-dùng-chung-cho-mt-86-mt-90-mt-96). Ảnh, số đo ở
`evidence/96/MT-96-NN-…`. Mốc màn đầu khi không có cảnh báo là đáy vùng vẽ HRV:
`FOLD = '[data-slot="trends"] [data-chart="trend"] [role="slider"]'` (lấy phần tử đầu; lớp phủ slider phủ đúng
vùng vẽ 144); khi có cảnh báo là `FOLD = '[data-slot="summary"]'`.

**Dữ liệu cảnh báo (lượt api).** Mock hiện chỉ đổi màn Chỉ số với `learning`, `no-data`, `cirqa-only`; kịch bản
`alert` chưa trả `recoveryScreenAlertFixture`. Nếu luồng FE đã nối `?kich-ban=alert` vào fixture này thì chạy
MT-96-06 bằng mock; không thì dùng SQL dưới đây trên `qa-day` (sao lưu database trước, MT-86 bước 3). Mỗi bộ
ngày tách nhau để chỉ một cảnh báo chuỗi bật, và chỉ một dấu hiệu mỗi ngày nên `illness` không bật (trừ bộ 4):

```sh
db() { docker exec kinetiq-postgres psql -U postgres -d kinetiq_e5_qaui -tA -c "$1"; }
UID_DAY=$(db "select id from \"user\" where email = '<địa chỉ qa-day>'")
# 1. HRV thấp 3 ngày liên tiếp 09/12–11/12 (khoảng 60% trung bình 28 ngày trước)
db "update daily_metrics d set hrv_night_avg_ms = (select round(avg(hrv_night_avg_ms) * 0.6) from daily_metrics
     where user_id = '$UID_DAY' and metric_date between '2026-11-11' and '2026-12-08')
     where user_id = '$UID_DAY' and metric_date between '2026-12-09' and '2026-12-11'"
# 2. Nhịp tim nghỉ cao 3 ngày liên tiếp 01/12–03/12 (trung bình 28 ngày trước + 9)
db "update daily_metrics set resting_hr_bpm = (select round(avg(resting_hr_bpm)) + 9 from daily_metrics
     where user_id = '$UID_DAY' and metric_date between '2026-11-03' and '2026-11-30')
     where user_id = '$UID_DAY' and metric_date between '2026-12-01' and '2026-12-03'"
# 3. Nhịp thở khi ngủ cao 2 đêm 25/11–26/11 (trung bình + 2,0)
db "update sleeps set avg_respiration_brpm = (select round((avg(avg_respiration_brpm) + 2.0)::numeric, 1) from sleeps
     where user_id = '$UID_DAY' and sleep_date between '2026-10-28' and '2026-11-24')
     where user_id = '$UID_DAY' and sleep_date between '2026-11-25' and '2026-11-26'"
# 4. Một đêm lệch hai chỉ số 20/11 (dấu hiệu theo ngày, Spec §9): HRV thấp và nhịp nghỉ cao cùng ngày
db "update daily_metrics set hrv_night_avg_ms = round(hrv_night_avg_ms * 0.6), resting_hr_bpm = resting_hr_bpm + 9
     where user_id = '$UID_DAY' and metric_date = '2026-11-20'"
pnpm --filter @kinetiq/worker scores:recompute -- --user "$UID_DAY" --from 2026-11-20 --to 2026-12-11
```

Lưu lệnh và kết quả vào `MT-96-06.txt`. Trước khi chụp, gọi `GET /api/metrics/recovery?date=` cho 11/12, 03/12,
26/11, 20/11, lưu body (che header) vào `MT-96-06.json`: `alerts[].code` lần lượt `hrv_low_streak`,
`rhr_high_streak`, `resp_high`, `illness`. Nếu API trả khác (ví dụ `illness` cũng bật ở bộ 1) thì ghi số thật
vào kết quả, không sửa SQL để ép ra.

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-96-01 | Đặc tả đủ phần | Nhánh `feat/e5-ds-screens-a`, `docs/design/metrics-recovery.md` | Đọc mục 1–11 | Có route và tham số; thứ tự khối có `data-slot`; thành phần theo tên charts.md; chữ mọi nhãn; bốn mẫu cảnh báo **đúng chữ PO #94** và câu chung; trạng thái đầy đủ, có cảnh báo, đang học, `Không có dữ liệu`, `Thiết bị không hỗ trợ`, lỗi, đang tải; ánh xạ đủ 22 mã màn `recovery` và hai mã lấy qua xu hướng; phép tính màn đầu 402×874, 430×932; câu đọc; `Nhiệt độ da khi ngủ`, `Training Readiness` là `Thiết bị không hỗ trợ` |
| MT-96-02 | Thứ tự khối, màn đầu 402×874 | Mock `/chi-so/hoi-phuc?ngay=2026-12-01&khoang=30`, safe-area 62/34 | Đoạn đo, chụp `MT-96-02-402x874.png` và `-full` | `data-slot`: `back`, `title`, `summary`, `trends`, `night`, `abnormal-hr`, `details`, `related` (không có `alerts`); `fits = true`; `navTop` 776; `foldBottom` khoảng 764 (±24); **dải nền HRV thấy trọn trên thanh đáy** |
| MT-96-03 | Màn đầu 430×932 | Như trên, 430×932, safe-area 59/34 | Đoạn đo, chụp `MT-96-03-430x932.png` | `fits = true`; `navTop` 834; `foldBottom` khoảng 761 |
| MT-96-04 | **AC: dải nền cá nhân** | Mock như MT-96-02 (`trendHrv30Fixture`, `trendRestingHr7Fixture` với `?khoang=7`); lượt api `qa-day` `?ngay=2026-12-11` cho `Nhịp thở khi ngủ`; cả hai cỡ | Chụp thẻ `HRV đêm qua`, `Nhịp tim nghỉ` (`khoang=7`), `Nhịp thở khi ngủ` (`locator.screenshot()`) `MT-96-04a/b/c-…png` | Mỗi thẻ có **dải nền** đặc màu `chart-baseline` từ `baseline.low` tới `baseline.high`, hai mép nét đứt `text-subtle`, nằm dưới đường; chú giải `Nền của bạn 49–60 ms · 3 ngày không có dữ liệu` (HRV), `Nền của bạn 54–59 nhịp/phút` (nhịp tim nghỉ), dạng `Nền của bạn 13,4–14,6 nhịp thở/phút` (nhịp thở); dòng đọc số `58 ms` + `Thứ Ba, 01/12 · +4 ms so với nền`, `54 nhịp/phút` + `… · −2 nhịp/phút so với nền`; `data-state="full"` |
| MT-96-05 | Ngày thiếu không nối | Mock như MT-96-04, thẻ HRV, 402×874 | Phóng ảnh quanh ba ngày thiếu (`05/11`, `14/11`, `23/11`); chạm đúng `05/11` | Đường đứt tại ba ngày, không đoạn chéo nối qua, không điểm ở 0; vạch `unmeasured` ở đáy; dòng đọc số `—` và `Thứ Năm, 05/11 · Không có dữ liệu` |
| MT-96-06 | Thẻ cảnh báo: lời văn PO | Lượt api, bốn ngày của mục Chuẩn bị (hoặc mock `?kich-ban=alert` nếu đã nối); cả hai cỡ | Mở `?ngay=2026-12-11`, `2026-12-03`, `2026-11-26`, `2026-11-20`; chụp `MT-96-06a/b/c/d-…png` | Thẻ nằm trên thẻ tóm tắt. 11/12: tiêu đề **`HRV thấp hơn mức nền`**, mô tả **`HRV của bạn thấp hơn mức nền 3 ngày liên tiếp (09/12–11/12).`**, dòng số `… → … → … ms · nền … ms`. 03/12: **`Nhịp tim nghỉ cao hơn mức nền`**, **`Nhịp tim nghỉ cao hơn mức nền +n bpm trong 3 ngày liên tiếp.`** với `n` = mức vượt nhỏ nhất của 3 ngày so với `baseline` trong JSON. 26/11: **`Nhịp thở khi ngủ cao hơn mức nền`**, **`Nhịp thở khi ngủ cao hơn mức nền 2 đêm liên tiếp.`** 20/11: **`Nhiều chỉ số cùng lệch nền`**, **`Hôm nay có {n} chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.`** (ghi **Chặn** nếu hợp đồng chưa có số dấu hiệu, xem báo cáo `ds-screens-a`). Mọi ngày có đúng một câu **`Đây là so sánh với mức nền của bạn, không phải chẩn đoán.`** dưới thẻ cuối |
| MT-96-07 | Không chẩn đoán, không khuyên đi khám | Ảnh và DOM của MT-96-06 | `document.querySelector("main").innerText` lưu `MT-96-07.txt`; tìm `khám`, `bác sĩ`, `bệnh`, `ốm`, `cảm`, `sốt`, `nhiễm` | Không có từ nào trong danh sách; chữ `chẩn đoán` chỉ xuất hiện trong câu chung `… không phải chẩn đoán.` |
| MT-96-08 | Mức cảnh báo không chỉ bằng màu | MT-96-06, Achromatopsia; VoiceOver | Chụp `MT-96-08-402x874.png`; nghe tiêu đề thẻ | `illness` biểu tượng tam giác, ba mã còn lại vòng tròn chấm than; trình đọc đọc `Cảnh báo:` hoặc `Lưu ý:` trước tiêu đề; thẻ không có `role="alert"`, không nút tắt |
| MT-96-09 | Không cảnh báo từ một đêm | Lượt api: ngày `2026-11-21` (sau bộ 4, chỉ 20/11 lệch); `2026-12-10` (bộ 1 mới 2 ngày) | Mở hai ngày, chụp `MT-96-09a/b-402x874.png` | Không có thẻ `HRV thấp hơn mức nền` hay `Nhịp tim nghỉ cao hơn mức nền` ở cả hai ngày (chuỗi chưa đủ 3 ngày); không có khối `alerts` |
| MT-96-10 | Màn đầu khi có cảnh báo | MT-96-06 ngày 11/12, 402×874 | Đoạn đo với `FOLD` thẻ tóm tắt | `fits = true`; thẻ cảnh báo, câu chung, thẻ tóm tắt thấy trọn; `foldBottom` khoảng 536 khi một cảnh báo |
| MT-96-11 | Thẻ tóm tắt | Mock `?ngay=2026-12-01`, cả hai cỡ | Đọc ảnh MT-96-02/03 | Vòng `72` màu `recovery-good`, nhãn `Hồi phục tốt` có dấu tích; `Cập nhật lúc 14:02`; `HRV đêm qua 58 ms` + `+4 ms so với nền`; `Nhịp tim nghỉ 54 nhịp/phút` + `−2 nhịp/phút so với nền` (dấu `−` U+2212) |
| MT-96-12 | Sáu thẻ xu hướng | Mock `?ngay=2026-12-01`, 402×874; lượt api `qa-day` `?ngay=2026-12-11` | Cuộn mục `Xu hướng`, chụp `MT-96-12a/b-402x874-full.png`; bấm `7 ngày`, `90 ngày` | Đúng thứ tự `HRV đêm qua`, `Nhịp tim nghỉ`, `Nhịp thở khi ngủ`, `Hồi phục`, `SpO2 trung bình ngày`, `Body Battery cao nhất (Garmin)`; một bộ chọn; cột Hồi phục tô theo dải; Body Battery màu `text-subtle`; mock thẻ không có fixture hiện `Chưa có dữ liệu trong 30 ngày` cùng chiều cao; URL đổi `khoang=` bằng `replace` |
| MT-96-13 | Đêm qua, nhịp tim cao bất thường | Mock `?ngay=2026-12-01`, cả hai cỡ | Chụp `MT-96-13-…png`; chạm HRV trong đêm lúc 02:10 | `HRV trong đêm` trục theo giờ ngủ `00:00 02:00 04:00 06:00`, mặc định `58 ms` + `Trung bình đêm 30/11 → 01/12`, chạm → `… ms` + `02:10`; `SpO2 theo giờ` mặc định `96%` + `Trung bình ngày · thấp nhất 90%`; `Nhịp tim cao bất thường`: `Garmin ghi lại khi nhịp tim lúc nghỉ vượt 120 nhịp/phút.` + `Không có lần nào trong ngày này.` |
| MT-96-14 | Chi tiết, không hỗ trợ | Mock `?ngay=2026-12-01`, 402×874 | Cuộn tới `Chi tiết`, chụp `MT-96-14-402x874-full.png` | Năm nhóm `HRV`, `Nhịp tim nghỉ`, `SpO2`, `Nhịp thở ban ngày`, `Garmin không cung cấp`; `Khoảng nền HRV (Garmin) 48–63 ms` + `Để đối chiếu với nền của Kinetiq`; `HRV Status (Garmin) Cân bằng` (không `BALANCED`); **`Nhiệt độ da khi ngủ`, `Training Readiness`, `Thời gian hồi phục (Garmin)`** mỗi dòng `Thiết bị không hỗ trợ` + biểu tượng vòng gạch; dòng `Năng lượng và Body Battery` mở `/chi-so/stress?ngay=2026-12-01` |
| MT-96-15 | Đang học | Mock `?ngay=2026-12-01&kich-ban=learning`; lượt api `qa-dang-hoc`; cả hai cỡ | Chụp `MT-96-15a/b-…png`; đoạn đo | Vòng `5/14` cung xám + chip `Đang học cơ thể bạn (5/14 ngày)` (api: theo số ngày thật); `HRV đêm qua 41 ms`, `Nhịp tim nghỉ 63 nhịp/phút` không dòng so với nền; thẻ xu hướng **không** dải nền, không chữ "so với nền", chip đang học; không có thẻ cảnh báo; `fits = true`, `foldBottom` khoảng 748 |
| MT-96-16 | Không có dữ liệu | Mock `?ngay=2026-12-01&kich-ban=no-data` và `?ngay=2026-11-20` (mock trống), cả hai cỡ | Chụp `MT-96-16-…png`, `-full` | Vòng `—`, hai ô `—`; hai thẻ Đêm qua trống (`Chưa có HRV trong đêm`, `Chưa có SpO2 theo giờ ngày này`) cao bằng ca đầy đủ; `Chưa đặt ngưỡng nhịp tim cao trên Garmin.`; bốn nhóm chi tiết gộp `… · Không có dữ liệu`; nhóm `Garmin không cung cấp` vẫn đủ ba dòng; không chỗ nào hiện `0` thay cho thiếu |
| MT-96-17 | Lỗi, đang tải, URL | Lượt api: dừng API; CPU chậm 4×, `Slow 3G`; URL `?ngay=2026-12-20`, `?khoang=14` | Chụp `MT-96-17a/b-402x874.png` | Lỗi: `Không tải được dữ liệu` + `Thử lại`, khối 1–2 vẫn hiện; lỗi riêng một thẻ xu hướng giữ chiều cao; đang tải: khung xương, chữ ẩn `Đang tải Hồi phục…`; ngày tương lai chuyển về `/chi-so/hoi-phuc`; `khoang=14` hiện `30 ngày` |
| MT-96-18 | Không cuộn ngang, vùng chạm | Mock đầy đủ và lượt api có cảnh báo, cả hai cỡ | Đoạn đo, lưu `MT-96-18.json` | `scrollWidth === clientWidth`; `smallTargets` rỗng; vùng vẽ xu hướng ≥ 290×144, trong ngày ≥ 290×128; đoạn bộ chọn ≥ 123×44; dòng Liên quan ≥ 370×56 |
| MT-96-19 | Tương phản | Mọi ca | `node docs/design/contrast-check.mjs > MT-96-19.txt; echo "exit=$?" >> MT-96-19.txt` | `exit=0`; các cặp dùng trên màn có trong báo cáo: `text` trên `recovery-fair-soft` (14,09:1), trên `recovery-low-soft` (15,32:1), `recovery-fair` trên `recovery-fair-soft`, `danger` trên `recovery-low-soft`, nét `text` và mép `text-subtle` trên `chart-baseline`, `text-muted` trên `bg` |
| MT-96-20 | Trình đọc màn hình | VoiceOver Safari macOS rộng 402; mock đầy đủ và ngày 11/12 lượt api | Đi qua màn, Tab vào slider HRV rồi ← →; ghi `MT-96-20.txt` | Thẻ cảnh báo đọc trước thẻ tóm tắt: `Lưu ý: HRV thấp hơn mức nền … từ 09/12 tới 11/12 … Đây là so sánh với mức nền của bạn, không phải chẩn đoán.`; `Hồi phục 72%, hồi phục tốt.`; biểu đồ đọc `… Nền của bạn từ 49 tới 60 mili giây. 3 ngày không có dữ liệu.`; slider ngày thiếu `Thứ Năm, 05/11: không có dữ liệu`; `Nhiệt độ da khi ngủ: thiết bị không hỗ trợ.`; `svgNotHidden = 0` |
| MT-96-21 | Giảm chuyển động | Mock, `reducedMotion: "reduce"`, 402×874 | Mở màn, chụp ngay `MT-96-21-402x874.png`; đổi khoảng | Vòng ở giá trị cuối ngay; thẻ cảnh báo không trượt hay nhấp nháy; đổi khoảng chỉ mờ dần |
| MT-96-22 | Định dạng, chữ có dấu | Ảnh MT-96-02…16, phóng 200% | Đọc mọi số và chữ | `58 ms`, `+4 ms`, `−2 nhịp/phút`, `49–60 ms` (gạch en), `14,2 nhịp thở/phút`, `96%`, `(09/12–11/12)`, `+5 bpm` dạng `+n bpm` chỉ trong thẻ cảnh báo; không `14.2`, `AM/PM`; không chữ tiếng Anh ngoài `HRV`, `SpO2`, `HRV Status (Garmin)`, `Training Readiness`, `Body Battery`, `bpm` trong thẻ cảnh báo; dấu (`ồ`, `ễ`, `ặ`) không bị cắt |

## Tổng hợp

Ghi Đạt / Không đạt / Chặn từng ca vào `evidence/results-ui.md`. Lỗi đặc tả giao `ds-screens-a`; lỗi dựng giao
`fe-recovery-body`; ca `illness` bị chặn vì hợp đồng giao phiên điều phối. Khôi phục database từ
`kinetiq_e5_qaui.before.dump` sau khi xong các ca có SQL.
