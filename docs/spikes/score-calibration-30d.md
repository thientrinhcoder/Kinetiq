# Spike: hiệu chỉnh điểm Hồi phục, Giấc ngủ, Strain trên dữ liệu Garmin thật

Ngày chạy: 11/12/2026. Một người dùng (chủ dự án), key Garmin Personal API thật, database
`kinetiq_e3_real`, `algo_version` 1.1.0. Đối chiếu với bảng chỉ tiêu mục 12.3 của
[health-metrics-formula-spec.md](../health-metrics-formula-spec.md). Spike **không đổi tham số nào** ở
`packages/scoring/src/params/v1.ts`; phần cuối chỉ là đề xuất. Cách chạy lại và evidence: [manual test
68](../../plans/261210-1640-51-e3-core-scores/manual-tests/68-calibration-spike.md). Báo cáo chỉ chứa số
tổng hợp.

## Dữ liệu

| Mục | Số |
|---|---|
| Khoảng nạp | 19/09–11/12/2026, 84 ngày (28 ngày bằng `backfill:run`, 56 ngày cũ hơn bằng `sync:once`) |
| Ngày có HRV đêm | 76/84 (8 ngày Garmin không trả HRV) |
| Hồi phục có điểm | 69 ngày (7 ngày đầu nền HRV còn học; 8 ngày thiếu HRV chưa có dòng) |
| Giấc ngủ có điểm | 76 ngày (8 ngày không có giấc ngủ chính) |
| Strain có điểm | 84 ngày (1 ngày gắn `strain_not_computable`, loại khỏi chỉ tiêu Strain) |
| **Ngày đủ cả ba điểm** | **69 ngày**, vượt mốc 30 ngày |
| Độ tin cậy Hồi phục | `full` 62, `provisional` 7 |
| 30 ngày gần nhất (12/11–11/12) | 29 ngày đủ ba điểm (một ngày thiếu HRV) |

Hai cửa sổ cho ra cùng kết luận ở mọi chỉ tiêu có mục tiêu, trừ độ lớn: cột "84 ngày" dùng toàn bộ 69 ngày
đủ điểm, cột "30 ngày" chỉ dùng 12/11–11/12. Con số 30 ngày liên tục chỉ có 29 ngày đủ điểm nên mốc "30 ngày
đủ điểm" được thoả bởi cửa sổ 84 ngày.

## Kết quả theo chỉ tiêu 12.3

| Chỉ tiêu | Mục tiêu | 84 ngày | 30 ngày | Đánh giá |
|---|---|---|---|---|
| Dải xanh Hồi phục | 35–55% | 34,8% (n 69) | 31,0% (n 29) | Lệch nhẹ (84 ngày chỉ thiếu 0,2 điểm phần trăm; 30 ngày thiếu 4) |
| Dải vàng Hồi phục | 30–50% | 34,8% | 37,9% | Đạt |
| Dải đỏ Hồi phục | 10–20% | 30,4% | 31,0% | **Lệch**, cao hơn mục tiêu ~10 điểm |
| Spearman Hồi phục ↔ Body Battery sáng | ≥ 0,50 | 0,82 (n 69) | 0,88 (n 29) | **Đạt** rõ |
| Giấc ngủ % trung vị | 75–90 | 86,3 (n 76) | 83,9 (n 29) | Đạt |
| Strain ngày ít vận động (ngày không có buổi tập), trung vị | 2–6 | 0,5 (n 49) | 0,4 (n 17) | **Lệch**, thấp hơn mục tiêu |
| Strain buổi chạy 35–55 phút, trung vị | 8–12 | 4,9 (n 4) | 4,4 (n 2) | **Lệch**, nhưng mẫu quá nhỏ |
| Strain mọi buổi chạy (tham khảo) | 8–12 | 5,5 (n 15) | 4,8 (n 4) | Tham khảo |
| Spearman Giấc ngủ ↔ `vendor_score` Garmin | không có trong 12.3 | 0,50 (n 76) | 0,62 (n 29) | Tham khảo, tương quan vừa |
| Spearman Hồi phục ↔ năng lượng tự đánh giá 1–5 | ≥ 0,30 | chưa có số liệu | chưa có số liệu | Chờ điền `cam-nhan.csv` |

Các chỉ tiêu còn lại của 12.3 (Căng thẳng ↔ `stress.avg`, tỷ lệ dải "cao" so với Garmin, hai Spearman của
Năng lượng ↔ Body Battery, so Cirqa và Fenix cùng đêm) không nằm trong phạm vi spike này: bảng `scores` chỉ lưu ba loại
(`recovery`, `sleep`, `strain`) nên chưa có Căng thẳng và Năng lượng của mục 16 và 17, còn Cirqa và Fenix cần
hai thiết bị.

### Định nghĩa dùng trong script

- Hồi phục theo dải của `recoveryBand` (làm tròn rồi so 67 và 34); chỉ tính ngày có `value`. Dòng `value`
  hoặc `confidence` null (khi luồng cho phép lưu) được bỏ qua và đếm là "không tính được".
- Body Battery sáng: `daily_metrics.body_battery_max` của ngày thức dậy. Đây là xấp xỉ: Garmin không trả giá
  trị đúng lúc thức dậy, còn mức cao nhất thường đạt ngay sau giấc ngủ.
- Ngày ít vận động: ngày Strain không có buổi tập chính nào và không mang cờ `strain_not_computable`.
- Buổi chạy: buổi có loại chứa `running` (`running`, `trail_running`, `treadmill_running`), Strain của chính
  buổi đó; chỉ tiêu chính lấy buổi dài 35–55 phút cho gần "45 phút".

## Đọc kết quả

**Hồi phục bám sát Body Battery** (ρ 0,82 và 0,88, gấp rưỡi mục tiêu): thứ tự các ngày tốt, xấu của công thức
khớp thước đo của Garmin. Đây là bằng chứng chính cho thấy bốn đầu vào và trọng số 4.1 đang đúng hướng.

**Phân bố dải bị kéo xuống dưới**: trung vị Hồi phục 52, một phần tư dưới 31,6, nên đỏ chiếm 30,4% thay vì
10–20%. Bốn trong 21 ngày đỏ là ngày bị trần `cap_illness_signs` (an toàn, giữ nguyên). Bỏ bốn ngày đó vẫn còn
24,6% đỏ, vẫn trên mục tiêu. Xanh 34,8% sát ngưỡng 35%.

**Giấc ngủ ổn**: trung vị 86,3% (83,9% ở 30 ngày) nằm giữa 75–90, và có tương quan vừa với điểm ngủ của
Garmin (0,50 đến 0,62), hợp lý vì hai công thức khác nhau.

**Strain thấp hơn mục tiêu ở cả hai loại ngày**:

- Ngày không có buổi tập: Strain trung vị 0,5 (TRIMP trung vị 2,1, bước chân trung vị 4.482/ngày). Mục tiêu
  2–6 tương ứng TRIMP khoảng 9–35. Nhịp tim đi bộ thường không vượt ngưỡng dự trữ 0,30 của `trimpMinReserve`,
  nên phần lớn ngày này gần 0.
- Buổi chạy: 15 buổi, trung vị 38 phút, TRIMP trung vị 32, trong đó trung vị 56% thời gian ở vùng 2–3 và 0%
  ở vùng 4–5. Đây là các buổi chạy nhẹ. Buổi chuẩn trong spec (45 phút ở 150 bpm, TRIMP 87,8, Strain 9,8) nặng
  hơn khoảng 2,3 lần mỗi phút so với buổi chạy thật của người này (1,95 so với 0,85 TRIMP/phút). Vì vậy độ lệch
  này nhiều khả năng đến từ cường độ buổi chạy của người dùng hơn là từ thang `a`; chỉ 4 buổi (30 ngày: 2 buổi)
  rơi vào 35–55 phút nên chưa kết luận được.

## Đề xuất (không áp dụng trong spike này)

1. **Không đổi `a` và `c` của thang Strain.** Hạ `c` từ 25 xuống khoảng 7–10 sẽ kéo Strain buổi chạy thật
   lên 8–10 nhưng đẩy buổi chuẩn của spec (TRIMP 87,8) lên 14 trở lên, vỡ test vector mục 13. Chờ thêm buổi chạy
   35–55 phút (cần ít nhất 8–10 buổi) rồi đo lại.
2. **Strain ngày ít vận động: xem lại `trimpMinReserve` (0,30) trước, không đụng `c`.** Nếu sau 90 ngày trung vị
   vẫn dưới 2, thử backtest với ngưỡng thấp hơn (ví dụ 0,20) để đi bộ nhẹ có đóng góp, rồi so lại chỉ tiêu
   buổi chạy theo quy trình 12.2. Một lựa chọn khác là nới mục tiêu 2–6 cho người ít tập, cần chủ sản phẩm
   quyết định.
3. **Dải đỏ Hồi phục cao**: theo bảng 12.3 chỉnh `c` (hiện 0,25) trước, rồi mới `k`. Tăng `c` dịch toàn phân bố
   lên, giảm đỏ và tăng xanh. Chỉ nên làm sau khi có 90 ngày và backtest 12.2, vì 7 ngày `provisional` và giai
   đoạn nền mới học có thể làm lệch. Nên đọc cùng chỉ tiêu cảm nhận năng lượng trước khi chỉnh.
4. **Điền `cam-nhan.csv`** (mẫu có sẵn cột ngày của 69 ngày đủ điểm, cột năng lượng để trống) rồi chạy lại
   `scores:calibration -- --energy <đường dẫn csv>` để có chỉ tiêu Hồi phục ↔ cảm nhận, thước đo độc lập với
   Garmin, trước khi tin vào bất kỳ chỉnh tham số nào ở trên.
5. **Hồ sơ**: hồ sơ thử dùng năm sinh 1988 và giới `unspecified` (hệ số `b` 1,8). Strain phụ thuộc HRmax và `b`,
   nên nhập hồ sơ thật rồi tính lại trước khi chốt các đề xuất 1 và 2.
6. **Ngày thiếu HRV**: 8/84 ngày không có Hồi phục và hiện không có dòng nào để giải thích lý do. Khi luồng cho
   phép `value`/`confidence` null được hợp nhất, chạy lại script (đã bỏ qua và đếm dòng null) để tách "không
   tính được" khỏi "không có dòng".

## Hạn chế

- Một người, một thiết bị, 84 ngày: không đủ để kết luận phân bố dải của sản phẩm. Mục tiêu 12.3 là theo từng
  người, nên đây là bằng chứng của chính người này.
- Body Battery sáng là xấp xỉ bằng mức cao nhất trong ngày.
- Ngày thiếu HRV (8) và ngày thiếu giấc ngủ chính (8) bị loại khỏi chỉ tiêu liên quan.

## Kết quả sau khi hạ ngưỡng TRIMP (12/12/2026)

Theo đề xuất 2 ở trên, `trimpMinReserve` hạ từ 0,30 xuống 0,20 và `algo_version` lên 1.2.0 (mục 6.2 và 14
của spec). Cơ sở là [backtest ngưỡng TRIMP](../../plans/reports/backtest-261212-1550-strain-trimp-threshold.md)
trên cùng 84 ngày dữ liệu thật. Kết quả tính lại lịch sử và đo lại nằm trong
`plans/261212-1550-strain-daily-activity-and-energy-ring/evidence/strain-recompute.txt`.

| Chỉ tiêu | Mục tiêu | Trước (1.1.0) | Sau (1.2.0) |
|---|---|---|---|
| Strain ngày không có buổi tập, trung vị | 2–6 | 0,5 | chưa đo, chờ tính lại |
| Strain ngày có buổi tập, trung vị | không có trong 12.3 | 8,7 | chưa đo, chờ tính lại |

Các chỉ tiêu Hồi phục và Giấc ngủ không đổi vì không phụ thuộc TRIMP. Chỉ tiêu Strain buổi chạy
35–55 phút vẫn cần thêm buổi chạy mới để kết luận.
