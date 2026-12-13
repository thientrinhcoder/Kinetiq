# Backtest Căng thẳng, Trạng thái tập luyện và Sẵn sàng tập trên dữ liệu Garmin thật

Ngày 13/12/2026. Database `kinetiq_e3_real` (84 ngày, 19/09 đến 11/12/2026), chỉ đọc. Mọi con số dưới đây lấy
từ ba script đã chạy; kết quả thô nằm cạnh script ở
[`evidence/`](../261213-1020-stress-training-readiness/evidence/). Bản nháp spec: mục 16.1, 19, 20 của
[`docs/health-metrics-formula-spec.md`](../../docs/health-metrics-formula-spec.md), đều đánh dấu "Đề xuất, chờ duyệt".

## Kết luận

1. **Căng thẳng: giữ nguyên tham số §16 hiện tại** (làm mượt 10 phút, x0 0,04, x1 0,26, ngưỡng vận động 0,30) và
   tách ngưỡng này khỏi ngưỡng TRIMP 0,20. Phương án này đạt cả hai chỉ tiêu §12.3 với biên rộng: Spearman 0,756
   (chỉ lúc thức) và chênh dải "cao" +3,6 điểm phần trăm. Phương án dùng chung ngưỡng 0,20 với Strain chỉ đạt khi
   chỉnh thêm x1 = 0,22 và đạt sát nút (Spearman 0,602 so với chỉ tiêu 0,60); x1 0,26 đạt về số nhưng dải "cao" trống,
   x1 0,18 và 0,16 không đạt.
   **Có phương án đạt, nên không phải nới chỉ tiêu.** Đây là việc chủ dự án chọn, xem câu hỏi 1.
2. **Trạng thái tập luyện:** bảy nhãn từ ACWR của Training Load Garmin từng buổi, xu hướng VO2 max và HRV Status.
   Nhãn thô nhảy 32 lần trong 55 lần chuyển ngày nên đề xuất giữ nhãn hiển thị tới khi 3 ngày liên tiếp cùng kết quả
   (còn 6 lần đổi). Không có số Garmin để đối chiếu; VO2 max chưa có trong database nên backtest chạy với "không rõ".
3. **Sẵn sàng tập:** sáu thành phần, trọng số khởi đầu 0,30 / 0,10 / 0,10 / 0,15 / 0,25 / 0,10. Trên 69 ngày: trung vị
   67,2; Spearman với Hồi phục 0,793 (đủ khác nhau theo tiêu chí ≤ 0,90), với Body Battery 0,772.

## Cách chạy lại

Cần container `kinetiq-postgres` đang chạy; script chỉ đọc, không cần mật khẩu trong lệnh.

```bash
E=plans/261213-1020-stress-training-readiness/evidence
$E/extract.sh /tmp/kinetiq-bt                                                        # xuất CSV từ DB (chỉ đọc)
python3 $E/stress-backtest.py   /tmp/kinetiq-bt > $E/stress-backtest-output.txt
python3 $E/training-backtest.py /tmp/kinetiq-bt > $E/training-backtest-output.txt
python3 $E/spec-vectors-check.py                                                      # kiểm test vector §19, §20
```

| Tệp | Việc |
|---|---|
| `extract.sh` | SQL: `hr_samples`, `sleeps`, `activities` (+ `activityTrainingLoad` từ `raw_payloads`), `scores`, `daily_metrics`, `daily-summaries` (khử trùng theo ngày, bản `fetched_at` mới nhất), `hrv-daily` |
| `stress-backtest.py` | Tái tạo S(t), so với `stress.*` của Garmin, lưới tham số |
| `training-backtest.py` | Ba nguồn tải, ACWR, nhãn §19, điểm §20 |
| `spec-vectors-check.py` | Cài đặt độc lập kiểm mọi test vector số trong §19 và §20 (đã chạy: tất cả đúng) |

## 1. Căng thẳng §16

### Cách làm

- `hr_samples` có 53.043 mẫu, cách nhau 120 giây (trung vị và P90). Mỗi mẫu đại diện 2 phút.
- `hr_s(t)` là trung vị nhịp tim trong ±5 phút (tối đa 5 mẫu). Nền nhịp nghỉ `μ_rhr` lấy từ `scores.components` của
  Strain 1.2.0 (`hr_rest` từng ngày; HRmax 188). Hồi phục không lưu `hr_rest` nên không dùng được như phase file ghi.
- Loại mẫu: nằm trong giấc ngủ chính (`sleeps`), trong buổi tập hoặc 30 phút sau (`activities`), hoặc x ≥ ngưỡng.
  **Không loại được ngủ trưa**: database chỉ có tổng `nap_seconds`, không có giờ (đã kiểm: payload `sleep-daily`,
  `daily-summaries`, `heart-rate-daily`, `activities-search` chỉ có khoá `napTimeSeconds` và `napAdjustment`).
- Garmin: `daily-summaries` 78 ngày có đủ trường stress. Sau khi bỏ ngày không có `hr_rest` (ngày đầu) và ngày độ phủ
  nhịp tim dưới 60%, còn **71 ngày dùng được**. `avgLevel` trung bình 32,4.
- Hai cách đo, vì Garmin tính cả ngày lịch 24 giờ **kể cả lúc ngủ** (dải "nghỉ" của Garmin trung vị 8,5 giờ, dài hơn
  giấc ngủ trung vị 7,0 giờ) còn spec §16.2 chỉ tính lúc thức:
  - **thức** (đúng spec): `stress.avg` của các mẫu được tính trong ngày sinh lý. Đây là số xét chỉ tiêu §12.3.
  - **24g** (cùng cách Garmin): ngày lịch 00:00 đến 24:00 giờ VN, mẫu trong giấc ngủ cũng xếp dải theo S. Dùng để so
    thời gian từng dải và MAE công bằng với Garmin; đưa vào để tham khảo, không thay chỉ tiêu.

### Kết quả theo phương án

Spearman giữa `stress.avg` Kinetiq và `avgLevel` Garmin. MAE tính theo điểm stress, trung bình theo ngày. "Chênh
dải cao" là chênh tỷ lệ thời gian dải "cao" so với Garmin trên cơ sở 24g: trung bình có dấu / trung bình tuyệt đối theo ngày.

| Phương án | n | Spearman thức | Spearman 24g | MAE thức | MAE 24g | Chênh dải cao (điểm %) | Đạt §12.3 |
|---|---|---|---|---|---|---|---|
| **A0** hiện tại: ngưỡng 0,30, x1 0,26 | 71 | **0,756** | 0,887 | 10,4 | 3,4 | +3,6 / 3,9 | Đạt |
| A5 như A0, không làm mượt | 71 | 0,753 | 0,884 | 10,7 | 3,2 | +4,3 / 4,5 | Đạt |
| A6 ngưỡng 0,25, x1 0,26 | 71 | 0,684 | 0,823 | 9,1 | 4,3 | +1,1 / 2,8 | Đạt |
| A1 ngưỡng 0,20, x1 0,26 | 71 | 0,602 | 0,714 | 6,6 | 7,6 | −3,7 / 3,7 | Đạt, nhưng dải "cao" gần như trống (0,0%) |
| A7 ngưỡng 0,20, x1 0,22 | 71 | 0,602 | 0,714 | 12,2 | 4,1 | +0,9 / 3,5 | Đạt sát nút (hơn 0,002) |
| A2 ngưỡng 0,20, x1 0,18 | 71 | 0,596 | 0,708 | 22,8 | 7,6 | +9,7 / 10,6 | **Không** (Spearman; tuyệt đối/ngày vượt 10) |
| A4 như A2, không làm mượt | 71 | 0,593 | 0,708 | 22,2 | 7,2 | +9,6 / 10,5 | **Không** |
| A3 ngưỡng 0,20, x1 0,16 | 71 | 0,589 | 0,691 | 29,7 | 12,1 | +15,6 / 16,1 | **Không** |

MAE thức lớn (10,4 ở A0) vì Kinetiq chỉ tính lúc thức, lúc đó stress cao hơn trung bình 24 giờ có cả giấc ngủ của
Garmin. Spearman không chịu ảnh hưởng này; MAE 24g (3,4) là số so sánh cùng nền.

### Thời gian theo dải (cơ sở 24g, trung bình 71 ngày, % của 24 giờ)

| Dải | Garmin | A0 | A1 | A7 | A2 |
|---|---|---|---|---|---|
| Nghỉ (0–25) | 37,0 | 42,9 (+5,9) | 42,9 (+5,9) | 37,8 (+0,8) | 33,0 (−4,0) |
| Thấp (26–50) | 24,5 | 23,2 (−1,3) | 23,2 (−1,3) | 21,4 (−3,2) | 17,1 (−7,4) |
| Vừa (51–75) | 10,5 | 13,3 (+2,7) | 12,3 (+1,8) | 14,7 (+4,1) | 15,0 (+4,5) |
| Cao (76–100) | 3,7 | 7,3 (+3,6) | **0,0 (−3,7)** | 4,6 (+0,9) | 13,4 (+9,7) |
| Vận động | 11,5 | 5,0 (−6,5) | 13,2 (+1,7) | 13,2 (+1,7) | 13,2 (+1,7) |
| Không đo | 12,8 | 8,3 (−4,4) | 8,3 (−4,4) | 8,3 (−4,4) | 8,3 (−4,4) |

(Số trong ngoặc là chênh Kinetiq trừ Garmin, điểm phần trăm. Chênh tuyệt đối theo ngày của dải "cao": A0 3,9 · A1 3,7 ·
A7 3,5 · A2 10,6. Bảng đủ mọi phương án nằm trong `stress-backtest-output.txt`.)

Nhận xét: A0 xếp quá ít thời gian vào "vận động" (5,0% so với 11,5% của Garmin) vì ngưỡng 0,30 chỉ loại nhịp trên
khoảng 93 bpm; đổi lại phần thời gian ở x từ 0,20 đến 0,30 được tính là stress thay vì bị loại. Ví dụ đi bộ nhanh
85 bpm (x = (85 − 52) / 136 = 0,243, với HRrest 52, HRmax 188): A0 cho S = 92 (dải "cao"), còn các phương án ngưỡng
0,20 loại mẫu này vào "vận động". Đây là điểm yếu chấp nhận được của A0 vì hướng chung vẫn khớp Garmin tốt hơn.

### Ổn định theo nửa mẫu (Spearman thức / 24g)

| Phương án | Nửa đầu (35 ngày) | Nửa sau (36 ngày) |
|---|---|---|
| A0 | 0,776 / 0,918 | 0,830 / 0,917 |
| A6 | 0,704 / 0,884 | 0,779 / 0,871 |
| A1 | 0,663 / 0,772 | 0,675 / 0,777 |
| A7 | 0,663 / 0,772 | 0,675 / 0,774 |
| A2 | 0,660 / 0,770 | 0,670 / 0,766 |

Mỗi nửa của A1, A7 và A2 đạt 0,66 đến 0,68 ở cơ sở thức nhưng gộp lại chỉ 0,60 (hai nửa có mức nền stress khác
nhau). A0 giữ 0,78 đến 0,83 ở cả hai nửa. Mọi phương án ngưỡng 0,20 đều kém A0 ở từng nửa.

### Lưới khám phá (không phải đề xuất)

246 tổ hợp: x0 ∈ {0,00 · 0,02 · 0,04 · 0,06 · 0,08 · 0,10}, x1 ∈ {0,14 · 0,16 · 0,18 · 0,20 · 0,22 · 0,26 · 0,30},
ngưỡng vận động ∈ {0,20 · 0,25 · 0,30}, làm mượt ∈ {không · 10 phút}. 126 tổ hợp có chênh dải "cao" ≤ 10 điểm cả hai
kiểu; 200 tổ hợp có Spearman thức ≥ 0,60. Chỉ 71 ngày của một người nên **dễ khớp quá mức**; dùng để xem hướng, không
để chọn số.

- Spearman thức cao nhất (0,795) ở x0 0,10, x1 0,30, ngưỡng 0,30. Cải thiện chỉ 0,04 so với A0, không đáng đổi tham số.
- Với ngưỡng 0,20 và dải "cao" ≥ 1% thời gian, chênh ≤ 10: tốt nhất x0 0,10, x1 0,20, làm mượt không: Spearman thức 0,639,
  dải "cao" 4,7% (+1,0 điểm). Ngay cả khi đạt, nó đòi nâng x0 từ 0,04 lên 0,10 (đẩy nhịp nghỉ cao hơn) chỉ để bù ngưỡng.
- Ngưỡng 0,25 tốt nhất: x0 0,10, x1 0,26, không làm mượt: 0,738.

### Giới hạn

- Một người, 71 ngày, hồ sơ HR đang là hồ sơ thử (HRmax 188, `b` 1,8), nên số có thể đổi khi nhập hồ sơ thật.
- Garmin tính stress từ HRV còn Kinetiq chỉ từ nhịp tim, nên chênh dải là hệ quả của phương pháp. Chỉ tiêu là xếp hạng
  khớp (Spearman) hơn là giá trị tuyệt đối.
- Không loại được ngủ trưa (27 trong 76 ngày có `nap_seconds` > 0). Mẫu nhịp thấp lúc ngủ trưa tính vào "nghỉ" và hạ
  `stress.avg` thức.
- `daily-summaries` thiếu stress ở 6 trong 84 ngày; thêm 7 ngày bị loại vì độ phủ hoặc không có `hr_rest`.

## 2. Trạng thái tập luyện §19

Không có số Garmin để đối chiếu (gói Personal không trả), nên backtest chỉ kiểm hành vi của luật. Nguồn tham khảo công
khai: danh sách chín mức và đầu vào (VO2 max, Acute Load, HRV Status) của Garmin; không có ngưỡng số, nên toàn bộ ngưỡng
là lựa chọn của Kinetiq (ghi ở spec §18 và §19).

### Ba nguồn tải (45 buổi, EWMA 7/28, sàn 10; xét 56 ngày sau 28 ngày khởi động)

| Nguồn | Tải ngày trung vị (ngày có tập) | ACWR trung vị | P10–P90 | thấp | tối ưu | cao | rất cao |
|---|---|---|---|---|---|---|---|
| Training Load Garmin từng buổi | 54,4 | 0,99 | 0,50–1,55 | 30% | 50% | 9% | 11% |
| TRIMP từng buổi | 53,7 | 0,91 | 0,54–1,43 | 36% | 52% | 5% | 7% |
| TRIMP cả ngày (§7 hiện tại) | 51,7 | 0,96 | 0,68–1,30 | 21% | 70% | 9% | 0% |

- Training Load Garmin có ở **45/45** buổi; TRIMP buổi tính được 44/45 (một buổi không có nhịp tim).
- Từng buổi: tỷ số Garmin/TRIMP trung vị 1,00, P25–P75 0,60–1,62; Spearman 0,751.
- Tương quan hạng của ACWR: Garmin ↔ TRIMP buổi 0,627; Garmin ↔ TRIMP cả ngày 0,433; TRIMP buổi ↔ TRIMP cả ngày 0,778.
- Nhãn dải ACWR cùng ngày khớp giữa Garmin và TRIMP buổi 26/56 (46%), Garmin và TRIMP cả ngày 27/56 (48%).
- **Nguồn tải quyết định nhãn.** Ví dụ ngày 07/12/2026 sau một buổi võ: Training Load Garmin 188,1 còn TRIMP buổi 96,3.
  ACWR 1,59 (Garmin) so với 1,27 (TRIMP buổi) và 1,06 (TRIMP cả ngày); nhãn Quá tải, Hiệu quả, Hiệu quả.
- Công thức tải/EWMA tái tạo `scores.components.load.acwr` khớp trong 0,01 tới trước 21/10/2026; sau đó lệch tối đa 0,144
  (43/83 ngày lệch quá 0,01). Nguyên nhân chưa điều tra; không đổi kết luận vì cài đặt tính lại từ chuỗi tải.
- Loại buổi `stop_watch` (bấm giờ thủ công, 8 buổi) có Training Load trung vị 3,6 nên spec chỉ đếm buổi tải ≥ 10.

### Nhãn theo bộ luật §19.2 (nguồn Garmin Load, VO2 "không rõ", HRV Status thật: BALANCED 53, UNBALANCED 23, LOW 8)

| Nhãn thô, 56 ngày | Số ngày |
|---|---|
| Hiệu quả | 15 |
| Duy trì | 12 |
| Phục hồi | 12 |
| Quá tải | 9 |
| Giảm sút | 5 |
| Không hiệu quả | 3 |
| Chưa đủ dữ liệu | 0 |

Nhãn thô đổi 32 lần trong 55 lần chuyển ngày. Làm ổn định: nhãn hiển thị chỉ đổi khi k ngày liên tiếp cùng kết quả.

| Nguồn | k=1 | k=2 | k=3 | k=4 |
|---|---|---|---|---|
| Training Load Garmin | 32 | 11 | **6** | 2 |
| TRIMP từng buổi | 32 | 14 | 4 | 0 |
| TRIMP cả ngày | 32 | 9 | 6 | 0 |

Đề xuất k = 3 (6 lần đổi trong 55 ngày). Cái giá là nhãn mới chậm hai ngày so với kết quả thô.

## 3. Sẵn sàng tập §20

Nguồn tải Training Load Garmin, ACWR cuối ngày hôm trước (không nhìn trước buổi tập của hôm nay), HRV không dùng ở đây.
69 ngày tính được (64 ngày đủ cả 6 thành phần); các ngày còn lại thiếu Hồi phục hoặc Sleep Score.

| Thời gian hồi phục | Trọng số (Hồi phục/ngủ/nợ ngủ/tải/hồi phục/stress) | Ngày RT > 0 | Trung vị (P25–P75) | Spearman ↔ Hồi phục | Spearman ↔ Body Battery |
|---|---|---|---|---|---|
| 4 giờ/điểm Strain buổi trên 6 | A 30/10/10/15/25/10 | 7/84 | 70,0 (59,3–78,3) | 0,891 | 0,824 |
| 4 giờ/điểm Strain buổi trên 6 | B 25/10/10/15/30/10 | 7/84 | 71,6 (63,2–79,9) | 0,866 | 0,815 |
| **0,4 giờ/điểm tải buổi** | **A 30/10/10/15/25/10** | **29/84** | **67,2 (52,9–77,8)** | **0,793** | **0,772** |
| 0,4 giờ/điểm tải buổi | B 25/10/10/15/30/10 | 29/84 | 68,8 (56,6–79,2) | 0,751 | 0,749 |

- Công thức "từ Strain buổi" như phase file mô tả chỉ cho thời gian hồi phục > 0 ở 7/84 ngày, vì Strain là thang
  logarit và buổi nhẹ đến vừa đều dưới 6; đề xuất dùng tải buổi (29/84 ngày).
- Hồi phục ↔ Body Battery cao nhất ngày: 0,821 (cùng 69 ngày). Sẵn sàng 0,772 thấp hơn chút; không thành vấn đề vì
  Body Battery không phải Training Readiness.
- Điểm: nhỏ nhất 11,9, lớn nhất 88,8. 4 dải 80/60/40: Rất sẵn sàng 16%, Sẵn sàng 51%, Vừa phải 29%, Nên nhẹ tay 4%.
  Năm dải 95/75/50/25 kiểu Garmin: Đỉnh cao 0%, Cao 33%, Vừa 54%, Thấp 12%, Rất thấp 1%.
- Tương quan từng thành phần với điểm tổng: Hồi phục 0,793; thời gian hồi phục 0,569; stress 0,592; tải 0,496;
  Sleep Score 0,462; nợ ngủ 0,241.
- Hai điểm khác nhau có chủ đích: 2 ngày Hồi phục ≥ 67 nhưng Sẵn sàng < 60 (23/11: 67 so với 56; 09/12: 75 so với 49,
  ACWR hôm trước 1,53, còn 44 giờ hồi phục) và 3 ngày Hồi phục < 50 nhưng Sẵn sàng ≥ 70.
- Thời gian hồi phục lúc thức dậy: P50 0 giờ, P75 6, P90 25, lớn nhất 61.

## Tóm tắt luật §19 và trọng số §20

**§19 Trạng thái tập luyện** (ACWR = EWMA7 / max(EWMA28, 10) của tải buổi; từ trên xuống, luật đầu đúng thì dừng):

| # | Điều kiện | Nhãn |
|---|---|---|
| 1 | chuỗi tải < 28 ngày, hoặc < 3 buổi (tải ≥ 10) trong 14 ngày | Chưa đủ dữ liệu |
| 2 | ACWR > 1,5, hoặc ACWR > 1,3 và HRV Status LOW/POOR | Quá tải |
| 3 | ACWR ≥ 0,8 và (VO2 max giảm hoặc HRV LOW/POOR) | Không hiệu quả |
| 4 | ACWR < 0,5, hoặc ACWR < 0,8 và VO2 giảm | Giảm sút |
| 5 | ACWR < 0,8 | Phục hồi |
| 6 | ACWR < 1,0 | Duy trì |
| 7 | còn lại | Hiệu quả |

VO2 giảm/tăng khi lần đo cuối lệch ±0,5 ml/kg/phút so với lần đo đầu trong 28 ngày (cần ≥ 2 lần cách ≥ 7 ngày). Nhãn
hiển thị đổi sau 3 ngày liên tiếp cùng kết quả.

**§20 Sẵn sàng tập:** Hồi phục 0,30 · Sleep Score Garmin 0,10 · nợ ngủ 0,10 · tải ACWR 0,15 · thời gian hồi phục
0,25 · căng thẳng hôm qua 0,10; thiếu thành phần thì chia lại trọng số (cần Hồi phục và ≥ 4 thành phần); dải 80/60/40;
nhãn "Tạm tính" tới khi có ≥ 30 ngày cảm nhận năng lượng 1–5.

## Phát hiện cần biết trước phase 01

- **Không có giờ ngủ trưa trong dữ liệu.** §16.1 loại mẫu trong ngủ trưa, nhưng chỉ có tổng `nap_seconds`. Không phải
  việc của phase 01 hiện tại; xem câu hỏi 8.
- **VO2 max chưa có trong database**, nên nhãn Trạng thái tập luyện chưa kiểm được điều kiện VO2 trên dữ liệu thật; chỉ
  các điều kiện còn lại được backtest. Phase 01 cần nạp trước khi kiểm.
- `hr_rest` của Hồi phục không có trong `scores.components`; script dùng `hr_rest` của Strain 1.2.0 (cùng `μ_rhr`).

## Câu hỏi cần chủ dự án quyết

**1. Ngưỡng vận động của Căng thẳng (và Năng lượng §17, đang dùng chung 0,30).**

- **A. Giữ 0,30 và tách khỏi Strain 0,20 (đề xuất).** Không đổi tham số nào. Spearman thức 0,756, dải "cao" chiếm 7,3% so
  với 3,7% của Garmin. Hệ quả: đi bộ nhanh 85 bpm (x = 0,243) vẫn vừa tính vào Strain vừa cho S = 92 ("cao"); một mẫu
  có thể nằm ở cả hai chỉ số.
- **B. Một ngưỡng 0,20 cho cả hai, x1 giảm còn 0,22.** Mẫu 85 bpm bị loại khỏi Căng thẳng ("vận động"), không còn tính
  hai lần. Spearman 0,602 (hơn chỉ tiêu 0,002), dải "cao" 4,6%; chia đôi mẫu thì mỗi nửa 0,663 và 0,675, thấp hơn A0 (0,776 và 0,830).
  Phải đổi x1 trong §16.1 và §11.
- **C. Một ngưỡng 0,20 giữ x1 0,18 hoặc 0,16.** Dải "cao" lên 13,4% hoặc 19,3% (Garmin 3,7%), Spearman 0,596 và 0,589,
  không đạt chỉ tiêu. Không khuyến nghị.

**2. Nguồn tải của Trạng thái tập luyện.**

- **A. Training Load Garmin từng buổi, TRIMP buổi dự phòng (đề xuất, đúng quyết định đã ghi trong plan).** Ngày
  07/12/2026: ACWR 1,59, nhãn Quá tải. Có ở 45/45 buổi.
- **B. TRIMP từng buổi (tự tính, không phụ thuộc Garmin).** Cùng ngày ACWR 1,27, nhãn Hiệu quả; chỉ khớp A ở 46% số ngày.
- **C. TRIMP cả ngày như §7 (dùng lại số đã có).** Cùng ngày ACWR 1,06, nhãn Hiệu quả; 0% số ngày vượt 1,5 nên không bao
  giờ cho ra "Quá tải".

**3. Giữ nhãn Trạng thái tập luyện bao nhiêu ngày trước khi đổi.**

- **A. 3 ngày (đề xuất).** 6 lần đổi trong 55 ngày. Cái giá: kết quả thô là Quá tải đúng hai ngày liên tiếp (07 và
  08/12/2026, ACWR 1,59 và 1,53) rồi về Hiệu quả ngày 09/12 (ACWR 1,23), nên nhãn Quá tải **không bao giờ hiện**.
- **B. 2 ngày.** 11 lần đổi trong 55 ngày; nhãn Quá tải hiện ngày 08/12 rồi tắt ngày 09/12.
- **C. Không làm ổn định.** 32 lần đổi trong 55 ngày, nhãn đổi gần như mọi ngày thứ hai.

**4. Hai nhãn Garmin chưa dựng: Đỉnh phong độ (Peaking) và Mất cân bằng (Strained).**

- **A. Bỏ, bảy nhãn như plan (đề xuất).** Peaking cần lịch thi đấu mà app không có. Strained gần như được "Quá tải" và
  "Không hiệu quả" bao phủ nhờ điều kiện HRV.
- **B. Thêm "Mất cân bằng" khi Hồi phục dưới 34% trong khi ACWR trên 1,0.** Ví dụ ngày 04/12/2026: Hồi phục 32% và
  ACWR 1,08 sẽ có nhãn riêng thay vì "Hiệu quả". Phải thêm luật và test vector mới.

**5. Cách ước tính thời gian hồi phục của Sẵn sàng tập.**

- **A. Theo tải buổi, 0,4 giờ mỗi điểm, tối đa 72 giờ (đề xuất).** Buổi võ ngày 07/12/2026 (Training Load Garmin
  188,1) cần 72 giờ (chạm trần); 29/84 ngày có thời gian hồi phục > 0.
- **B. Theo Strain buổi như phase file nêu, 4 giờ mỗi điểm trên 6.** Cùng buổi võ có Strain 10,3 (TRIMP buổi 96,3)
  nên chỉ cần 17 giờ, và chỉ 7/84 ngày có thời gian hồi phục > 0, nên thành phần này gần như luôn bằng 100 và điểm bám sát Hồi phục (Spearman 0,891).

**6. Dải điểm Sẵn sàng tập.**

- **A. Bốn dải 80/60/40 (đề xuất).** Phân bố 16% · 51% · 29% · 4% trên 69 ngày: "Rất sẵn sàng" 80–100, "Sẵn sàng"
  60–79, "Vừa phải" 40–59, "Nên nhẹ tay" dưới 40.
- **B. Năm dải 95/75/50/25 như Garmin công bố.** Dễ so sánh nếu sau này có Training Readiness thật, nhưng dải Đỉnh cao
  trống (điểm cao nhất 88,8) và hai dải thấp chỉ 13% số ngày.

**7. Trọng số Sẵn sàng tập.**

- **A. Hồi phục 0,30 / thời gian hồi phục 0,25 (đề xuất).** Spearman với Hồi phục 0,793, với Body Battery 0,772.
- **B. Hồi phục 0,25 / thời gian hồi phục 0,30.** Khác Hồi phục nhiều hơn (0,751) nhưng tách khỏi Body Battery hơn (0,749).
  Khác biệt nhỏ; chọn B nếu muốn nhấn mạnh tải tập hơn đêm ngủ.

**8. Giờ ngủ trưa cho Căng thẳng (và Năng lượng §17).**

- **A. Chấp nhận v1 không loại được ngủ trưa (đề xuất vì rẻ nhất).** Ví dụ ngày 17/11/2026 có ngủ trưa 1.920 giây (32
  phút), nhịp thấp của khoảng này kéo `stress.avg` thức xuống; 27 trong 76 ngày có ngủ trưa.
- **B. Thêm một phase nạp dữ liệu để lấy giờ ngủ trưa.** Cần tìm endpoint hoặc trường Garmin có giờ bắt đầu và kết thúc;
  hiện bốn payload đã lưu không có. Chưa biết có làm được không với gói Personal.

## Câu hỏi chưa giải quyết

- Nguyên nhân lệch ACWR từ 21/10/2026 giữa chuỗi tính lại và `scores.components.load` chưa điều tra. Cần xem trước khi
  phase 03 tính lại lịch sử, vì có thể do thứ tự tính của worker.
- Nhãn "Tạm tính" của Sẵn sàng tập cần nguồn cảm nhận năng lượng 1–5; chưa kiểm app đã có dữ liệu này chưa (§12.3 giả
  định có).
