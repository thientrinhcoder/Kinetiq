---
phase: 1
title: "Thiết kế, luật khuyến nghị, cân nặng"
status: in-progress
priority: P0
effort: "3 luồng song song"
dependencies: [0]
---

# Phase 1: Thiết kế, luật khuyến nghị, cân nặng

## `ds-today` (#76)

Viết [docs/design/today-screen.md](../../docs/design/today-screen.md): thứ tự khối từ trên xuống
(tiêu đề và bộ chọn ngày, hàng đồng bộ, ba vòng `md` 104px, thẻ khuyến nghị, lưới 2×2 chỉ số, hoạt
động trong ngày, nút **Ghi nhật ký**), chiều cao từng khối và chứng minh bằng số rằng ba vòng và đầu thẻ
khuyến nghị (badge, tiêu đề, dòng đầu) nằm trong 874 − thanh điều hướng − safe-area ở 402×874. Giải
phẫu thẻ khuyến nghị: `Card` + `RecoveryBadge`, `headline`, các dòng `items` có biểu tượng theo `kind`,
dòng Strain mục tiêu, cảnh báo §9 nổi trên đầu thẻ (chữ và biểu tượng, không chỉ màu). Trạng thái:
đầy đủ, `Tạm tính`, đang học (`Đang học cơ thể bạn (5/14 ngày)`), `insufficient_data`, có cảnh báo,
ngày cũ (bộ chọn đã lùi), không có hoạt động (`Chưa có hoạt động`), lỗi, đang tải (skeleton). Bộ chọn
ngày: nhãn `Hôm nay`, `Hôm qua`, sau đó `Thứ Ba, 09/12`; nút `›` tắt ở hôm nay; vùng chạm ≥ 44×44.
Ô chỉ số: nhãn, giá trị, chênh nền (`+4 ms`, `−3 bpm`), định dạng theo tiêu chí chung. Hoạt động: tên
hoặc loại tiếng Việt, giờ `06:10`, thời lượng `45p`, Strain `11,4`. Dùng token và component có sẵn
(`ScoreRing`, `MetricTile`, `Card`, `RecoveryBadge`, `ListRow`, `Skeleton`); thêm token chỉ khi
thiếu. Kèm trang mẫu tĩnh không có: ảnh chụp do `qa-ui` làm trên giao diện thật.

- [ ] `today-screen.md` đủ trạng thái, có phép tính màn đầu
- [ ] `manual-tests/76-today-design.md`

## `be-recommend` (#73)

`packages/scoring/src/alerts.ts`: `hrv_low_streak`, `rhr_high_streak`, `resp_high` theo `ALERTS` và
Spec §9 trên chuỗi ngày nhận vào; dấu hiệu ốm dùng lại `illnessSignsForDay`. Không làm
`rhr_very_high`, `spo2_low`, `temp_high`, không có câu "nên đi khám".

`packages/scoring/src/recommend/recommend.ts`: `recommend(input)` theo §10.1 (bỏ ưu tiên 1 phần khám
và ưu tiên 3), §10.2 đủ sáu dòng (ốm/cảnh báo → ≤ 8; đỏ → ≤ 10; vàng; xanh ACWR ≤ 1,3; xanh ACWR > 1,3;
≥ 2 ngày Strain ≥ 14 → ≤ 12), §10.3, §10.4, §10.5 (nước chỉ khi có cân nặng; hạn cà phê, ăn tối từ giờ
nên đi ngủ). Câu tiếng Việt từ mẫu cố định trong `recommend/copy.ts`, định dạng số theo tiêu chí chung
(`10,5`, `2.550 ml`, `14:45`). Không gợi ý calo, thực đơn, thực phẩm bổ sung, liều lượng. Thiếu đầu vào
thì bỏ luật, ghi `facts.skipped`; không có dải Hồi phục thì `status: insufficient_data` và headline
`Chưa đủ dữ liệu để gợi ý`.

Test case `it.todo` trong `recommend.test.ts`, `alerts.test.ts`, và các bộ đầu vào tương ứng trong script
`recommend:demo` (`packages/scoring/src/scripts/recommend-demo.ts`): mỗi dòng §10.2, mỗi luật §10.3–§10.5 một ca
thường và một ca biên (ACWR đúng 1,3; Strain đúng 14; nợ ngủ đúng 60; độ đều đúng 70; z HRV đúng −1,0);
thứ tự ưu tiên khi hai luật cùng bật; cùng đầu vào cho cùng kết quả (so `JSON.stringify`). Ghi chú phạm
vi E4 vào Spec §10 (một đoạn ngắn).

- [ ] `alerts.ts` có test case
- [ ] `recommend` có test case, script `recommend:demo`
- [ ] `manual-tests/73-recommendation-rules.md` (chạy hàm qua script `pnpm --filter @kinetiq/scoring recommend:demo` với các bộ đầu vào mẫu)

## `be-weight` (phục vụ #73)

Migration `0012_profiles_weight_kg.sql`: `profiles.weight_kg real null`, CHECK 30–250. Schema Drizzle,
`ProfileSchema` thêm `weightKg` (null được), `PUT /api/me/profile` nhận và lưu, `GET` trả. Worker
`score-store.ts` truyền `bodyWeightKg` từ hồ sơ; sửa cân nặng xếp tính lại 28 ngày như sửa hồ sơ hiện có.
Cập nhật `docs/database-schema.md`. Sao lưu database dev trước khi migrate.

- [ ] Migration, API, worker, test
- [ ] `manual-tests/weight-profile.md`
