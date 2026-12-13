# Manual test #223: công thức Căng thẳng (hàm thuần)

Luồng `be-formulas` trong [phase-01](../phase-01-charts-ingest-formulas.md); báo cáo
[be-formulas-report.md](../reports/be-formulas-report.md). Đặc tả: `docs/health-metrics-formula-spec.md` §16,
§17.3 (duyệt nguyên văn, [po-decisions.md](../reports/po-decisions.md) #222). Mã:
`packages/scoring/src/stress/stress.ts` (`stressSeries`, `stressDay`, `resolveDerivedHr`, `stressScore`).
Kết quả `stressDay` đúng dạng `StressDay` của `@kinetiq/contracts`.

## Chuẩn bị

- Không cần database, không cần cổng, không gọi mạng. Múi giờ dữ liệu mẫu: `Asia/Ho_Chi_Minh`, ngày
  `12/12/2026`.
- Ở gốc worktree `e5-be-formulas`:

```sh
pnpm install --frozen-lockfile
pnpm --filter @kinetiq/contracts build
pnpm --filter @kinetiq/scoring stress-energy:demo; echo "exit=$?"
```

Mỗi dòng in `ĐẠT` hoặc `LỆCH`, tên ca, kỳ vọng và thực tế. Lệnh thoát mã khác 0 nếu có ca LỆCH. Người dùng mẫu
§13: nền nhịp nghỉ 54, HRmax 184 (dự trữ 130).

## Ca kiểm

| Mã | AC | Bước và dữ liệu | Kết quả mong đợi (dòng demo) |
|---|---|---|---|
| MT-223-01 | Test vector §17.3 | Mẫu 62 bpm liên tục 10:00–10:30, xem bước 10:10 | `hr_s 62 → S` 9,8; làm tròn `10`, dải `rest` (Nghỉ) |
| MT-223-02 | Test vector §17.3 | Mẫu 78 bpm | S 65,7; làm tròn `66`, dải `medium` (Vừa) |
| MT-223-03 | Test vector §17.3 | Mẫu 95 bpm | x 0,3154; loại `activity`, S `null` (vận động, không tính stress) |
| MT-223-04 | Dải theo số làm tròn | Nhịp cho S đúng 25 và 26 | `[25,"rest"]`, `[26,"low"]` |
| MT-223-05 | Ngưỡng vận động | Nhịp 93 (x đúng 0,30) và 92 (x 0,292) | 93: `activity`; 92: `scored`, S 100, dải `high` |
| MT-223-06 | Loại trong buổi tập | Hoạt động 07:00–08:00, nhịp 70 suốt 06:00–10:00; bước 07:30 | `activity`, `inActivity` true |
| MT-223-07 | Loại 30 phút sau buổi tập | Cùng dữ liệu; bước 08:00, 08:30, 08:32 | 08:00 và 08:30 (phút 30) `activity`; 08:32 `scored` |
| MT-223-08 | Trung vị 5 mẫu, bỏ mẫu sai | Gai 200 bpm lúc 10:10; mẫu 250 bpm lúc 10:20 | hr_s lúc 10:10 là `62`; bước 10:20 `unmeasured`, hr `null` |
| MT-223-09 | Độ phủ 60% giờ thức | Giờ thức 09:00–10:40 (50 bước), có mẫu 60 hoặc 58 phút | 60 phút: `[60,false]`, 2.400 giây không đo; 58 phút: `[58,true]` (`Thiếu dữ liệu đeo`) |
| MT-223-10 | Trung bình ngày, max, sleepAvg, thời gian theo dải | Ngủ 23:00–06:00 nhịp 62; thức 60 phút nhịp 62, 30 phút 78, 30 phút 62; ngủ trưa 08:00–08:30; hoạt động 08:30–09:00 nhịp 132 | avg 23,8; max 65,7; sleepAvg 9,8; band `rest`; durations `rest` 5.400, `medium` 1.800, `activity` 1.800 giây; gaps `sleep −60…360`, `sleep 480…510`, `activity 510…540` |
| MT-223-11 | Hợp đồng | Kết quả MT-223-10 và ngày không có mẫu | `parse được bằng StressDaySchema`; ngày rỗng: avg, max, band `null`, độ phủ 0, `lowWear` true |
| MT-223-12 | μ_rhr chưa có | Nền n = 5, hồ sơ 52; n = 10; n = 20; thiếu HRmax | n 5: nhịp nghỉ 52, `learning`, tạm tính; n 10: 55, `provisional`, tạm tính; n 20: 55, `full`; thiếu HRmax: `hr` null |
| MT-223-13 | Lỗi đầu vào | HRmax bằng nhịp nghỉ; khoảng tính đảo ngược; ngày `12/12/2026` | Mỗi ca `ném RangeError` |
| MT-223-14 | Lệnh demo | Cuối đầu ra | `94/94 ca ĐẠT.`, `exit=0` (từ 13/12 có thêm ca trần trung bình trượt) |

## Ghi chú cho người kiểm

- S được lưu là số thực; giao diện làm tròn và xếp dải trên số đã làm tròn (`stressBandOf`).
- Giao diện luôn ghi `Ước tính từ nhịp tim`; câu giải thích theo [po-decisions.md](../reports/po-decisions.md).
- Kết quả lần chạy 12/12/2026: 93/93 ca ĐẠT, `exit=0`.
