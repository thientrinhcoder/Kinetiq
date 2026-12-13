---
phase: 1
title: "Ngưỡng TRIMP 0,20 và tính lại lịch sử"
status: pending
priority: P1
---

# Phase 01: Ngưỡng TRIMP 0,20

## Bối cảnh

Strain đã dùng nhịp tim cả ngày, nhưng TRIMP bỏ các mẫu dưới 30% dự trữ nhịp tim. Ngưỡng này nằm khoảng
93 bpm, nên đi bộ và việc nhà không được cộng. Xem
[backtest](../reports/backtest-261212-1550-strain-trimp-threshold.md).

## File

| File | Thay đổi |
|---|---|
| `packages/scoring/src/params/v1.ts` | `trimpMinReserve: 0.2`; `ALGO_VERSION = "1.2.0"` |
| `packages/scoring/src/strain.ts` | Sửa hai comment còn ghi "x < 0,30" và "xᵢ ≥ 0,30" |
| `packages/scoring/src/strain.test.ts` | Thêm ca: mẫu ở x = 0,19 cho 0, mẫu ở x = 0,20 được tính; ca cũ phụ thuộc 0,30 thì sửa theo spec mới |
| `docs/health-metrics-formula-spec.md` | §6.2 đổi ngưỡng và lý do (mức nhẹ, sinh hoạt hằng ngày, theo backtest); §11 bảng tham số; §12.4 bỏ dòng đã làm; §14 changelog 1.2.0; §16.1 và §17.1: ghi rằng ngưỡng vận động của Căng thẳng và Năng lượng **tạm giữ 0,30**, sẽ xem lại khi làm epic Căng thẳng (xem "Bước sau" trong plan) |
| `docs/spikes/score-calibration-30d.md` | Thêm mục kết quả sau đổi, trỏ tới báo cáo backtest |

## Các bước

1. Đổi tham số và comment, chạy `pnpm --filter @kinetiq/scoring test`.
2. Kiểm test vector §13 (buổi chạy 9,8, ngày 11,0): hai giá trị này không đổi, vì vector chỉ có mẫu ở
   x = 0,74 và x = 0,33.
3. Cập nhật spec và changelog.
4. Sao lưu: `docker exec kinetiq-postgres pg_dump -U postgres -Fc kinetiq_e3_real > <scratchpad>/kinetiq_e3_real-261212.dump`.
5. Chạy `pnpm --filter @kinetiq/worker scores:recompute-all` trên `kinetiq_e3_real` để tính lại dòng `1.2.0`.
6. Chạy `scores:calibration` và backtest SQL. Kỳ vọng: trung vị ngày không tập khoảng 4,8, ngày có tập
   khoảng 11,5. Lưu kết quả vào `evidence/strain-recompute.txt`.
7. Chạy `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

## Rủi ro

- Điểm Strain cũ trên giao diện tăng ngay sau khi tính lại. Strain mục tiêu và nhu cầu ngủ (phần bù
  strain) của các ngày sau cũng tăng theo. Đây là thay đổi chủ ý; Strain mục tiêu §6.5 không đổi tham số.
- Ngày có nhịp tim cao vì ốm hoặc căng thẳng sẽ có Strain cao hơn trước, vì Strain đo theo nhịp tim.

## Hoàn tác

Đặt lại `trimpMinReserve: 0.3` và `ALGO_VERSION = "1.1.0"`, rồi chạy `scores:recompute-all`. Dòng `1.1.0`
cũ vẫn còn nếu bảng `scores` khoá theo `algo_version`; không còn thì khôi phục từ bản sao lưu ở bước 4.
