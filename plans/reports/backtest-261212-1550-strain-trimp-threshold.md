# Backtest ngưỡng TRIMP của Strain trên dữ liệu Garmin thật

Ngày 12/12/2026. Database `kinetiq_e3_real` (84 ngày, 19/09–11/12/2026), chỉ đọc. Script:
[strain-backtest.sql](../261212-1550-strain-daily-activity-and-energy-ring/evidence/strain-backtest.sql),
tổng hợp bằng [strain-backtest-summary.py](../261212-1550-strain-daily-activity-and-energy-ring/evidence/strain-backtest-summary.py).

## Kết luận

Ngưỡng `trimpMinReserve` 0,30 bỏ qua sinh hoạt hằng ngày. Với HRmax 188 và HRrest 52, ngưỡng này nằm ở
khoảng 93 bpm, trong khi đi bộ và làm việc nhà thường ở 79–93 bpm. Trung vị mỗi ngày không tập có
100 phút trong khoảng này, nhưng tất cả đều được tính bằng 0. Hạ ngưỡng xuống **0,20** (khoảng 79 bpm)
đưa Strain trung vị của ngày không tập từ 0,5 lên 4,8. Mục tiêu §12.3 là 2–6. Chủ dự án đã chọn
0,20 ngày 12/12/2026.

## Kiểm tra độ khớp

Cột ngưỡng 0,30 khớp TRIMP đã lưu trong `scores.components.trimp` ở 83 trên 83 ngày tính được, sai lệch
nhỏ hơn 0,05. Ngày 19/09 mang cờ `strain_not_computable` nên bị loại.

## Kết quả

Hồ sơ dùng HRmax 188, HRrest 52, giới tính `unspecified` (`b = 1,8`).

**Ngày không tập (n = 49, trung vị 3.777 bước).**

| Cách tính | Trung vị | P25 | P75 | Lớn nhất | Tỷ lệ ngày trong 2–6 |
|---|---|---|---|---|---|
| 0,30 (hiện tại) | 0,5 | 0,2 | 1,8 | 11,8 | 8% |
| 0,25 | 2,2 | 0,8 | 3,6 | 12,6 | 39% |
| Dốc mềm 0,20 → 0,30 | 2,5 | 1,0 | 3,5 | 12,5 | 43% |
| **0,20** | **4,8** | 2,4 | 6,9 | 13,6 | 51% |

**Ngày có tập (n = 34).**

| Cách tính | Trung vị | P25 | P75 | Lớn nhất |
|---|---|---|---|---|
| 0,30 | 8,7 | 6,3 | 11,1 | 15,6 |
| 0,25 | 10,6 | 7,2 | 11,6 | 16,0 |
| Dốc mềm | 10,6 | 7,2 | 11,6 | 15,9 |
| 0,20 | 11,5 | 9,3 | 12,6 | 16,4 |

**Một số ngày không tập.** Strain theo ngưỡng 0,30 → 0,25 → 0,20 → dốc mềm.

| Ngày | Số bước | 0,30 | 0,25 | 0,20 | Dốc |
|---|---|---|---|---|---|
| 13/11 | 2.557 | 0,0 | 1,2 | 5,7 | 2,4 |
| 05/12 | 3.183 | 1,8 | 4,3 | 8,5 | 4,8 |
| 28/11 | 3.777 | 0,2 | 0,6 | 2,6 | 1,0 |
| 22/09 | 4.135 | 1,8 | 3,0 | 5,2 | 3,1 |
| 15/11 | 9.308 | 0,7 | 2,2 | 5,7 | 2,7 |

## Giới hạn

- Hồ sơ đang là hồ sơ thử (năm sinh 1988, giới tính chưa khai báo). Nhập hồ sơ thật sẽ đổi HRmax và
  `b`, nên cần chạy lại báo cáo hiệu chỉnh sau khi nhập.
- Strain đo theo nhịp tim, không theo bước chân. Ngày ít bước nhưng nhịp tim cao (13/11, 05/12) vẫn
  có Strain khá. Whoop cũng tính như vậy.
- Chỉ có dữ liệu của một người, nên chỉ tiêu §12.3 cần xem lại sau 90 ngày.
