---
phase: 3
title: "Bốn công thức"
status: completed
priority: P0
effort: "4 luồng song song"
dependencies: [2]
---

# Phase 3: Bốn công thức

Hàm thuần trong `packages/scoring/src/`, chỉ dùng `types.ts`, `params/v1.ts`, `baseline.ts`. Mỗi luồng
sở hữu tệp của mình và thêm một dòng export vào `index.ts`. Kết quả luôn kèm `components` và `flags`.

## `be-recovery` (#58)

`recovery.ts`: §4.1–§4.3; z_sleep nhận `sleepPct` qua tham số; thiếu HRV không tính; trần an toàn nhận
cờ `illnessSigns` (≥ 2 dấu hiệu §9 tính từ chuỗi z có sẵn), `journalSick` (mặc định false), nhiệt độ da
(không có ở Personal, bỏ). Test chạy thật: hai test vector §13 phần Hồi phục; hai bộ dữ liệu giống hệt
gắn nhãn Cirqa và Fenix cho cùng điểm. Kịch bản `manual-tests/58-recovery.md`.

- [x] Hồi phục, trần an toàn, test vector

## `be-sleep` (#61)

`sleep.ts`: nhu cầu ngủ §5.1 (nền theo tuổi hoặc `sleepNeedBaseMin`, bù strain, nợ ngủ 3 đêm, trừ ngủ
trưa), điểm và dải §5.2, chỉ số phụ §5.3 (trung bình vòng tròn), giờ nên đi ngủ §5.4. Test chạy thật:
test vector §13 phần Giấc ngủ (500,3 phút, 86%, 21:25), trung bình vòng tròn 23:50 và 00:10 cho 00:00.
Kịch bản `manual-tests/61-sleep.md`.

- [x] Nhu cầu ngủ, điểm, chỉ số phụ, giờ nên đi ngủ

## `be-strain` (#63)

`strain.ts`: HRmax, HRrest, % dự trữ §6.1, TRIMP §6.2 (Δt tối đa 5 phút, bỏ x < 0,30, b theo giới tính),
dự phòng theo vùng, thang §6.3, Strain ngày và từng buổi (không cộng Strain), độ phủ đeo §3.1, tải cơ
bắp §6.4 (nhận `strengthSets[]`; dữ liệu chuẩn hoá chưa có thì trả rỗng và ghi trong báo cáo). Test chạy
thật: test vector §13 phần Strain (9,8 và 11,0), tính đơn điệu theo TRIMP trên dãy tăng. Kịch bản
`manual-tests/63-strain.md`.

- [x] Strain ngày, từng buổi, tải cơ bắp

## `be-load` (#64)

`load.ts`: tải cấp tính, mãn tính EWMA 7/28, ACWR, chênh 7/28, độ đơn điệu, nhãn §7; `target-strain.ts`
§6.5; `hr-zones.ts` §8 (ưu tiên vùng Garmin nếu có, không thì Karvonen). Tham số đọc từ `params/v1.ts`
(§11). Test chạy thật: Strain mục tiêu (Recovery 76, ACWR 0,82 → 11,6–14,6), vùng 2 (132–145). Kịch
bản `manual-tests/64-load-target-zones.md`.

- [x] Tải 7/28, Strain mục tiêu, vùng nhịp tim
