---
title: "Số đo cơ thể tự nhập theo từng lần khám"
description: "Người dùng nhập cân nặng, tỷ lệ mỡ, khối lượng cơ… mỗi lần đi khám; mỗi chỉ số cơ thể lấy lần đo mới nhất từ Garmin hoặc từ số tự nhập, kèm nguồn và ngày đo."
status: completed
priority: P1
effort: "3–4 ngày"
branch: feat/manual-body-measurements
tags: [database, backend, worker, frontend]
blockedBy: []
blocks: []
created: 2026-12-13
---

# Số đo cơ thể tự nhập theo từng lần khám

## Bối cảnh

Hiện có hai đường đọc chỉ số cơ thể, không đường nào lấy số từ đường kia:

- Màn chỉ số `body.*` ([metric-columns.ts](../../apps/api/src/metrics/metric-columns.ts) `BODY_COLUMNS`,
  [screen-reads.ts](../../apps/api/src/metrics/screen-reads.ts) `readLatestBody`, [build-trend.ts](../../apps/api/src/metrics/build-trend.ts))
  chỉ đọc `body_measurements`, và bảng này hiện chỉ có dòng do Garmin ghi.
- Công thức chỉ đọc `profiles.weight_kg`. Hai chỗ dùng là nước gợi ý ([today-reads.ts](../../apps/api/src/today/today-reads.ts) `readWeightKg`)
  và tải sức mạnh của Strain ([score-store.ts](../../apps/worker/src/scores/score-store.ts) `bodyWeightKg`).

## Quyết định đã chốt (13/12/2026)

1. Mỗi lần khám người dùng nhập là một dòng trong `body_measurements` với `source = 'manual'`, và có lịch sử.
   Mỗi ngày đo có tối đa một dòng (khoá tự nhiên `user_id, source, measure_date`). Chiều cao vẫn là một giá trị trong `profiles`.
2. Mỗi chỉ số lấy **lần đo mới nhất có giá trị** của chỉ số đó, Garmin hay tự nhập đều được, rồi hiển thị kèm nguồn,
   ví dụ `Nhập tay · 05/12/2026` hoặc `Garmin · 10/12/2026`.

Mặc định chọn khi lập plan (ghi lại để soát):

- Hai nguồn cùng ngày thì dòng tự nhập thắng, vì đó là số người dùng chủ động ghi từ lần khám.
- Gộp theo **từng chỉ số**, không theo cả dòng. Ví dụ ngày 10/12 Garmin chỉ có cân nặng, còn lần khám 05/12 có
  tỷ lệ mỡ 22,5%: màn hiện cân nặng của Garmin và tỷ lệ mỡ của lần khám.
- Biểu mẫu không có ô BMI. Với dòng tự nhập, BMI tính lúc đọc từ cân nặng của dòng đó và chiều cao hiện có trong hồ sơ.
- `profiles.weight_kg` được chuyển thành một dòng `manual`, sau đó bỏ cột. Ô Cân nặng rời khỏi `/toi/ho-so`.
- Công thức dùng cân nặng **tính tới từng ngày** (lần cân mới nhất không sau ngày đó), thay cho một số cho mọi ngày.

## Phases

| # | Phase | Status | Phụ thuộc |
|---|-------|--------|-----------|
| 1 | [Hợp đồng và database](./phase-01-contracts-and-database.md) | Completed | — |
| 2 | [Đọc gộp theo lần đo mới nhất](./phase-02-merged-body-reads.md) | Completed | 1 |
| 3 | [Cân nặng cho công thức](./phase-03-weight-for-formulas.md) | Completed | 2 |
| 4 | [API số đo tự nhập](./phase-04-body-measurements-api.md) | Completed | 1, 2 |
| 5 | [Giao diện](./phase-05-web-ui.md) | Completed | 4 |
| 6 | [Kiểm thử, tài liệu, rà soát](./phase-06-verify-and-docs.md) | Completed | 1–5 |

## Tiêu chí nghiệm thu

- [ ] Người dùng thêm, sửa, xoá được lần khám (ngày đo cùng ít nhất một chỉ số) trong mục Số đo cơ thể của hồ sơ.
- [ ] Màn `body.*` hiện lần đo mới nhất của từng chỉ số từ cả hai nguồn, có dòng nguồn và ngày đo. Đồ thị xu hướng có điểm của cả hai nguồn, mỗi ngày một điểm.
- [ ] Nước gợi ý và Strain dùng cân nặng mới nhất không sau ngày được tính, từ cả hai nguồn. Người chỉ có Garmin cân giờ cũng có nước gợi ý.
- [ ] Lưu, sửa hay xoá một lần khám có cân nặng thì xếp job tính lại điểm 28 ngày gần nhất, trong cùng giao dịch, giống hồ sơ hiện tại.
- [ ] Đồng bộ Garmin không xoá hay ghi đè dòng `manual`.
- [ ] Cân nặng đang có trong `profiles` được giữ lại dưới dạng một lần khám, không mất dữ liệu.
- [ ] RLS và isolation check bao phủ các route mới. `pnpm -r typecheck`, `pnpm -r test` và `pnpm lint` đều qua.

## Ngoài phạm vi

- Nhập chiều cao theo lịch sử. Tuổi Kinetiq (§15.2, BMI) chưa làm.
- Đọc phiếu InBody bằng ảnh. Có thể nối vào luồng đọc phiếu của xét nghiệm sau.
- Mục tiêu cân nặng (`body.weight_goal`).

<!-- slug: manual-body-measurements -->
