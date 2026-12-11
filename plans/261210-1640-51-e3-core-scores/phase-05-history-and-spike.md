---
phase: 5
title: "Tính lại lịch sử, spike 30 ngày"
status: in-progress
priority: P1
effort: "2 luồng song song"
dependencies: [4]
---

# Phase 5: Tính lại lịch sử, spike 30 ngày

## `be-history` (#67)

Hàng đợi `recompute-history` `{ userId, algoVersion, cursorDate, toDate }`: mỗi job tính một lô 14 ngày
rồi xếp lô kế tiếp; lỗi giữa chừng pg-boss thử lại đúng lô, upsert nên chạy lại an toàn; khởi động khi
worker thấy người có ngày dữ liệu mà chưa có điểm `ALGO_VERSION` (lệnh `scores:recompute-all` để chạy
tay). Điểm phiên bản cũ giữ nguyên, API vẫn đọc được trong lúc chạy. Kịch bản
`manual-tests/67-recompute-history.md` (đổi `ALGO_VERSION` thử bằng biến môi trường dev, ngắt worker
giữa lô, chạy lại, đếm dòng theo phiên bản).

- [ ] Hàng đợi theo lô, chạy tiếp được

## `be-spike` (#68)

Database `kinetiq_e3_real`; key thật nạp bằng `sources:connect-from-env` như E2 (đọc
`tools/garmin-spike/.env` của checkout chính bằng `set -a; source …` trong cùng lệnh, không in). Nạp
lịch sử sâu nhất lệnh cho phép (mục tiêu ≥ 58 ngày để có 30 ngày điểm đầy đủ), chạy `scores:recompute`.
Script `apps/worker/src/scripts/score-calibration-report.ts` tính các chỉ tiêu Spec §12.3 làm được: tỷ
lệ dải Hồi phục, Spearman Hồi phục ↔ Body Battery sáng, Giấc ngủ % trung vị, Strain ngày ít vận động,
Strain buổi chạy, Spearman Giấc ngủ ↔ `vendor_score`; đọc `cam-nhan.csv` (ngày, năng lượng 1–5) nếu có.
Tạo `reports/cam-nhan.csv` mẫu chỉ có cột ngày. Báo cáo `docs/spikes/score-calibration-30d.md`: số
ngày, kết quả từng chỉ tiêu, đạt/không, đề xuất (không sửa tham số). Không chép chuỗi số đo thô.

- [ ] Nạp dữ liệu thật, script, báo cáo, CSV mẫu
