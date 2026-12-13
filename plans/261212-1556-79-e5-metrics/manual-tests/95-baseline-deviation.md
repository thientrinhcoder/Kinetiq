# Manual test #95 (phần API): dải nền và lịch sử cảnh báo trên màn Hồi phục

Luồng `be-metrics-api` trong [phase-02](../phase-02-chart-lib-api-derived-screens.md); báo cáo
[be-metrics-api-report.md](../reports/be-metrics-api-report.md). Phần tính do `be-formulas` kiểm ở
[95-baseline-deviation-calc.md](95-baseline-deviation-calc.md). Đặc tả `docs/health-metrics-formula-spec.md`
§9; lời văn [po-decisions.md](../reports/po-decisions.md) #94 và câu `illness` của phiên điều phối.

`GET /api/metrics/recovery?date=` trả thêm (hợp đồng chỉ thêm, xem báo cáo):

- `baselineBands`: `{hrv, restingHr, respiration}`, mỗi dải `{mean, sd, low, high}` hoặc `null` khi đang học.
- `alertHistory`: `{from, to, note, events}`, `from = to − 89` (90 ngày), sự kiện mới nhất trước. Mỗi sự kiện
  là `RecommendationAlert` kèm `date`, `title`, `message`; `illness` có thêm `signCount` 2–4.
- `hrv.night_avg`, `hr.resting` trong `metrics` mang `baseline` cùng dải.

## Chuẩn bị

Như [83-metrics-api.md](83-metrics-api.md) mục Chuẩn bị: database `kinetiq_e5_api`, API cổng **4922**, người
A seed 90 ngày (14/09–12/12/2026, seed 7, đã chạy `scores:recompute`), người B tài khoản chỉ Cirqa đồng bộ từ
`tools/garmin-fake` (16/10–14/11/2026). Hàm `call`, `db` và cookie `a.jar`, `b.jar` ở thư mục tạm `$MT`.

Ca MT-95-03, MT-95-04 sửa dữ liệu của A, nên **sao lưu trước** và khôi phục sau:

```sh
docker exec kinetiq-postgres pg_dump -U postgres -d kinetiq_e5_api -t daily_metrics --data-only -Fc > $MT/backup-daily-metrics.dump
# … chạy ca …
db "delete from daily_metrics"
docker exec -i kinetiq-postgres pg_restore -U postgres -d kinetiq_e5_api --data-only < $MT/backup-daily-metrics.dump
```

Lệnh xem nhanh:

```sh
ev() { call a "/api/metrics/recovery?date=$1" | sed '$d' | jq -c '[.alertHistory.events[]|select(.date>="2026-12-01")|[.date,.code,.signCount,.message]], [.alerts[].code], .baselineBands.hrv'; }
```

## Ca kiểm

| Mã | AC | Bước và dữ liệu | Kết quả mong đợi |
|---|---|---|---|
| MT-95-01 | Dải nền | `call a "/api/metrics/recovery?date=2026-12-10"`, xem `.baselineBands` | `hrv {mean 54.3, sd 5.72, low 48.87, high 60.32}`, `restingHr {54, 1.5, 52.5, 55.5}`, `respiration {14.3, 0.3, 14, 14.6}`; `low ≤ mean ≤ high` |
| MT-95-02 | Dải trên chỉ số | Cùng phản hồi, `.metrics[]` mã `hrv.night_avg` | `value 61.8`, `baseline` trùng `baselineBands.hrv` |
| MT-95-03 | Không cảnh báo từ một đêm | Sao lưu; `db "update daily_metrics set hrv_night_avg_ms=35 where user_id='$AID' and metric_date='2026-12-11'"`; `ev 2026-12-11`; `ev 2026-12-12` | Cả hai ngày: `events` từ 01/12 rỗng, `alerts` rỗng; `hrv.night_avg` ngày 11/12 là 35 (thấp hơn `low`) |
| MT-95-04 | Cảnh báo chuỗi 3 ngày và `illness` hôm nay | Tiếp ca trên: HRV 35 cho 10/12 và 12/12; `resting_hr_bpm=72` ngày 12/12; `ev 2026-12-12` | `hrv_low_streak` ngày 12/12, `series [35,35,35]`, câu `HRV của bạn thấp hơn mức nền 3 ngày liên tiếp (10/12–12/12/2026).`; `illness` `signCount 2`, câu `Hôm nay có 2 chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.`; `alerts` của ngày là `["illness","hrv_low_streak"]`. Khôi phục bản sao lưu, `ev 2026-12-12` lại rỗng |
| MT-95-05 | `illness` ngày khác | `call b "/api/metrics/recovery?date=2026-11-14"` (dữ liệu thật từ garmin-fake) | Sự kiện `["2026-11-10","illness",2,"Ngày 10/11 có 2 chỉ số cùng lệch khỏi mức nền."]` |
| MT-95-06 | Lịch sử 90 ngày | `call a "/api/metrics/recovery?date=2026-12-10"`, xem `.alertHistory` | `from 2026-09-12`, `to 2026-12-10`, `note "Đây là so sánh với mức nền của bạn, không phải chẩn đoán."`, 7 sự kiện `hrv_low_streak` mới nhất trước (19/11, 16/10, 15/10 … 11/10), câu có khoảng `(17/11–19/11/2026)` |
| MT-95-07 | `signCount` chỉ ở `illness` | Như MT-95-04, MT-95-06 | `hrv_low_streak` không có `signCount`; `illness` có số nguyên 2–4 |
| MT-95-08 | Hợp đồng | Mọi phản hồi trên | Qua `RecoveryScreenResponseSchema` ngay trong API (lệch là 500); fixture E4 của `RecommendationAlertSchema` vẫn parse (`pnpm test`) |

## Kết quả lần chạy 12/12/2026

8/8 ca ĐẠT. Số đo trong bảng là số thật của lần chạy này (seed 7 và dữ liệu spike). Sau MT-95-04,
`daily_metrics` đã khôi phục từ bản sao lưu (120 dòng trước và sau, HRV 10–12/12 của A lại là 61,8 / 60,5 / 61,1).

Ghi chú: `illness` bật theo luật sẵn có của `illnessSignsForDay` (≥ 2 dấu hiệu cùng một ngày), không phải luật
chuỗi; ba luật chuỗi (`hrv_low_streak`, `rhr_high_streak`, `resp_high`) không bật từ một đêm như MT-95-03.
