---
phase: 0
title: "Hợp đồng, chốt PO"
status: completed
priority: P0
effort: "điều phối"
dependencies: []
---

# Phase 0: Hợp đồng và chốt PO

Làm trên `feat/e4-today` trước khi mở các luồng. Mọi luồng sau dùng chung kiểu ở đây.

## #75 PO: bộ chọn thành viên

Ghi [reports/po-member-picker.md](./reports/po-member-picker.md): bộ chọn thành viên trên màn Hôm nay
chỉ hiện cho **chủ gia đình** (`family_members.role = owner`) có ít nhất một thành viên, và được làm ở
E9 (F9.x). E4 không render bộ chọn cho bất kỳ ai. `member`, người chưa có gia đình và Admin hệ thống
không thấy bộ chọn. Admin không đọc dữ liệu sức khoẻ của người khác (RLS, F1.1). Tên issue "Admin" là
bản trước ngày 06/12/2026. Thêm ghi chú này vào [app-frame](../../docs/design/app-frame.md) dòng avatar.

- [x] Báo cáo PO, ghi chú app-frame

## Hợp đồng `packages/contracts/src/today.ts`

- Bỏ `CalibrationSchema` cũ; `TodayResponse.calibration` dùng `ScoreCalibrationSchema`. Để tránh vòng
  import (`scores.ts` đang import `today.ts`), chuyển `BASELINE_DAYS_REQUIRED`, `RecoveryZoneSchema`,
  `recoveryZoneOf`, `RECOVERY_ZONE_THRESHOLDS`, `ScoreCalibrationSchema` sang `score-common.ts` và
  export lại từ `index.ts`; tên export giữ nguyên.
- `TodayScores` giữ dạng hiện có, kèm `stage` trong `calibration` để hiện `Tạm tính`.
- Thêm `TodayActivitySchema`: `activityId`, `type`, `name | null`, `startAt` (ISO có offset),
  `durationMin` (≥ 0), `strain` (0–21, một chữ số, `null` khi chưa có điểm Strain).
- Thêm `RecommendationSchema`:
  - `status`: `ready` (có dải Hồi phục) | `insufficient_data`.
  - `driver`: luật ưu tiên cao nhất đã quyết định phần tập luyện, một trong `illness`, `hrv_low_streak`,
    `rhr_high_streak`, `resp_high`, `strain_streak`, `recovery_red`, `recovery_yellow`,
    `recovery_green_high_load`, `recovery_green`, `none`.
  - `headline`: một câu tiếng Việt, ví dụ `Hồi phục vừa: tập nhẹ vùng 2`.
  - `items`: mảng `{ kind: "training" | "sleep" | "recovery" | "nutrition", text: string }`, thứ tự
    theo §10.1, ví dụ `{ kind: "nutrition", text: "Hạn cà phê 14:45 · Hạn ăn tối 19:45" }`.
  - `targetStrain`: `{ min: number | null, max: number }` hoặc `null`.
  - `facts`: object có cấu trúc (kiểu `RecommendationFacts` định nghĩa ở contracts): dải Hồi phục, điểm
    đã làm tròn, cảnh báo đang bật kèm chuỗi số (ví dụ HRV `[58, 52, 49]`), ACWR và dải tải, số ngày
    Strain ≥ 14 liên tiếp, nợ ngủ phút, độ đều, giờ nên đi ngủ `HH:mm`, hạn cà phê, hạn ăn tối, nước
    ml (hoặc `null`), môn tập nhiều nhất 28 ngày, `skipped`: mảng `{ rule, reason }`.
- `TodayResponseSchema` thêm `recommendation`, `activities` (sắp theo `startAt`).
- Fixture: `todayReadyFixture` (xanh, có 2 hoạt động, có khuyến nghị), `todayLearningFixture`
  (`learning` 5/14, khuyến nghị `insufficient_data`), thêm `todayProvisionalFixture` (9/14, `Tạm tính`)
  và `todayAlertFixture` (`hrv_low_streak` 58 → 52 → 49 ms, dải vàng). Số liệu thực tế: HRV `58 ms`,
  nhịp nghỉ `52 bpm`, ngủ `432` phút (`7g12p`), `8.432` bước.
- Cập nhật `today.test.ts`, `fixtures.test.ts`, `apps/web/src/lib/api/type-checks.ts`, `mock.ts` cho
  khớp; `page.tsx` hiện tại chỉ sửa tối thiểu để còn biên dịch.

## Kiểu đầu vào luật `packages/scoring/src/recommend/types.ts`

`RecommendInput` (thuần, không I/O): ngày; dải và điểm Hồi phục, Giấc ngủ của ngày; z HRV, nhịp nghỉ
và nền (μ, σ), nhịp thở của 3 ngày gần nhất (cho chuỗi §9); cờ dấu hiệu ốm của ngày; Strain 7 ngày gần
nhất; `load` (ACWR, dải) và `target` của Strain ngày; nhu cầu ngủ, nợ ngủ, độ đều, giờ nên đi ngủ; cân
nặng kg (`null` được); số giờ vận động trong ngày; môn tập nhiều nhất 28 ngày. `recommend()` trả
`Recommendation` của contracts. Chỉ khai báo kiểu và chữ ký ở đợt 0; thân hàm thuộc `be-recommend`.

- [x] `score-common.ts`, `today.ts` mở rộng, fixture, test
- [x] `recommend/types.ts`
- [x] Bốn lệnh kiểm tra xanh, commit

## Thành công khi

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` xanh trên `feat/e4-today`; `GET /api/scores/:date`
và màn giải thích E3 không đổi hành vi.
