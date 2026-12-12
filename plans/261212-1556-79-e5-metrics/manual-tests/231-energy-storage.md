# Manual test #231 (phần lưu): Năng lượng tính tuần tự và lưu theo ngày (BE)

AC phần lưu của #231: số dư mang sang ngày sau; dữ liệu về muộn ngày D thì tính lại D … hôm nay; ba ngày đầu
`Đang hiệu chỉnh`. Công thức thuần đã có ở [231-energy-formula.md](./231-energy-formula.md). Luồng
`be-derived`; báo cáo [be-derived-report.md](../reports/be-derived-report.md).

Agent phát triển chạy thử 12/12/2026 trên `kinetiq_e5_derived`, giả lập cổng 4943: MT-231S-01 … MT-231S-05
**đạt**. Agent QA chạy lại, lưu `evidence/231/MT-231S-NN.txt`. Evidence không chép số đo sức khoẻ ngoài
giai đoạn hiệu chỉnh, ngày và `computed_at`.

## Chuẩn bị

Giống [224-stress-storage.md](./224-stress-storage.md) mục Chuẩn bị (cùng database, máy chủ giả lập, worker,
hàm `psql_admin`, `w`, `snap`, `diffsnap`), đã chạy MT-224-01 và MT-224-02 (30 ngày spike đã đồng bộ, job
`recompute-derived` đã xong).

## Các ca

| Mã | Bước | Dữ liệu | Kết quả mong đợi |
|---|---|---|---|
| MT-231S-01 | **Ba ngày đầu**: `psql_admin -Atc "select metric_date, calibration->>'stage', calibration->>'daysCollected', calibration->>'daysRequired' from derived_days where user_id='mt224-owner' and kind='energy' order by 1 limit 5"` | Ngày đầu có mẫu 16/10 | `2026-10-16\|calibrating\|0\|3`, `2026-10-17\|calibrating\|1\|3`, `2026-10-18\|calibrating\|2\|3` (giao diện `Đang hiệu chỉnh` 0/3, 1/3, 2/3), `2026-10-19\|ready\|3\|3`, `2026-10-20\|ready\|4\|3`; khớp `energyCalibrationForDay(1…4)` |
| MT-231S-02 | **Số dư mang sang**: `psql_admin -Atc "select count(*), count(*) filter (where round((carry->>'level')::numeric,4) = round((summary->>'atBed')::numeric,4)) from derived_days where user_id='mt224-owner' and kind='energy'"` | 30 ngày | `30\|30`: `carry.level` của mọi ngày đã đóng bằng `atBed` (giờ đi ngủ). Việc ngày sau bắt đầu từ số dư này (không đặt lại 50 mỗi sáng) kiểm ở MT-231S-05. Điểm đầu `series` của ngày sau là mốc 10 phút đầu tiên sau giờ ngủ nên có thể khác `carry.level` một bước tính; không so trực tiếp |
| MT-231S-03 | **Dữ liệu về muộn**: kết quả `diffsnap before after` của MT-224-05 | 05/11 đổi | Năng lượng: đúng các ngày `2026-11-05` … `2026-11-14` (ngày cuối có dữ liệu) có `computed_at đổi`; `2026-11-04` trở về trước giữ nguyên. Worker in `recompute-derived: … xong 2026-11-05…<hôm nay>, … Năng lượng ghi 10` |
| MT-231S-04 | **Không bịa số**: `psql_admin -Atc "select count(*) from derived_days where user_id='mt224-owner' and kind='energy' and metric_date > '2026-11-14'"` | Spike hết 14/11, hôm nay 12/12 | `0`: ngày không có mẫu nhịp tim không có dòng (vẫn được tính trong bộ nhớ để đếm khoảng thiếu 24 giờ cho số dư) |
| MT-231S-05 | **Tính từ số dư đã lưu**: `w derived:recompute -- --user mt224-owner --from 2026-11-10`; `psql_admin -Atc "select min(metric_date), max(metric_date), count(*) from derived_days where user_id='mt224-owner' and kind='energy' and computed_at > now() - interval '2 minutes'"` | Dòng 09/11 đã có `carry` | Lệnh in `Khoảng tính 2026-11-10 … <hôm nay>`; truy vấn trả `2026-11-10\|2026-11-14\|5` (bắt đầu từ `carry` ngày 09/11, không tính lại từ 16/10) |
| MT-231S-06 | **Khoá theo người dùng**: mở hai terminal, chạy cùng lúc `w derived:recompute -- --user mt224-owner --from 2026-10-15` ở cả hai | Như trên | Cả hai thoát 0; lần chạy sau chờ khoá `pg_advisory_xact_lock` của lần trước rồi mới đọc (thời gian in ở dòng `Khoảng tính … trong N ms` của một lần lớn hơn rõ rệt nếu hai lần chồng nhau); số dòng `energy` vẫn 30, không lỗi khoá duy nhất |
| MT-231S-07 | Giấc ngủ trưa (sau khi merge `day_series` loại `nap`): ngày có giấc trưa 13:00–13:40 | Như MT-224-08 | Bước 13:00–13:38 của Năng lượng nạp `0,5 × nạp_ngủ` (chuỗi đi lên trong khoảng này); chưa có dòng `nap` thì như không ngủ trưa |
