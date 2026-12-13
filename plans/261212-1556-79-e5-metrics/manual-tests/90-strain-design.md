# Manual test #90: thiết kế màn Strain, thanh vùng nhịp tim, chi tiết hoạt động

Đặc tả: [`docs/design/metrics-strain.md`](../../../docs/design/metrics-strain.md) (gọi tắt "đặc tả"); khung chung
[`metrics-sleep.md`](../../../docs/design/metrics-sleep.md) §1; biểu đồ
[`charts.md`](../../../docs/design/charts.md) §5.5, §7, §8. AC story: **nhãn `Vùng 2 · 32p`**. Kèm AC các story FE
liên quan mà thiết kế phải cho phép kiểm: tải 7/28 chỉ hiện khi đủ 28 ngày (#91); không request nào chứa toạ độ
(#92, chốt PO #89).

MT-90-01 chạy ngay trên nhánh `feat/e5-ds-screens-a`. Các ca còn lại chạy trên màn thật sau khi luồng
`fe-sleep-strain` dựng `/chi-so/strain` và `/chi-so/hoat-dong/[id]`, đợt 3 đã merge.

## Chuẩn bị

Như [MT-86 "Chuẩn bị"](86-sleep-design.md#chuẩn-bị-dùng-chung-cho-mt-86-mt-90-mt-96) (lượt mock và lượt api,
cổng 4955 và 4954, database `kinetiq_e5_qaui`, tài khoản `qa-day` 90 ngày và `qa-dang-hoc` 5 ngày, Playwright,
safe-area, đoạn đo). Ảnh, số đo ở `evidence/90/MT-90-NN-…`. Mốc màn đầu:

- Màn Strain: `FOLD = '[data-slot="activities"] li:nth-of-type(2)'`.
- Chi tiết hoạt động: `FOLD = '[data-slot="zones"] [data-chart="hr-zones"] button:nth-of-type(2)'`.

**Dữ liệu cho AC `Vùng 2 · 32p`.** Fixture màn Strain đã có Vùng 2 `32p` (tổng `1g25p`); buổi chạy `9p`. Để kiểm AC trên chi tiết buổi tập, ca AC chạy
lượt api với một buổi tập có đúng 1.920 giây ở vùng 2. Sau khi sao lưu database (MT-86 bước 3), chọn ngày
`2026-12-10` của `qa-day` có ít nhất một buổi tập:

```sh
db() { docker exec kinetiq-postgres psql -U postgres -d kinetiq_e5_qaui -tA -c "$1"; }
UID_DAY=$(db "select id from \"user\" where email = '<địa chỉ qa-day>'")
ACT=$(db "select source_activity_id from activities where user_id = '$UID_DAY'
          and (start_at at time zone 'Asia/Ho_Chi_Minh')::date = '2026-12-10' order by start_at limit 1")
db "update activities set hr_zone_1_seconds = 900, hr_zone_2_seconds = 1920, hr_zone_3_seconds = 1320,
       hr_zone_4_seconds = 780, hr_zone_5_seconds = 180
     where user_id = '$UID_DAY' and source_activity_id = '$ACT'"
db "update activities set hr_zone_1_seconds = 0, hr_zone_2_seconds = 0, hr_zone_3_seconds = 0,
       hr_zone_4_seconds = 0, hr_zone_5_seconds = 0
     where user_id = '$UID_DAY' and (start_at at time zone 'Asia/Ho_Chi_Minh')::date = '2026-12-10'
       and source_activity_id <> '$ACT'"
```

Lưu lệnh và kết quả vào `MT-90-04.txt`. Gọi `GET /api/metrics/strain?date=2026-12-10` và
`GET /api/activities/<activityId>` bằng cookie trong tệp jar ở `$MT`, lưu body vào `MT-90-04.json` (che header):
`hrZones[1]` phải là `{ "zone": 2, "minutes": 32 }` ở cả hai. Nếu API không đọc vùng từ bảng `activities` thì ca
này ghi **Chặn**, kèm tên bảng API thật đọc, và báo luồng `be-metrics-api`.

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-90-01 | Đặc tả đủ phần | Nhánh `feat/e5-ds-screens-a`, `docs/design/metrics-strain.md` | Đọc mục 1–4 | Có route và tham số của hai màn; thứ tự khối có `data-slot`; tên thành phần theo charts.md (`Thanh vùng nhịp tim`, `Đường cong trong ngày 24 giờ`, `Ô Chưa hỗ trợ bản đồ`, `Bộ chọn khoảng`, `Biểu đồ xu hướng`); chữ mọi nhãn; trạng thái đầy đủ, đang học, `Không có dữ liệu`, `Thiết bị không hỗ trợ`, lỗi, đang tải, `404`; ánh xạ đủ 14 mã `strain` và 53 mã `activity`; hai phép tính màn đầu ở 402×874 và 430×932; câu đọc; ví dụ `Vùng 2 · 32p` |
| MT-90-02 | Thứ tự khối, màn đầu 402×874 | Mock `/chi-so/strain?ngay=2026-12-01`, safe-area 62/34 | Đoạn đo, chụp `MT-90-02-402x874.png` và `-full` | `data-slot` từ trên xuống: `back`, `title`, `summary`, `activities`, `zones`, `heart-rate`, `load`, `trends`; `fits = true`; `navTop` 776; `foldBottom` khoảng 632 (±24) |
| MT-90-03 | Màn đầu 430×932 | Như trên, 430×932, safe-area 59/34 | Đoạn đo, chụp `MT-90-03-430x932.png` | `fits = true`; `navTop` 834; `foldBottom` khoảng 629; hàng `Vùng 1` thấy trọn |
| MT-90-04 | **AC: nhãn `Vùng 2 · 32p`** | Lượt api, `qa-day`, ngày `2026-12-10` đã sửa vùng (mục Chuẩn bị); cả hai cỡ | Mở `/chi-so/strain?ngay=2026-12-10`, chạm hàng `Vùng 2`, chụp `MT-90-04a-…png`; mở chi tiết buổi đã sửa, chạm `Vùng 2`, chụp `MT-90-04b-…png` | Mặc định `Tổng 1g25p trong năm vùng`; năm hàng `15p`, `32p`, `22p`, `13p`, `3p`; sau chạm dòng đọc số đúng **`Vùng 2 · 32p`** (dấu `·` U+00B7, khoảng trắng hai bên), dòng phụ `<mốc 2>–<mốc 3 − 1> nhịp/phút · Nền hiếu khí` theo hồ sơ nhịp tim của `qa-day` (không có hồ sơ: chỉ `Nền hiếu khí`); hàng có nền `surface-raised`, `aria-pressed="true"` |
| MT-90-05 | Định dạng nhãn vùng với fixture | Mock `?ngay=2026-12-01`; `/chi-so/hoat-dong/act-20261201-0612`; cả hai cỡ | Chạm `Vùng 2` ở hai màn, chụp `MT-90-05a/b-…png` | Màn Strain `Vùng 2 · 32p`, `Tổng 1g25p trong năm vùng`; buổi chạy `Vùng 2 · 9p`, `Tổng 42p trong năm vùng`; dòng phụ `129–146 nhịp/phút · Nền hiếu khí` (mốc `hrZoneFloors` của màn Thể lực) |
| MT-90-06 | Thẻ tóm tắt Strain | Mock `?ngay=2026-12-01`, cả hai cỡ | Đọc ảnh MT-90-02/03 | Vòng `12,4`, nhãn `Vừa` + biểu tượng hai vạch, `+1,6 so với nền`, `Cập nhật lúc 14:02`; ô `Strain mục tiêu 11,1–14,1` màu `strain`, `Phút vận động mạnh 28p`, `Phút vận động vừa 34p`, `Mục tiêu phút vận động trong tuần 2g30p` |
| MT-90-07 | Danh sách hoạt động và điều hướng | Mock `?ngay=2026-12-01`, 402×874 | Đọc hai dòng; bấm dòng đầu; bấm `Strain` ở khối quay lại | Dòng `Chạy bộ buổi sáng` / `Chạy bộ · 06:12 · 42p` / `8,9` + `Strain` + mũi tên; dòng `Tập sức mạnh` / `17:45 · 35p` / `6,1`; bấm mở `/chi-so/hoat-dong/act-20261201-0612`; quay lại tới `/chi-so/strain?ngay=2026-12-01` |
| MT-90-08 | Tải 7/28 đủ và chưa đủ 28 ngày | Mock `?ngay=2026-12-01` và `?…&kich-ban=learning`; lượt api `qa-dang-hoc` (5 ngày); cả hai cỡ | Cuộn tới `Tải luyện tập` và `Xu hướng`, chụp `MT-90-08a/b/c-…png` | Đủ: `Tải 7 ngày 86 TRIMP`, `Tải 28 ngày 79 TRIMP`, `Tỷ lệ tải 7/28 ngày 1,09` + badge `Tối ưu` + `Tải 7 ngày cao hơn 28 ngày 9%`; có thẻ xu hướng `Tỷ lệ tải 7/28 ngày`. Chưa đủ (learning, `qa-dang-hoc`): `Tải 7 ngày` có số, **không** có dòng `Tải 28 ngày`, **không** số tỷ lệ, dòng `Tỷ lệ tải 7/28 ngày` + `Hiện khi có đủ 28 ngày dữ liệu.`; **không** có thẻ xu hướng tỷ lệ, không khoảng trống giữ chỗ |
| MT-90-09 | Trường không hỗ trợ | Mock đầy đủ, 402×874 | Đọc khối `Tải luyện tập` | Ba dòng `Training Status`, `Acute Load (Garmin)`, `Tỷ lệ tải (Garmin)` đều `Thiết bị không hỗ trợ` + biểu tượng vòng gạch; vẫn hiện ở ca `no-data` và `learning` |
| MT-90-10 | Nhịp tim trong ngày | Mock đầy đủ, cả hai cỡ | Chụp thẻ `MT-90-10-…png`; chạm 06:30 | Mặc định `48–171 nhịp/phút` + `Thấp nhất và cao nhất trong ngày`; đường `strain` 1,5px; dải trạng thái có Ngủ, Vận động; chạm 06:30 → `152 nhịp/phút`, `06:30 · Vận động` |
| MT-90-11 | Chi tiết buổi chạy | Mock `/chi-so/hoat-dong/act-20261201-0612`, cả hai cỡ, safe-area | Đoạn đo (`FOLD` hàng Vùng 2), chụp `MT-90-11-…png` và `-full` | `data-slot`: `back`, `title`, `summary`, `zones`, `route`, `power-zones`, `splits`, `best-splits`, `plan`, `details`; `h1` `Chạy bộ buổi sáng`, phụ `Chạy bộ · Thứ Ba, 01/12 · 06:12`; vòng `8,9` `Nhẹ`; ô `Thời lượng 42p`, `Quãng đường 7,4 km`, `Tốc độ trung bình 5:42/km`, `Nhịp tim trung bình 152 nhịp/phút`, `Calo 486 kcal`, `Hiệu quả tập hiếu khí 3,4` + `Tempo`; `fits = true`, `foldBottom` khoảng 714 (402) và 711 (430) |
| MT-90-12 | Ô bản đồ, các đoạn, thời gian tốt nhất, giáo án | Như MT-90-11, 402×874 | Cuộn, chụp `MT-90-12-402x874-full.png` | Mục `Đường chạy` có ô cao 120: `Chưa hỗ trợ bản đồ` + `Kinetiq không tải và không lưu toạ độ GPS của buổi tập.`, không ảnh bản đồ; `Các đoạn`: `Chạy · 8 đoạn` / `7,1 km · 5:22/km · 155 nhịp/phút` / `38p`, `Đi bộ · 7 đoạn` / `0,3 km · 11:20/km · 124 nhịp/phút` / `3p`, `Đứng nghỉ · 3 đoạn` / `118 nhịp/phút` / `1p`; `Thời gian tốt nhất`: `1 km 5:12`, `1 dặm 8:35`, `5 km 28:08`; `Giáo án`: `Mức tuân thủ giáo án 92%`, `Bước 1 · Khởi động` / `10p · Vùng 1`, `Bước 2 · Bài chính` / `25p · Vùng 3`, `Bước 3 · Thả lỏng` / `7p`; không chữ thô `RWD_RUN`, `warmup` |
| MT-90-13 | Chi tiết buổi sức mạnh | Mock `/chi-so/hoat-dong/act-20261201-1745`, cả hai cỡ | Chụp `MT-90-13-…png` và `-full` | `h1` `Tập sức mạnh`; ô `Tải cơ bắp 3.300 kg`, `Nhịp tim cao nhất 149 nhịp/phút`; **có** ô `Chưa hỗ trợ bản đồ`; **không** có khối `Vùng công suất`; `Bài tập sức mạnh`: `Squat` / `4 hiệp · 32 lần · tối đa 60 kg` / `1.680 kg`, `Đẩy ngực` / `4 hiệp · 36 lần · tối đa 50 kg` / `1.620 kg`, `Kéo xà` / `3 hiệp · 24 lần`; nhóm `Động lực chạy` gộp một dòng `Không có dữ liệu cho buổi tập này` |
| MT-90-14 | Buổi Cirqa không có công suất | Mock `/chi-so/hoat-dong/act-20261201-0705`, cả hai cỡ | Chụp `MT-90-14-…png` | `h1` `Đi bộ`; ô `Tốc độ trung bình 11:25/km`, `Hiệu quả tập hiếu khí —`; khối công suất `Không có dữ liệu vùng công suất` (không phải `0p`, không phải `Thiết bị không hỗ trợ`); vùng nhịp tim `Vùng 1 20p`, `Vùng 2 8p`, ba vùng còn lại `0p` có rãnh không thanh |
| MT-90-15 | Không request toạ độ, bản đồ | Lượt api, `qa-day`, mở ba trang chi tiết hoạt động và màn Strain | Ghi mọi request (Playwright `page.on("request")`) và body phản hồi vào `MT-90-15.txt`; `grep -Eic 'lat|lon|latitude|longitude|tile|maps' MT-90-15.txt` | Không request nào tới dịch vụ bản đồ hay host ngoài Kinetiq; không URL, body hay phản hồi nào có khoá `lat`, `lon`, `latitude`, `longitude` (đếm = 0) |
| MT-90-16 | Không tìm thấy buổi tập | Mock và api: `/chi-so/hoat-dong/khong-co-buoi-nay`; api: `activityId` của `qa-dang-hoc` khi đăng nhập `qa-day` | Chụp `MT-90-16-402x874.png` | Liên kết `Strain`; `Không tìm thấy buổi tập` + `Buổi tập này không có hoặc không thuộc tài khoản của bạn.` + nút `Về Strain`; không lộ tên buổi của người khác |
| MT-90-17 | Đang học, không có dữ liệu | Mock `?ngay=2026-12-01&kich-ban=learning` và `…&kich-ban=no-data`, cả hai cỡ | Chụp `MT-90-17a/b-…png`, cuộn hết `-full` | Learning: vòng `8,7` `Nhẹ`, chip `Đang học cơ thể bạn (5/14 ngày)`, `Strain mục tiêu —`, `Chưa có hoạt động`, `Không có dữ liệu vùng nhịp tim`, thẻ xu hướng không dải nền. No-data: vòng `—`, bốn ô `—`, `Chưa có hoạt động` + `Ngày này không có buổi tập nào.`, nhịp tim trong ngày `Chưa có dữ liệu nhịp tim ngày này`; các thẻ biểu đồ giữ chiều cao ca đầy đủ |
| MT-90-18 | Lỗi, đang tải | Lượt api: dừng API rồi mở `/chi-so/strain`; CPU chậm 4×, `Slow 3G` rồi bấm dòng hoạt động | Chụp `MT-90-18a/b-402x874.png` | Lỗi: `Không tải được dữ liệu` + `Thử lại`; chi tiết lỗi: `Không tải được buổi tập`; đang tải: khung xương đúng chiều cao, chữ ẩn `Đang tải buổi tập…` |
| MT-90-19 | Không cuộn ngang | Mock, hai màn, cả hai cỡ | Đoạn đo | `scrollWidth === clientWidth`; dòng hoạt động, mô tả đoạn, tên bài sức mạnh xuống dòng, không tràn |
| MT-90-20 | Vùng chạm | Mock, hai màn, 402×874 | Đoạn đo, lưu `MT-90-20.json` | `smallTargets` rỗng; dòng hoạt động ≥ 370×56; hàng vùng 338×44; `‹ ›` 44×44; đoạn bộ chọn ≥ 123×44 |
| MT-90-21 | Tương phản, màu | Mọi ca | `node docs/design/contrast-check.mjs > MT-90-21.txt`; Achromatopsia, chụp `MT-90-21-402x874-full.png` | 0 cặp không đạt (`strain` trên `surface`, `strain` trên `ring-track`, `text-subtle` trên `surface-raised`); không màu: vẫn đọc được vùng qua nhãn `Vùng n`, dải Strain qua chữ và vạch, hàng đang chọn qua nền và dòng đọc số |
| MT-90-22 | Trình đọc màn hình | VoiceOver Safari macOS rộng 402, mock | Đi qua hai màn, ghi `MT-90-22.txt` | `Strain 12,4 trên 21, mức Vừa.`, `Strain mục tiêu từ 11,1 đến 14,1.`; dòng hoạt động đọc một câu kèm `Xem chi tiết.`; vùng `Vùng 2, 24 phút, nền hiếu khí`; ô bản đồ đọc đủ ba dòng chữ; tỷ lệ tải đọc `Tỷ lệ tải 7 trên 28 ngày 1,09, mức Tối ưu. …`; tốc độ đọc `5 phút 42 giây mỗi ki lô mét` |
| MT-90-23 | Giảm chuyển động | Mock, `reducedMotion: "reduce"`, 402×874 | Mở hai màn, chạm hàng vùng, đổi khoảng | Vòng ở giá trị cuối ngay; thanh vùng không mọc; đổi khoảng chỉ mờ dần |
| MT-90-24 | Định dạng, chữ có dấu | Ảnh MT-90-02…17, phóng 200% | Đọc mọi số | `12,4`, `11,1–14,1`, `+1,6`, `2g30p`, `86 TRIMP`, `1,09`, `7,4 km`, `5:42/km`, `3.300 kg`, `1.680 kg`, `−11`; không `12.4`, `3,300`; không chữ tiếng Anh ngoài `Strain`, `TRIMP`, `Training Status`, `Acute Load (Garmin)`, `Squat`, `Tempo`; dấu tiếng Việt không bị cắt |

## Tổng hợp

Ghi Đạt / Không đạt / Chặn từng ca vào `evidence/results-ui.md`. Lỗi đặc tả giao `ds-screens-a`; lỗi dựng giao
`fe-sleep-strain`; ca MT-90-04 bị chặn vì nguồn vùng nhịp tim giao `be-metrics-api`. Sau khi xong, khôi phục
database từ bản sao lưu `kinetiq_e5_qaui.before.dump` nếu lượt QA khác cần dữ liệu gốc.
