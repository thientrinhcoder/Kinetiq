# Manual test #95 (phần tính): dải nền và lịch sử cảnh báo lệch nền

Luồng `be-formulas` trong [phase-01](../phase-01-charts-ingest-formulas.md); phần API do `be-metrics-api`
kiểm ở `95-baseline-deviation.md`. Đặc tả: `docs/health-metrics-formula-spec.md` §2.2, §9; lời văn
[po-decisions.md](../reports/po-decisions.md) #94. Mã: `packages/scoring/src/baseline-deviation.ts`
(`baselineDeviation`), dùng lại `computeBaseline`, `illnessSignsForDay`, `evaluateAlerts` không đổi luật.

## Chuẩn bị

Không cần database, cổng hay mạng. Ở gốc worktree `e5-be-formulas`:

```sh
pnpm install --frozen-lockfile
pnpm --filter @kinetiq/contracts build
pnpm --filter @kinetiq/scoring stress-energy:demo; echo "exit=$?"
```

Dữ liệu nền: 40 ngày tới 12/12/2026, HRV xoay vòng 56/58/60 ms, nhịp nghỉ 53/54/55, nhịp thở 14,4/14,6/14,8,
giấc ngủ 7 giờ (qua `validateDay`).

## Ca kiểm

| Mã | AC | Bước và dữ liệu | Kết quả mong đợi (dòng demo) |
|---|---|---|---|
| MT-95-01 | Phát hiện theo §9 | HRV 45 ms ba đêm 10, 11, 12/12; khoảng 09–12/12 | Cảnh báo theo ngày `[[],[],[],["hrv_low_streak"]]`: chỉ bật ở đêm thứ ba |
| MT-95-02 | Số liệu cảnh báo | Như trên | chuỗi `[45,45,45]` ms, nền 58 ms |
| MT-95-03 | Không cảnh báo từ một đêm | Ngày 12/12 lệch cả ba chỉ số (HRV 40, nhịp nghỉ 66, nhịp thở 17) | Không có `hrv_low_streak`, `rhr_high_streak`, `resp_high`; `illness` vẫn bật theo luật sẵn có (xem câu hỏi mở trong báo cáo) |
| MT-95-04 | Nhịp nghỉ cao | 59 bpm (đúng μ + 5) ba ngày; một ngày 58 | 59 × 3: `rhr_high_streak`; có ngày 58: không bật |
| MT-95-05 | Nhịp thở cao | 16,1 (đúng μ + 1,5) hai đêm | `resp_high` |
| MT-95-06 | Dải nền HRV | Ngày 09/12 | tâm 58,00 ms, thấp 53,54, cao 62,83 (σ ln 0,08) |
| MT-95-07 | Dải nền nhịp nghỉ, nhịp thở | Ngày 09/12 | `[54, 1.5, 14.6, 0.3]` (σ ở sàn) |
| MT-95-08 | Đang học | Chỉ 6 ngày dữ liệu | ba dải `null`; bỏ qua ba luật kèm lý do |
| MT-95-09 | Thiếu số đo | Bỏ ngày 11/12 | bỏ qua ba luật kèm lý do |
| MT-95-10 | Lịch sử 90 ngày | 14/09–12/12/2026; 13/09–12/12; ngày đầu sau ngày cuối | 90 phần tử; 91 ngày và đảo ngược `ném RangeError` |
| MT-95-11 | Không thêm mã | Đọc mã nguồn | `baseline-deviation.ts` chỉ gọi `evaluateAlerts`; không có `temp_high`, `rhr_very_high`, `spo2_low` |

Kết quả lần chạy 12/12/2026: 93/93 ca ĐẠT, `exit=0`.
