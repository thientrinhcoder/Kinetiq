# Báo cáo sửa fixture contracts

Nhánh `feat/e5-fixture-fix`, cắt từ `feat/e5-metrics`. Chỉ sửa fixture, chú thích, tài liệu và manual test; không đổi schema, không thêm dependency.

## Đã đổi gì

| # | Fixture | Cũ | Mới |
|---|---|---|---|
| 1 | `fitnessScreenCirqaFixture` | `fitness.vo2max` `no_data` | `unsupported` |
| 1 | `bodyScreenCirqaFixture` | `body.weight`, `bmi`, `fat_pct`, `muscle`, `bone`, `water_pct`, `visceral_fat`, `metabolic_age`, `weight_goal`, `cycle.phase` đều `no_data` | đều `unsupported`; `activity_day.*`, `nutrition.*` giữ nguyên |
| 1 | `trendVo2maxCirqaFixture` | `no_data` | `unsupported` (mã Garmin chưa từng có giá trị); `trendWeightNoDataFixture` giữ `no_data` vì là mẫu biểu đồ trống |
| 2 | `stressDayFullFixture`, `stressDayLowWearFixture`, `stressDayLearningFixture` | `gaps` không có `sleep` | thêm `{ kind: "sleep", startMin: -60, endMin: 370 }` (23:00 hôm trước tới 06:10), đứng trước hai khoảng vận động |
| 3 | `recoveryScreenAlertFixture` | chuỗi `58 → 52 → 49`, nền `sd: 5` | chuỗi `53 → 51 → 49`, nền `mean 58`, `sd 4,645`, dải `53,54–62,83` |
| 4 | `strainScreenFullFixture.hrZones` | `15, 24, 22, 13, 3` (tổng `1g17p`) | `15, 32, 22, 13, 3` (tổng `1g25p`) |

Số khoảng ngủ không đổi tổng thời lượng các dải: khoảng `sleep` nằm trước `WAKE_MIN`, chuỗi bắt đầu từ 06:10.

Trang mẫu `apps/web/src/app/thu-bieu-do/page.tsx`: bỏ prop `sleep` ở ba mẫu Căng thẳng vì `dayTrack` đã đọc khoảng `sleep` trong `gaps` (prop chỉ dùng khi `gaps` không có khoảng ngủ). Ba mẫu Năng lượng giữ prop vì fixture Năng lượng chưa có khoảng `sleep`.

## Kiểm chứng luật cảnh báo HRV

Script tạm (scratchpad, không commit) gọi `baselineDeviation` thật của `@kinetiq/scoring`, với 25 đêm lịch sử trung vị 58 ms:

- `58, 52, 49`: không có cảnh báo (đêm 58 có z = 0). Đúng mâu thuẫn ban đầu.
- `53, 51, 49`: `hrv_low_streak` bật, `series [53,51,49]`, `baseline 58`; dải HRV `mean 58`, `sd 4,6449`, `low 53,5407`, `high 62,8306`, khớp số đã dán trong fixture. σ ln = 0,08 (sàn); ngưỡng z ≤ −1 là `58·e^−0,08 = 53,54 ms`, nên cả ba đêm dưới ngưỡng.

## Số liệu khác phải sửa theo

- Thời lượng dải của `stressDayFullFixture` thực tế là `Nghỉ 4g56p`, `Thấp 5g06p`, `Vừa 2g06p`, `Cao 56p`, `Vận động 2g16p`, `Không đo 1g00p` (tổng 16g20p). Tài liệu và MT-106-14 ghi `5g38p`, `4g20p`, `1g48p`, `20p`, `2g16p`, `1g58p` từ trước, không khớp fixture (kiểm trên bản chưa sửa: chuỗi không đổi). Đã sửa `docs/design/charts.md` (bản vẽ chú giải) và MT-106-14 theo số thật của fixture.
- Vùng nhịp tim màn Strain: tài liệu, MT-90-05, MT-106-19, MT-107-15, chú thích `zone-rows.tsx`, `hr-zone-bars.tsx`, `charts.md` §7, `metrics-strain.md` đổi `24p`/`1g17p` thành `32p`/`1g25p`.
- Tài liệu Cirqa: `metrics-fitness.md`, `metrics-body.md` bỏ câu "fixture hiện trả `no_data`"; MT-82-05 (kèm script kiểm), MT-84-09, MT-99-05 ghi `Thiết bị không hỗ trợ`.
- `metrics-recovery.md` (khối cảnh báo, bảng mẫu, câu đọc): `53 → 51 → 49 ms · nền 58 ms`.
- `coordinator-followups.md`: bốn dòng chuyển `Đã sửa`.

## Lệnh kiểm và kết quả (ở worktree, theo thứ tự)

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | xanh |
| `pnpm build` | xanh |
| `pnpm lint` | xanh (một cảnh báo sẵn có ở `garmin-key-form.tsx`, không liên quan) |
| `pnpm typecheck` | xanh |
| `pnpm test` | xanh (it.todo không tính lỗi) |
| `pnpm --filter @kinetiq/contracts contracts:probe` | `TẤT CẢ ĐẠT (65 ca)` |
| `node docs/design/metric-dictionary.mjs --check` | `KHỚP 196 mã` |

## Lệch so với yêu cầu và câu hỏi mở

1. `strainScreenFullFixture.hrZones` tổng `1g25p` lớn hơn tổng hai buổi (`activityRunFixture` 42p + `activityStrengthFixture` 35p = 77p), nên không thể là tổng chính xác hai buổi mà không kéo dài buổi tập. Giữ nguyên `activity-detail.ts` (không đổi), đặt `hrZones` đúng số tài liệu và ghi chú trong comment. Thiết kế mô tả `hrZones` là "tổng các buổi của ngày"; nếu muốn đúng nghĩa đen, cần chọn lại số tài liệu (tổng 77p) hoặc thêm buổi tập.
2. Fixture cảnh báo của màn Hôm nay (`packages/contracts/src/fixtures/today.ts`, `today-screen.md`, test E4) vẫn dùng `58 → 52 → 49` với nền ẩn; ngoài phạm vi và không hiện cột nền. Cần quyết định có đồng bộ không.
3. Không có tiến trình nền nào được khởi động.
