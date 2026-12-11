---
phase: 2
title: "Nền cá nhân, giao diện giải thích"
status: in-progress
priority: P0
effort: "2 luồng song song"
dependencies: [1]
---

# Phase 2: Nền cá nhân, giao diện giải thích

## `be-baseline` (#55)

`packages/scoring/src/baseline.ts`: trung vị, MAD, σ có sàn (nhân 1,5 khi 7–13 ngày), z kẹp ±3, giai
đoạn hiệu chỉnh `learning/provisional/full` kèm `n`; bỏ ngày ốm và ngày không hợp lệ; `ewma.ts` (§2.3);
`normal-cdf.ts` (A&S 26.2.17, §2.4). `physiological-day.ts`: giấc ngủ chính là dòng `sleeps` Garmin chọn,
gắn vào ngày dậy ở bất kỳ giờ nào (Spec §2.1, sửa 11/12), ngủ trưa, ranh giới 04:00 khi không có dòng `sleeps`; dùng lại `physiologicalDayWindow` của
`@kinetiq/sources` nếu khớp, không viết lại. `validate.ts`: bảng §3.1 và ca biên #54. Test chạy thật:
ca ngủ 23:30–06:10 gắn vào ngày thức dậy, Φ sai số < 1e−7; ca còn lại `it.todo`. Kịch bản
`manual-tests/55-baseline-day-validation.md` (lệnh in kết quả cho dữ liệu mẫu).

- [ ] Nền, EWMA, Φ, ngày sinh lý, kiểm tra hợp lệ

## `fe-explain` (#69, phần giao diện)

Màn giải thích điểm `/diem/[ngay]/[loai]` (`loai`: `hoi-phuc`, `giac-ngu`, `strain`): vòng điểm, dải,
phần "Vì sao" liệt kê thành phần (ví dụ "HRV đêm qua 61 ms, cao hơn nền 3 ms · đóng góp +0,25"), trọng
số, cờ, trần an toàn đã áp, `algoVersion`; Giấc ngủ có nhu cầu ngủ, chỉ số phụ, giờ nên đi ngủ; Strain
có từng buổi tập và Strain mục tiêu. Dữ liệu từ fixture `@kinetiq/contracts` qua một hàm tải duy nhất
`apps/web/src/lib/scores/load-score-day.ts` (đợt 4 đổi sang API). Dùng thành phần của #56, #59. Kịch bản
`manual-tests/69-score-explain.md`, ca chụp 402×874 và 430×932.

- [x] Màn giải thích bằng fixture

## `be-hrzones` (thêm 11/12/2026, phục vụ #63, #64)

Đồng bộ endpoint Garmin `heart-rate-zones` (tĩnh, một lần mỗi lần đồng bộ), lưu `raw_payloads`, chuẩn
hoá vào bảng `source_hr_profiles` (migration 0010, RLS), máy chủ giả lập phát lại, hàm
`readHrProfile` trả `hrMaxBpm` và `hrZoneFloorsBpm` cho `ProfileInput`. Kịch bản
`manual-tests/hr-zones-sync.md`.

- [ ] Đồng bộ, bảng, chuẩn hoá, hàm đọc

## Ghi chú sau `fe-explain`

- URL sai hiện trang không tìm thấy nhưng trả HTTP 200 (Next.js 16 stream layout trước `notFound()`);
  ghi ở MT-69-09, chưa sửa.
- Fixture "thiếu HRV" và "trần an toàn" đang ở `apps/web/src/lib/scores/score-samples.ts`; luồng
  `be-scores-api` chuyển vào `packages/contracts/src/fixtures/scores.ts`.
