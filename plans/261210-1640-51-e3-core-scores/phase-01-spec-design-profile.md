---
phase: 1
title: "Đặc tả, thiết kế, hồ sơ"
status: completed
priority: P0
effort: "4 luồng song song"
dependencies: [0]
---

# Phase 1: Đặc tả, thiết kế, hồ sơ

## `po-spec` (#53, #54)

#54: thêm mục "Ca biên" vào `docs/health-metrics-formula-spec.md` (sau §3.1): đêm thiếu dữ liệu (không
đeo, HRV thiếu, giấc ngủ < 180 phút), ngủ trưa (đoạn ngủ ngoài cửa sổ 03:00–14:00, ngủ trưa dài hơn
giấc chính), ca đêm (ngủ 08:00–15:30, ngủ hai đoạn), lệch múi giờ khi đi xa (dữ liệu Garmin có giờ GMT;
quy tắc gắn ngày sinh lý vẫn theo `Asia/Ho_Chi_Minh` ở v1, ghi rõ hạn chế), đổi thiết bị giữa chừng.
Mỗi ca: quy tắc, ví dụ giờ Việt Nam, điểm nào tính và điểm nào không, nhãn hiển thị. Đối chiếu
`physiologicalDayWindow` trong `packages/sources/src/garmin/merge-devices.ts` và
`docs/garmin-multi-device-rules.md`; chỗ lệch ghi rõ. Cập nhật changelog §14 (PATCH, không đổi số).
#53: viết `reports/po-spec-signoff.md`: checklist §2–§11 từng mục (đã đọc, nhất quán với tham số §11,
với dữ liệu Garmin đã chuẩn hoá trong `packages/db/src/schema/health.ts`), danh sách điểm cần chủ dự án
quyết, dòng ký "Người duyệt / ngày". Sửa AC "v1.0.0" thành `1.1.0` trong ghi chú. Kịch bản
`manual-tests/53-54-spec-review.md` (đối chiếu từng ca biên với hàm và dữ liệu mẫu).

- [x] Mục ca biên trong đặc tả
- [x] Checklist ký duyệt

## `ds-calibration` (#56)

Trạng thái "Đang học cơ thể bạn (5/14 ngày)", "Tạm tính" và "Độ tin cậy thấp" (kèm lý do: "Thiếu dữ liệu
đeo", "Thiếu HRV đêm qua", "Chỉ tính buổi tập"), mỗi trạng thái có biến thể cho vòng điểm và ô chỉ số.
Giao: `docs/design/score-states.md`; thành phần trình bày `apps/web/src/components/score/`
(`score-ring.tsx`, `metric-tile.tsx` nhận `state`, không gọi API); trang thử `/thu-diem` hiện mọi trạng
thái. Theo `docs/design-guidelines.md`, `docs/design/motion.md` và tiêu chí chấp nhận chung của
backlog. Kịch bản `manual-tests/56-calibration-states.md`, ca chụp 402×874 và 430×932.

- [x] Tài liệu, thành phần, trang thử

## `ds-score-bands` (#59)

Quy tắc hiển thị điểm theo Spec §4.4 và §5.2: dải màu Hồi phục (xanh ≥ 67, vàng 34–66, đỏ ≤ 33), dải
Giấc ngủ (Tối ưu ≥ 85, Đủ 70–84, Thiếu < 70), mức Strain theo bảng §6.3; nhãn chữ luôn đi kèm màu;
token màu kiểm tương phản bằng `docs/design/contrast-check.mjs`. Hàm `scoreBand(kind, value)` trong
`apps/web/src/components/score/score-bands.ts` (dùng `recoveryZoneOf` của contracts). Giao:
`docs/design/score-bands.md`; trang thử `/thu-diem` mục "Dải điểm" với giá trị biên 0, 33, 34, 66, 67,
100. Phối hợp: `ds-calibration` sở hữu `score-ring.tsx`; luồng này chỉ sở hữu `score-bands.ts` và tài
liệu, trang thử dùng mục riêng `apps/web/src/app/thu-diem/bands-section.tsx`. Kịch bản
`manual-tests/59-score-bands.md`.

- [x] Tài liệu, `score-bands.ts`, mục trang thử

## `be-profile` (hồ sơ, phục vụ #55, #61, #63)

Migration `0009_profiles_and_score_components.sql`: bảng `profiles` (`user_id` PK tham chiếu `user`,
`birth_year` 1900–năm nay, `sex` `male/female/unspecified`, `sleep_need_base_min` null hoặc 390–570),
bật RLS theo khuôn 0003 (ghi chỉ chủ, đọc chủ và chủ gia đình); thêm `scores.components jsonb not null
default '{}'`. Cập nhật `schema/health.ts`, `healthSchema`, test cách ly hiện có thêm bảng mới,
`docs/database-schema.md`. API `GET/PUT /api/me/profile` trong `MeModule` theo `ProfileSchema`, lỗi
tiếng Việt. Kịch bản `manual-tests/profile-api.md` (người A không đọc, không ghi hồ sơ người B).

- [x] Migration, schema, RLS, test cách ly
- [x] API hồ sơ
