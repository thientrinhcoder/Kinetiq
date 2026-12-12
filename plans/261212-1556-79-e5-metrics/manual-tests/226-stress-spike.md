# Manual test #226: spike hiệu chỉnh Căng thẳng trên dữ liệu thật

Luồng `be-today-spikes`; kết quả: [docs/spikes/stress-energy-calibration-30d.md](../../../docs/spikes/stress-energy-calibration-30d.md).
Chỉ tiêu §12.3: Spearman Căng thẳng TB ngày ↔ `stress.avg` Garmin ≥ 0,60; chênh tỷ lệ dải Cao ≤ 10 điểm %.
**Không gọi Garmin**, không đổi tham số. Evidence chỉ có số tổng hợp, không chép số đo từng ngày.

## Chuẩn bị

```sh
mkdir -p data/db-backups
docker exec kinetiq-postgres pg_dump -U postgres -Fc kinetiq_e3_real > data/db-backups/kinetiq_e3_real-$(date +%Y%m%d)-spike.dump
docker exec kinetiq-postgres psql -U postgres -c "CREATE DATABASE kinetiq_e5_real TEMPLATE kinetiq_e3_real"
docker exec kinetiq-postgres psql -U postgres -c "ALTER DATABASE kinetiq_e5_real OWNER TO kinetiq_owner"
# Trong shell riêng: đặt KINETIQ_DATABASE_OWNER_URL và KINETIQ_DATABASE_URL trỏ kinetiq_e5_real (không in giá trị).
pnpm --filter @kinetiq/db migrate && pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/worker queue:migrate
pnpm --filter @kinetiq/worker renormalize -- --user spike-owner --from 2026-09-19 --to 2026-12-11
pnpm --filter @kinetiq/worker derived:recompute -- --user spike-owner --from 2026-09-19
```

Không ghi vào `kinetiq_e3_real` (chỉ đọc để sao). Nếu `CREATE DATABASE … TEMPLATE` báo còn kết nối, dừng tiến
trình giữ kết nối rồi chạy lại. Thiếu `ALTER DATABASE … OWNER` thì migrate thất bại không in lỗi (owner không có
quyền CREATE).

## Các ca

| Mã | Bước | Kết quả mong đợi | Lần chạy 12/12/2026 |
|---|---|---|---|
| MT-226-01 | Sao lưu, tạo bản sao, migrate | Dump > 0 byte; `kinetiq_e5_real` có 84 dòng `daily_metrics`; `select count(*) from drizzle.__drizzle_migrations` bằng 17 (tới 0016) | Đạt: dump 874.840 byte; 84 ngày; 17 |
| MT-226-02 | Kiểm endpoint trong `raw_payloads`: `select endpoint, count(*) from raw_payloads group by 1` | Ghi rõ endpoint thiếu | `daily-stress`, `body-battery` không có (chỉ sáu endpoint cũ); dùng cột `daily_metrics` từ `daily-summaries` (84/84 ngày) |
| MT-226-03 | `renormalize` rồi `derived:recompute` | Không gọi mạng; ghi 84 dòng `stress` | Đạt: 84 stress, 84 energy |
| MT-226-04 | Spearman `summary.avg` ↔ `stress_avg` (84 ngày và 12/11–11/12) | ≥ 0,60 | 0,73 (n 84), 0,76 (n 30): Đạt |
| MT-226-05 | Chênh tỷ lệ dải Cao (giây Cao / Nghỉ+Thấp+Vừa+Cao, trung bình theo ngày, bỏ ngày Garmin thiếu `stress_high_seconds`) | ≤ 10 điểm % | +6,8 (n 78) và +7,0 (n 27): Đạt, Kinetiq cao hơn |
| MT-226-06 | Báo cáo chỉ số tổng hợp | `docs/spikes/stress-energy-calibration-30d.md` không có chuỗi số đo từng ngày; ghi số ngày dùng được | Đạt |
| MT-226-07 | Không đổi tham số | `git diff packages/scoring/src/params` trống | Đạt |
