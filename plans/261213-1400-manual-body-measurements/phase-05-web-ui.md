---
phase: 5
title: "Giao diện"
status: completed
priority: P1
effort: "6h"
dependencies: [4]
---

# Phase 5: Giao diện

## Goal
Người dùng thấy và nhập số đo cơ thể ngay trong hồ sơ, và màn chỉ số nói rõ mỗi số lấy từ đâu.

## Files to Create / Modify
- Modify: `apps/web/src/app/toi/health-profile-card.tsx` và `health-profile-copy.ts`. Dòng Cân nặng hiện lần đo mới nhất, kèm dòng phụ `Nhập tay · 05/12/2026` hoặc `Garmin · 10/12/2026`. Bỏ câu "Dùng để tính lượng nước…" khỏi ô nhập vì ô nhập đã bỏ. Câu giải thích chuyển sang mục Số đo cơ thể.
- Modify: `apps/web/src/app/toi/ho-so/health-profile-form.tsx` và `apps/web/src/app/toi/health-profile-form.ts`. Bỏ ô Cân nặng.
- Create: `apps/web/src/app/toi/so-do-co-the/page.tsx` và các thành phần đi kèm, theo mẫu `/toi/xet-nghiem`:
  - Danh sách lần khám, mới nhất trước. Ví dụ một dòng: `05/12/2026 · 68,4 kg · Mỡ 22,5% · Cơ 49,8 kg`.
  - Nút **Thêm lần khám** mở biểu mẫu. Biểu mẫu có Ngày đo (mặc định hôm nay), Cân nặng (kg), Tỷ lệ mỡ (%), Khối lượng cơ (kg), và mục **Thêm chỉ số** chứa Khối lượng xương, Tỷ lệ nước, Mỡ nội tạng, Tuổi trao đổi chất.
  - Sửa và xoá từng dòng. Khi xoá thì hỏi lại: "Xoá lần khám ngày 05/12/2026?"
  - Lỗi 503 thì hiện câu của API, và hồ sơ không đổi.
- Modify: `apps/web/src/app/toi/health-profile-links.ts` (link tới `/toi/so-do-co-the`).
- Modify: thành phần ô chỉ số `body.*` ở `apps/web/src/components/metrics/…`. Hiện dòng nguồn từ `provenance`.
- Modify: `docs/design/health-profile.md` và `docs/design/metrics-body.md`. Ghi mục mới và dòng nguồn.

## Tasks & Steps
1. Đọc `docs/design-guidelines.md` và `docs/design/health-profile.md` trước khi dựng.
2. Lời văn để một chỗ trong `health-profile-copy.ts` và có test.
3. Dựng trang, rồi chụp màn hình bằng trình duyệt sau khi chạy web local với dữ liệu thật (theo memory "Dữ liệu thật ở DB local kinetiq").

## Verification
- `pnpm --filter @kinetiq/web test` và `pnpm --filter @kinetiq/web typecheck`.
- Chụp ba ảnh `/toi`, `/toi/so-do-co-the` (trống và có dữ liệu) và màn Cơ thể, lưu vào `plans/reports/`.
