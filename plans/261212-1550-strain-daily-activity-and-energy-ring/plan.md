---
title: "Strain tính sinh hoạt hằng ngày và vòng Năng lượng trên màn Hôm nay"
description: "Hạ ngưỡng TRIMP 0,30 → 0,20 (algo 1.2.0, tính lại lịch sử) và thêm vòng thứ tư hiển thị Body Battery của Garmin."
status: pending
priority: P1
effort: "2 đợt agent"
branch: feat/strain-daily-activity-energy-ring
tags: [scoring, backend, frontend, design]
blockedBy: []
blocks: []
created: 2026-12-12
---

# Strain tính sinh hoạt hằng ngày và vòng Năng lượng

Nguồn: [đặc tả công thức](../../docs/health-metrics-formula-spec.md) §6, §11, §12, §16, §17;
[báo cáo hiệu chỉnh 30 ngày](../../docs/spikes/score-calibration-30d.md);
[backtest ngưỡng TRIMP 12/12](../reports/backtest-261212-1550-strain-trimp-threshold.md);
[plan E4](../261211-2118-70-e4-today/plan.md) (màn Hôm nay, `GET /api/today`).

## Hợp đồng

- **Outcome:**
  1. Strain ngày tính cả sinh hoạt hằng ngày: mẫu nhịp tim từ 20% dự trữ trở lên được cộng TRIMP.
     `ALGO_VERSION` lên `1.2.0`, toàn bộ lịch sử được tính lại.
  2. Màn Hôm nay có vòng thứ tư **Năng lượng** (0–100), hiển thị Body Battery hiện tại của Garmin kèm giờ
     cập nhật.
- **Ràng buộc:** không thêm thư viện; phải sao lưu database trước khi tính lại điểm; commit chỉ ở máy,
  không push và không mở PR khi chủ dự án chưa cho phép; conventional commit không nhắc tới AI, không
  ghi mã plan hay phase trong code.
- **Ngoài phạm vi:**
  - Năng lượng của Kinetiq §17 và Căng thẳng §16 (để sang epic sau, xem "Bước sau").
  - Chuỗi Body Battery trong ngày (endpoint `body-battery`), biểu đồ, màn giải thích cho vòng Năng lượng.
  - Đổi `a`, `c` của thang Strain.
- **Tiêu chí hoàn thành:**
  - `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` đều xanh.
  - Chạy lại backtest trên `kinetiq_e3_real` ra trung vị ngày không tập trong khoảng 2–6.
  - `GET /api/today` trả khối `energy`.
  - Màn `/` hiện bốn vòng, và cả bốn vòng cùng đầu thẻ khuyến nghị nằm trong màn đầu ở 402×874.
  - Có ảnh chụp 402×874 và 430×932 trong [evidence/](./evidence/).

## Quyết định (12/12/2026)

| Quyết định | Lý do |
|---|---|
| `trimpMinReserve` từ 0,30 xuống 0,20, không dùng dốc mềm hay ngưỡng 0,25 | Backtest 49 ngày không tập cho trung vị 4,8 (mục tiêu 2–6), gần Whoop nhất; chủ dự án chọn |
| Vòng Năng lượng giai đoạn 1 dùng Body Battery của Garmin; giai đoạn 2 đổi sang Năng lượng Kinetiq §17, khi đó số Garmin hiện phụ | Chủ dự án chọn: có vòng ngay, vẫn giữ hướng không phụ thuộc thiết bị |
| Đọc `daily_metrics.body_battery_latest` đã có; không lấy thêm endpoint | Cột đã được nạp từ `daily-summaries` (ví dụ 11/12: max 85, min 28, latest 84); vòng không cần chuỗi trong ngày |
| Vòng ghi rõ "Garmin" và giờ cập nhật (thời điểm đồng bộ gần nhất) | Đồng bộ chạy 6 lần/ngày cộng nút đồng bộ tay, nên số có thể cũ tới 4 giờ |
| Nhãn "Cuối ngày" chỉ khi dữ liệu được lấy sau khi ngày đã đóng; `asOf` là thời điểm dữ liệu của dòng ngày đó | `final = fetched_at >= 00:00 ngày kế tiếp giờ Việt Nam`; ngày đã qua mà lần lấy cuối còn trong ngày hiện `Garmin · 16:19, 11/12` |
| Dải màu dùng §17.2: 76–100 "Dồi dào", 51–75 "Ổn", 26–50 "Đang cạn", 0–25 "Cần nghỉ" | Giai đoạn 2 giữ nguyên dải nên người dùng không phải học lại |

### Bổ sung ngày 13/12/2026

| Quyết định | Lý do |
|---|---|
| Nguồn số của bốn vòng: Hồi phục giữ điểm Kinetiq; Giấc ngủ đổi sang Sleep Score của Garmin (`sleeps.vendor_score`, nguồn `sleep-daily: sleepScores.overall.value`); Strain giữ Kinetiq (công thức 1.2.0); Năng lượng giữ Body Battery Garmin | Chủ dự án chọn. Garmin Personal API không trả Training Readiness nên Hồi phục không đổi sang Garmin được. Điểm Giấc ngủ Kinetiq vẫn tính, vẫn dùng nội bộ cho Hồi phục, nhu cầu ngủ, giờ đi ngủ và luật §10 |
| Giấc ngủ dùng dải qualifier Garmin: 90–100 Rất tốt, 80–89 Tốt, 60–79 Khá, 0–59 Kém; vòng Giấc ngủ không còn là liên kết tới màn giải thích Kinetiq | Ngưỡng đã đối chiếu với 76 đêm thật, không mâu thuẫn. Bỏ liên kết để màn không hiện hai số giấc ngủ khác nhau |
| Bỏ mọi dòng trạng thái phụ dưới bốn vòng (`Độ tin cậy thấp`, dòng lý do, `Tạm tính`, `Đang học x/14`); dưới vòng chỉ còn tên, nhãn dải và (vòng Garmin) dòng nguồn; ngày chưa có số hiện `—` | Chủ dự án chọn: màn gọn hơn. Khối cảnh báo sắp ốm §9 trong thẻ khuyến nghị, màn giải thích điểm `/diem/...` và API `/api/scores` giữ nguyên |

## Phase

| Phase | Nội dung | Phụ thuộc |
|---|---|---|
| [01](./phase-01-strain-threshold.md) | Ngưỡng TRIMP 0,20, spec, test, `ALGO_VERSION 1.2.0`, tính lại lịch sử | — |
| [02](./phase-02-energy-ring.md) | Hợp đồng `energy`, API, thiết kế và giao diện vòng thứ tư | Không phụ thuộc phase 01; chạy song song được, hai phase không đụng chung file |

## Bước sau (epic riêng, chưa làm)

Làm Căng thẳng §16 rồi Năng lượng §17 của Kinetiq. Trước đó phải giải quyết một xung đột: §16 đang dùng
ngưỡng "vận động" 0,30 trùng với TRIMP, và thang `S = 100 × (x − 0,04) / 0,22` đạt 100 ở x = 0,26. Nếu
ngưỡng vận động hạ xuống 0,20 thì S chỉ lên tối đa khoảng 73, và dải "Cao" (76–100) sẽ không bao giờ
xuất hiện. Cần chỉnh lại `x1` (ví dụ 0,18) khi làm §16 và hiệu chỉnh với `stress.avg` của Garmin.

## Câu hỏi còn mở

- Nhấn vào vòng Năng lượng có mở trang nào không? Mặc định của plan là không mở trang nào, cho tới giai đoạn 2.
