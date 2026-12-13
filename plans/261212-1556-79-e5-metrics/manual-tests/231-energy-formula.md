# Manual test #231: công thức Năng lượng (hàm thuần)

Luồng `be-formulas` trong [phase-01](../phase-01-charts-ingest-formulas.md); báo cáo
[be-formulas-report.md](../reports/be-formulas-report.md). Đặc tả: `docs/health-metrics-formula-spec.md` §17
(duyệt nguyên văn, [po-decisions.md](../reports/po-decisions.md) #230). Mã:
`packages/scoring/src/energy/energy.ts` (`energySeries`, `energyDay`, `sleepChargePerHour`). Kết quả
`energyDay` đúng dạng `EnergyDay` của `@kinetiq/contracts`.

Cửa sổ ngày D (quyết định điều phối): từ `sleep_start` của giấc chính ngày D tới `sleep_start` của giấc chính
ngày D + 1, thiếu thì 04:00. `atWake` là E tại `sleep_end` ngày D; `atBed` là E tại cuối cửa sổ khi đã tới
giờ đi ngủ; `min` chỉ tính lúc thức. Ngày 1, 2, 3 sau khởi tạo hoặc đặt lại là `Đang hiệu chỉnh`; ngày 4 sẵn
sàng.

## Chuẩn bị

Không cần database, cổng hay mạng. Ở gốc worktree `e5-be-formulas`:

```sh
pnpm install --frozen-lockfile
pnpm --filter @kinetiq/contracts build
pnpm --filter @kinetiq/scoring stress-energy:demo; echo "exit=$?"
```

## Ca kiểm

Dữ liệu test vector §17.3: nhu cầu ngủ 7g45p (465 phút), Hồi phục 72%, E lúc đi ngủ 30,0. Ngủ 22:48 ngày
11/12/2026 tới 06:00 ngày 12/12/2026 (7,2 giờ); thức 06:00–16:00 S 40; chạy 16:00–17:00 (hoạt động đã ghi,
x 0,60); thức 17:00–22:00 S 30; nghỉ 22:00–22:48 S 20.

| Mã | AC | Bước và dữ liệu | Kết quả mong đợi (dòng demo) |
|---|---|---|---|
| MT-231-01 | Test vector §17.3 | Dữ liệu trên | nạp_ngủ 8,877 điểm/giờ |
| MT-231-02 | Test vector §17.3 | Sau giấc ngủ | at_wake 93,9, hiển thị `94` |
| MT-231-03 | Test vector §17.3 | Mức lúc 16:00, 17:00, 22:00, 22:48 | 57,9 → 43,9 → 27,9 → 29,1 |
| MT-231-04 | Test vector §17.3 | Kết quả ngày | at_bed 29,1 (hiển thị `29`), charged 65,1, drained 66,0, min 27,9, dải `low` (`Đang cạn`) |
| MT-231-05 | Sau buổi tập | Bước 17:10 (trong 30 phút sau buổi chạy) | luật `stress`: rút −(2 + 4 × S/100) |
| MT-231-06 | Chuỗi vẽ | `series` | Mỗi 10 phút, từ phút −70 (22:50 hôm trước) tới 1.360 (22:40) |
| MT-231-07 | Hợp đồng, tất định | Chạy hai lần cùng đầu vào | `parse được bằng EnergyDaySchema`; hai lần chạy giống hệt |
| MT-231-08 | Nghỉ ≥ 20 phút | S 25 liên tục 20 phút; 18 phút; S 26 liên tục 20 phút | 20 phút: luật `rest`, +0,5 cho cả chuỗi; 18 phút và S 26: luật `stress` |
| MT-231-09 | Vận động theo x | Nhịp 93 (x 0,30) suốt 1 giờ, số dư 60 | 52,0 (−8,0) |
| MT-231-10 | Không có mẫu | 1 giờ không có mẫu, số dư 60 | 58; mọi bước `estimated`; gaps `unmeasured 540…600`; atBed, atWake `null` khi ngày chưa khép và không có giấc chính |
| MT-231-11 | Chặn 5–100 | Ngủ 7 giờ R 90 từ 95; 2 giờ không mẫu từ 6 | `[100, 5]` (tổng ΔE thật 5); `5` |
| MT-231-12 | R thiếu, ngủ trưa | Nhu cầu 7g30p, R thiếu; ngủ trưa 1 giờ từ 40 | nạp_ngủ 8,000; 44,0 (+0,5 × 8,0) |
| MT-231-13 | Khoảng trống 24 giờ | 04:00 12/12 tới 04:00 13/12 không mẫu, số dư 80 | không đặt lại, `ready`, E 32,0 lúc 04:00 13/12 |
| MT-231-14 | Khoảng trống quá 24 giờ | Mẫu trở lại 04:02 13/12 (thiếu 24 giờ 2 phút) | đặt lại lúc `2026-12-12T21:02:00.000Z` (04:02 giờ Việt Nam), `calibrating`, 0 ngày; E 49,880 sau bước đầu |
| MT-231-15 | Khoảng trống nối qua ngày | Số dư mang 600 phút thiếu + 842 phút đầu ngày | đặt lại lúc 18:02 |
| MT-231-16 | Ba ngày `Đang hiệu chỉnh` | Bốn ngày 09/12–12/12, ngày đầu không có số dư | Ngày đầu bắt đầu 50, còn 46,4; giai đoạn `calibrating:0`, `calibrating:1`, `calibrating:2`, `ready:3`; mỗi ngày parse được |
| MT-231-17 | Lỗi đầu vào | Nhu cầu ngủ 0; Hồi phục 120; số dư 3 | Mỗi ca `ném RangeError` |
| MT-231-18 | Lệnh demo | Cuối đầu ra | `94/94 ca ĐẠT.`, `exit=0` (từ 13/12 có thêm ca trần trung bình trượt) |

Kết quả lần chạy 12/12/2026: 93/93 ca ĐẠT, `exit=0`.
