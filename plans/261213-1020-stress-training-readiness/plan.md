---
title: "Căng thẳng trong ngày, Trạng thái tập luyện và Sẵn sàng tập"
description: "Tự tính ba chỉ số gói Garmin Personal không trả: chuỗi stress trong ngày (§16), Training Status và Training Readiness, hiển thị ở tab Chỉ số."
status: completed
priority: P1
effort: "6 đợt agent"
branch: feat/stress-training-readiness
tags: [scoring, backend, worker, frontend, database]
blockedBy: []
blocks: []
created: 2026-12-13
---

# Căng thẳng, Trạng thái tập luyện, Sẵn sàng tập

Nguồn: [danh mục dữ liệu Garmin](../../docs/garmin-connect-data-catalog.md) §11 (những gì gói Personal
không có), [đặc tả công thức](../../docs/health-metrics-formula-spec.md) §7 (tải), §12.3 (chỉ tiêu hiệu
chỉnh), §16 (Căng thẳng), [plan Strain và vòng Năng lượng](../261212-1550-strain-daily-activity-and-energy-ring/plan.md)
(mục "Bước sau": xung đột ngưỡng vận động của §16).

## Hợp đồng

- **Outcome:** ba chỉ số mới tính từ dữ liệu đã lưu, xem được ở tab **Chỉ số**:
  1. **Căng thẳng** (§16): điểm 0–100 theo từng mẫu 2 phút, trung bình ngày, thời gian theo mức; trang
     `/chi-so/cang-thang` có đường trong ngày.
  2. **Trạng thái tập luyện**: nhãn theo kiểu Garmin (Hiệu quả, Duy trì, Phục hồi, Quá tải, Giảm sút, Không
     hiệu quả, Chưa đủ dữ liệu) từ tải ACWR, xu hướng VO2 max và HRV Status.
  3. **Sẵn sàng tập**: điểm 0–100 tổng hợp Hồi phục, Sleep Score Garmin, nợ ngủ, tải ngắn hạn, thời gian
     hồi phục ước tính và stress hôm trước.
- **Ràng buộc:**
  - Không công thức nào được code trước khi chủ dự án duyệt spec ở phase 00.
  - Không dùng số giả hay dữ liệu mock trong sản phẩm. Chỉ lấy dữ liệu Garmin thật đã lưu, gọi thêm endpoint
    `vo2max`, và tách thêm từ bản thô đã có.
  - Sao lưu database trước mọi migration hoặc ghi dữ liệu hàng loạt. Database dữ liệu thật là
    `kinetiq_e3_real`.
  - Mỗi luồng song song chạy trong một worktree riêng. Commit chỉ ở máy; chủ dự án quyết định việc push.
  - Conventional commit không nhắc tới AI, không ghi mã plan hay phase trong code.
  - Không in mật khẩu, URL kết nối hay cookie ra log và báo cáo.
- **Ngoài phạm vi:**
  - Chuỗi giai đoạn ngủ theo phút: không dựng, vì đoán từ nhịp tim 2 phút có độ chính xác thấp.
  - Năng lượng Kinetiq §17 (epic sau, dùng chuỗi stress của plan này).
  - Đổi màn Hôm nay và thẻ khuyến nghị §10.
- **Tiêu chí hoàn thành:**
  - `pnpm build && pnpm lint && pnpm typecheck && pnpm test` xanh.
  - Căng thẳng đạt chỉ tiêu §12.3 trên 84 ngày thật: Spearman với `stress.avg` của Garmin ≥ 0,60, và tỷ lệ
    thời gian dải "cao" chênh không quá 10 điểm phần trăm. Nếu không đạt thì báo số thật, không nới chỉ tiêu.
  - Trạng thái tập luyện và Sẵn sàng tập có test vector trong spec và test cạnh code.
  - Ba trang ở tab Chỉ số có ảnh 402×874 và 430×932 chụp từ bản sao dữ liệu thật.
  - Có review độc lập trước khi mở PR.

## Quyết định thiết kế (13/12/2026)

| Quyết định | Lý do |
|---|---|
| Hiển thị ở tab Chỉ số (`/chi-so/cang-thang`, `/chi-so/tap-luyen`); màn Hôm nay giữ nguyên | Tab Chỉ số đã có chỗ chờ "Căng thẳng", "Mức gắng sức"; bốn vòng Hôm nay vừa chốt ở PR #269, #271 |
| Phase 00 (spec) và phase 01 (dữ liệu) chạy song song; phase 02–04 chạy nối tiếp sau khi chủ dự án duyệt spec | Phase 02–04 cùng sửa `scores`, worker tính lại, hợp đồng và tab Chỉ số, nên chạy song song sẽ ghi đè nhau |
| Căng thẳng hiệu chỉnh trên thời gian theo mức stress của Garmin (`daily-summaries: stress.*DurationInMillis`) | Đây là số đối chiếu thật duy nhất; Garmin không trả chuỗi stress |
| Tải cho Trạng thái tập luyện ưu tiên Training Load từng buổi của Garmin (`activityTrainingLoad`, có ở 45/45 buổi); TRIMP Kinetiq là dự phòng | Gần với cách Garmin xếp trạng thái hơn |
| Sẵn sàng tập ghi nhãn "Tạm tính" tới khi có ít nhất 30 ngày cảm nhận năng lượng 1–5 để hiệu chỉnh trọng số | Không có số Training Readiness của Garmin để đối chiếu |

## Phase

| Phase | Nội dung | Phụ thuộc |
|---|---|---|
| [00](./phase-00-spec-and-backtest.md) | Spec §16 chỉnh ngưỡng bằng backtest; spec mới cho Trạng thái tập luyện và Sẵn sàng tập | — |
| [01](./phase-01-data-ingest.md) | Tách thời gian stress Garmin, Training Load từng buổi; endpoint `vo2max`; migration và nạp lại | — (song song với 00) |
| [02](./phase-02-stress.md) | Căng thẳng: hàm tính, worker, API, trang `/chi-so/cang-thang` | 00 đã duyệt, 01 |
| [03](./phase-03-training-status.md) | Trạng thái tập luyện: hàm tính, worker, API, trang `/chi-so/tap-luyen` | 00 đã duyệt, 01, 02 |
| [04](./phase-04-readiness.md) | Sẵn sàng tập: hàm tính, API, thẻ trên `/chi-so/tap-luyen` | 02, 03 |
| [05](./phase-05-review-and-evidence.md) | Review độc lập, ảnh bằng chứng, chạy lại cổng kiểm | 04 |

## Cổng duyệt

Sau phase 00, người điều phối trình chủ dự án các ngưỡng §16 đề xuất (kèm số backtest), bộ luật Trạng thái
tập luyện và trọng số Sẵn sàng tập. Phase 02 chỉ bắt đầu khi chủ dự án đồng ý.

## Quyết định sau phase 00 (13/12/2026)

| Câu | Chủ dự án chọn |
|---|---|
| Nguồn tải Trạng thái tập luyện | Training Load Garmin từng buổi; buổi không có số dùng TRIMP buổi |
| Số ngày giữ nhãn trước khi đổi | 2 ngày |
| Thời gian hồi phục | Theo tải buổi (0,4 giờ/điểm, tối đa 72 giờ/buổi) |
| Bỏ Peaking/Strained; 4 dải 80/60/40; trọng số A; v1 không loại ngủ trưa | Người điều phối chọn mặc định theo đề xuất |
| Ngưỡng vận động của Căng thẳng | 0,30, tham số riêng của Căng thẳng/Năng lượng, tách hẳn khỏi ngưỡng TRIMP 0,20 của Strain (không dùng chung hằng số) |

Trước phase 03: điều tra ACWR tính lại lệch `scores.components.load.acwr` tới 0,144 từ 20/10/2026.

## Việc sau

- **Hiệu năng tính lại điểm** (review 13/12/2026, phát hiện 4): mỗi lần tính lại đọc 113–140 ngày bằng truy vấn tuần
  tự (ba truy vấn mỗi ngày trong `readStrainInput`), và chuỗi tải `buildTrainingChain` dựng hai lần mỗi ngày. Chưa là
  lỗi ở quy mô gia đình. Khi cần: đọc gộp `hr_samples`, `activities`, `sleeps` của cả khoảng bằng một truy vấn mỗi
  bảng và dựng chuỗi tải một lần cho mỗi ngày rồi truyền cho Trạng thái tập luyện và Sẵn sàng tập.
