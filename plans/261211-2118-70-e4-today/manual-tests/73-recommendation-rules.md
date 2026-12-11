# Manual test: luật khuyến nghị cố định (#73)

Phạm vi: `recommend()` và `evaluateAlerts()` trong `packages/scoring`, Spec §9, §10. Kiểm chứng bằng
script thuần tính toán, không cần database hay API. Agent QA chạy một lần, lưu toàn bộ đầu ra làm evidence
cho các ca dưới đây rồi đối chiếu từng ca theo tên.

## Chuẩn bị

1. Đứng ở thư mục gốc repo, đã `pnpm install` và `pnpm build` (các package đọc `dist` của nhau).
2. Chạy: `pnpm --filter @kinetiq/scoring recommend:demo > evidence/73/recommend-demo.txt; echo "exit=$?" >> evidence/73/recommend-demo.txt`.
3. Mỗi ca trong đầu ra có dạng `[PASS|FAIL] <tên ca>`, `kỳ vọng`, `thực tế`, headline, các dòng `items`, `skipped`.
   Mã thoát phải là 0 và dòng cuối là `Tổng: 58 ca, 0 FAIL.` (số ca có thể tăng khi thêm ca mới).
4. Với mỗi ca MT bên dưới, cắt phần đầu ra của các ca tương ứng vào `evidence/73/MT-73-NN.txt` (không có bí mật trong đầu ra).

Quy ước hiển thị trong kết quả mong đợi: số thập phân dấu phẩy (`10,5`), nghìn dấu chấm (`2.700 ml`), giờ `14:30`,
thời lượng `7g30p`, chuỗi `58 → 49 ms`. `headline` không quá 36 ký tự, `items[0]` không quá 70 ký tự.

## Ca kiểm thử

| Mã | Chuẩn bị, bước | Dữ liệu (tên ca trong đầu ra) | Kết quả mong đợi |
|---|---|---|---|
| MT-73-01 | Chạy script, đọc các ca `10.2 dòng 1` | Ốm (dấu hiệu sắp ốm); HRV thấp 3 ngày `52 → 50 → 49`; nhịp tim nghỉ `57 → 58 → 60`; nhịp thở `16,8 → 17,2` | Mỗi ca PASS; driver lần lượt `illness`, `hrv_low_streak`, `rhr_high_streak`, `resp_high`; `targetStrain` `{min: null, max: 8}`; dòng đầu có `Strain tối đa 8,0`; không có câu "nên đi khám" |
| MT-73-02 | Đọc ca `10.2 dòng 2` | Hồi phục 25 (đỏ), Strain mục tiêu đầu vào 5–12 | driver `recovery_red`, `targetStrain` `{min: null, max: 10}`, có `Đi bộ 30 phút vùng 1` và `giãn cơ 15 phút` |
| MT-73-03 | Đọc ca `10.2 dòng 3` | Hồi phục 55 (vàng), Strain mục tiêu 8,5–11,5 | driver `recovery_yellow`, `targetStrain` `{min: 8.5, max: 11.5}`, dòng `Vùng 2, 30–45 phút … Strain 8,5–11,5` |
| MT-73-04 | Đọc ca `10.2 dòng 4` và `dòng 5` | Hồi phục 78, ACWR 1,05; ACWR 1,45 | `recovery_green` với `Vùng 4–5 môn chạy bộ …`; `recovery_green_high_load` với `Vùng 2 dài thay vì cường độ cao` |
| MT-73-05 | Đọc ca `10.2 dòng 6` (hai ca: dải xanh, dải vàng) | Strain hai ngày cuối 15 và 14,5; dải vàng với Strain mục tiêu 10,5–13,4 | Dải xanh: `strain_streak`, `{min: null, max: 12}`, `highStrainStreakDays` 2. Dải vàng: giữ `recovery_yellow`, `{min: 10.5, max: 12}` |
| MT-73-06 | Đọc các ca `biên ACWR`, `biên Strain`, `biên ngày thiếu Strain` | ACWR 1,3 và 1,31; Strain 14 và 14 (chuỗi), 15 rồi 13,9, một ngày 14, ngày thiếu | 1,3 là `recovery_green`, 1,31 là `recovery_green_high_load`; Strain đúng 14 tính vào chuỗi (`strain_streak`); 13,9, một ngày, ngày thiếu: không chuỗi, `highStrainStreakDays` 0 hoặc 1 |
| MT-73-07 | Đọc các ca `10.3` và `biên nợ ngủ`, `biên độ đều` | Nợ ngủ 95, 60, 61 phút; độ đều 62, 70, 69 | Nợ 95: `Nợ ngủ 1g35p: lên giường sớm hơn 30 phút trong 3 đêm tới`; nợ 60 không có dòng nợ ngủ, 61 có. Độ đều 62: `lệch trung bình khoảng 34 phút: giữ giờ dậy cố định`; 70 không có dòng, 69 có |
| MT-73-08 | Đọc các ca `biên z HRV`, `HRV thấp chỉ 2 ngày` và `10.4` | z HRV đúng −1,0 ba ngày; z gần −0,99 một ngày; chỉ 2 ngày thấp; dải đỏ do giấc ngủ (điểm ngủ 40), do HRV (z −2), dải vàng ngủ kém | z đúng −1,0: bật `hrv_low_streak`; −0,99 và 2 ngày: không bật. Đỏ do giấc ngủ có `Ngủ trưa 20 phút trước 15:00`; đỏ do HRV và vàng không có |
| MT-73-09 | Đọc các ca `biên nhịp tim nghỉ`, `biên nhịp thở` | Nhịp nghỉ μ + 5 (σ nhỏ), μ + 4, σ = 3 ngưỡng 58; nhịp thở μ + 1,5 và μ + 1,4 | Đúng ngưỡng thì bật, thấp hơn thì không; σ = 3 dùng 2σ = 6 nên ngưỡng 58 |
| MT-73-10 | Đọc các ca `10.5` | 70 kg + 1 giờ; 68 kg + 0,5 giờ; giờ ngủ 22:30 và 00:30; không cân nặng | 2.700 ml và 2.340 ml; hạn `14:30`/`19:30`, giờ ngủ 00:30 cho `16:30`/`21:30`; không cân nặng: không có dòng nước, `facts.skipped` có `water`; không có calo, thực đơn, liều lượng |
| MT-73-11 | Đọc các ca `ưu tiên` | Ốm + HRV; HRV + đỏ; HRV + nhịp nghỉ; đỏ + chuỗi Strain; chuỗi Strain + tải cao | `illness`; `hrv_low_streak` (`max` 8); `hrv_low_streak` với cả hai dòng HRV và nhịp tim nghỉ; `recovery_red` (`max` 10); `strain_streak` |
| MT-73-12 | Đọc các ca `thiếu` và `insufficient_data` | Thiếu giờ ngủ, tải, Strain mục tiêu, nợ ngủ, độ đều, một số đo nhịp tim nghỉ, nền HRV đang học, không có Hồi phục | Luật thiếu đầu vào bị bỏ và có trong `facts.skipped`; không có Hồi phục: `status` `insufficient_data`, driver `none`, headline `Chưa đủ dữ liệu để gợi ý`, `targetStrain` null; mọi ca có `stress_energy`, `journal_habits` trong skipped |
| MT-73-13 | Đọc các ca `lỗi:` | Hồi phục 120, dải không khớp điểm, cân nặng 0, giờ ngủ `25:00`, ngày `11/12/2026` | Cả 5 ca PASS với "ném RangeError" |
| MT-73-14 | Đọc dòng cuối và so toàn bộ đầu ra với lần chạy thứ hai | Chạy script hai lần | Dòng `cùng đầu vào cho cùng kết quả` là PASS; hai lần chạy cho đầu ra giống nhau từng dòng (`diff` rỗng) |
| MT-73-15 | Đọc `headline` và dòng đầu trong mọi ca | Mọi bộ đầu vào | Không ca nào FAIL vì độ dài; headline ≤ 36, dòng đầu ≤ 70 ký tự; mọi kết quả hợp lệ với `RecommendationSchema` |
