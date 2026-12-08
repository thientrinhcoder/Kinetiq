---
phase: 4
title: "Dữ liệu về muộn"
status: completed
priority: P1
effort: "1 luồng"
dependencies: [3]
---

# Phase 4: Dữ liệu về muộn (#46)

Luồng `be-late`. Khi `sync-user` ghi payload mới (băm khác) cho ngày đã qua, gom các ngày sinh lý bị ảnh
hưởng và `send('recompute-scores', {userId, dates})`; handler gọi `recomputeScores` của
`@kinetiq/scoring` (E3 sẽ hiện thực tính điểm; bản này ghi log có cấu trúc các ngày nhận được và trả số
ngày). Không xếp job khi băm không đổi. Kịch bản `manual-tests/46-late-data-recompute.md` (máy chủ giả lập
đổi payload của hôm kia).

- [x] Phát hiện ngày đổi, xếp job đúng ngày, không xếp khi không đổi
