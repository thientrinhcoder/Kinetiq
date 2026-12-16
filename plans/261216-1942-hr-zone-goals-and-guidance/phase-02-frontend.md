# Phase frontend (phase 5 của plan)

Sở hữu: `apps/web` only. Hợp đồng đã có trong `packages/contracts` (do phase backend làm); không sửa package.

## Việc

1. **Hồ sơ `/toi/ho-so`** (`apps/web/src/app/toi/ho-so/*`, `health-profile-form.ts`, `health-profile-copy.ts`):
   - `Mục tiêu phút vận động mỗi tuần` — ô số, gợi ý `Để trống: 150 phút (mức WHO)`, khoảng 30–1500.
   - `Mục tiêu thể lực` — 3 lựa chọn: `Duy trì` (giữ thể trạng, chủ yếu vùng 2, thêm vùng 3),
     `Tăng cường` (80/20: nền vùng 2 và buổi vùng 4–5), `Biohacking` (nhiều vùng 2, một buổi vùng 5 4×4 mỗi tuần).
   - `Giờ đồng bộ và khuyến nghị buổi sáng` — ô giờ, mặc định 06:25.
   - Thẻ tóm tắt ở `/toi` (`health-profile-card.tsx`) hiện ba giá trị.
2. **Thẻ tổng kết tối** (`components/today/evening-summary.tsx`, `advice-logic.ts`): khi `summary.hrZones`
   có, hiện phân bố zone của ngày (dùng lại `components/charts/hr-zone-bars.tsx` hoặc `zone-rows.tsx`) và phút
   vùng 2+ của từng buổi. Nhãn phút cường độ: `Phút vùng tim 2+ tuần này`.
3. **Tổng kết tuần** (`components/journal/weekly-summary-*`): bảng/thanh phút theo Z1–Z5 từ
   `intensityWeek.zones`, và khối `Tuần sau nên tập` từ `zoneGuidance` (mục tiêu vs thực tế theo %).
4. **Khuyến nghị buổi sáng** (advice card): khi `facts.zoneGuidance` có, một dòng giải thích vì sao chọn zone,
   ví dụ `Mục tiêu Tăng cường: tuần này vùng 4–5 mới 6%/15% → hôm nay buổi vùng 4`.
5. Mock data source (`lib/data-source/mock*`) cập nhật cho khớp hợp đồng mới nếu test cần.

Mọi chữ hiển thị bằng tiếng Việt, số theo định dạng hiện có (`formatNumber`). Theo `docs/design-guidelines.md`.

## Kiểm tra

`pnpm --filter web typecheck lint test` xanh. Chạy web với API thật (cổng 4111/4211, `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`)
và chụp ảnh hồ sơ, thẻ tối, tổng kết tuần vào `plans/261216-1942-hr-zone-goals-and-guidance/evidence/`.
