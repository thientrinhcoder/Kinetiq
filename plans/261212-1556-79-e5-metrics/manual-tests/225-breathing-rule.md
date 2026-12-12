# Manual test #225: luật gợi ý thở theo khung giờ Căng thẳng cao (BE)

AC: theo Spec §10.6; chưa đủ 7 ngày thì gợi ý giữa buổi chiều. Luồng `be-derived`; báo cáo
[be-derived-report.md](../reports/be-derived-report.md). Phạm vi: `packages/scoring/src/recommend/`
(`stress-energy.ts`, `recommend.ts`, `copy.ts`, `params.ts`), `RecommendationFacts.stress`, `.energy` của
`@kinetiq/contracts`, lệnh `recommend:demo`. Màn Hôm nay chưa đọc luật này (luồng `be-today-spikes` nối
`GET /api/today`), nên ca chạy bằng script thuần, không cần database hay API.

Agent phát triển chạy thử 12/12/2026: MT-225-01 … MT-225-06 **đạt** (`Tổng: 78 ca, 0 FAIL.`). Agent QA chạy
lại, lưu `evidence/225/MT-225-NN.txt` (lệnh và đầu ra).

## Chuẩn bị

Gốc worktree, `pnpm install --frozen-lockfile`. Không cần database, cổng hay key.

```bash
pnpm --filter @kinetiq/scoring recommend:demo > "$(mktemp -d)/recommend.txt"; echo "exit=$?"
```

Mỗi ca in `[PASS]` hoặc `[FAIL]`, kỳ vọng, `driver`, `headline`, các dòng `- [kind] câu` và `skipped`. Dữ liệu
mẫu của demo: ngày khuyến nghị 11/12/2026, hôm qua 10/12; nền 28 ngày phẳng Căng thẳng TB 30, dải Cao 0% nên
σ chạm sàn và ngưỡng μ + 1σ là **32,0** (TB) và **1,0%** (dải Cao); 2–7 ngày trước có đỉnh 16:00 (60), 07:00
(95) và 21:00 (90, hai giờ sau ngoài khung 08:00–20:00).

## Các ca

| Mã | Bước | Dữ liệu | Kết quả mong đợi |
|---|---|---|---|
| MT-225-01 | Đọc ca `10.6 thở chậm: Căng thẳng TB hôm qua 45 ≥ μ + 1σ (32,0), khung cao nhất 7 ngày là 16:00` | TB hôm qua 45, đủ 7 ngày | `[PASS]`; có dòng `- [recovery] Thở chậm 5 phút, khoảng 6 nhịp/phút, lúc 16:00`; `driver=recovery_green` (không đổi thứ tự §10.1); `skipped` không có `stress_breathing` |
| MT-225-02 | Ca `10.6 thở chậm: TB bình thường nhưng dải Cao hôm qua 12% ≥ μ + 1σ (1,0%)` | TB 30, dải Cao 12% | `[PASS]`, dòng thở `lúc 16:00` |
| MT-225-03 | Hai ca biên `Căng thẳng TB hôm qua đúng 32,0 = μ + 1σ thì bật` và `31,9 < μ + 1σ thì không gợi ý thở` | 32,0 và 31,9 | Cả hai `[PASS]`: 32,0 có dòng thở; 31,9 không có dòng `Thở chậm`, `facts.stress.triggered` false |
| MT-225-04 | **AC chưa đủ 7 ngày**: ca `10.6 thiếu một ngày trong 7 ngày gần nhất: gợi ý giữa buổi chiều 15:00` | Thiếu ngày 07/12 | `[PASS]`; dòng `Thở chậm 5 phút, khoảng 6 nhịp/phút, lúc 15:00`; `facts.stress.breathingWindow` `default` |
| MT-225-05 | Ca `10.6 khung giờ: giờ ngoài 08:00–20:00 …` và `10.6 khung giờ hoà: chọn giờ sớm hơn` | Đỉnh 07:00, 20:00 (100); hoà 09:00 = 16:00 | `[PASS]`: lần 1 `lúc 16:00`, không `lúc 07:00`, `lúc 20:00`; lần 2 `lúc 09:00` |
| MT-225-06 | Ca thiếu dữ liệu: `nền Căng thẳng mới 5 ngày (đang học)`, `không có Căng thẳng hôm qua`, và ca cũ `luôn ghi bỏ qua Căng thẳng, Năng lượng và thói quen` | Nền 5 ngày; hôm qua trống; không truyền Căng thẳng | `[PASS]`: hai ca đầu có `skipped: … stress_breathing …` và không dòng thở (lý do `Chưa đủ 7 ngày để có nền Căng thẳng`, `Chưa có Căng thẳng hôm qua`); ca không truyền vẫn `stress_energy` như trước E5 |
| MT-225-07 | Ca `10.6 dải đỏ vẫn là driver khi Căng thẳng cao` và `10.6 ốm vẫn thắng …` | Dải đỏ; dấu hiệu ốm | `[PASS]`: `driver=recovery_red` (Strain mục tiêu `max 10`) và `driver=illness` (`max 8`); dòng thở chỉ được thêm, không đổi driver |
| MT-225-08 | Năng lượng 14:00: các ca `10.6 Năng lượng 14:00 …` (27,4; 18 ở dải vàng; 30; 29,6; 29,4; chưa tới 14:00; không có Năng lượng) | Chuỗi `EnergyDay` phút 840 | `[PASS]` cả bảy: 27,4 ở dải xanh có `Năng lượng lúc 14:00 còn 27: nghỉ 10–20 phút`, dòng tập `Vùng 1–2 nhẹ, không tập cường độ cao hôm nay`, headline `Năng lượng thấp: hôm nay tập nhẹ`, `driver=recovery_green`; dải vàng giữ `Vùng 2, 30–45 phút` và headline vàng; 30 và 29,6 (hiển thị 30) không thấp; 29,4 thấp (`còn 29`); thiếu điểm 14:00 thì `skipped: energy_rest` |
| MT-225-09 | Dòng cuối: `Tổng: 78 ca, 0 FAIL.` và `exit=0` | Toàn bộ demo | Mọi ca hợp lệ với `RecommendationSchema` (demo tự kiểm), headline ≤ 36 ký tự, dòng đầu ≤ 70 ký tự, hai lần chạy cùng JSON |
