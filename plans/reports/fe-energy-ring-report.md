# Báo cáo: vòng Năng lượng trên màn Hôm nay

Ngày 12/12/2026. Worktree `agent-aadec5b9831c990de`, nhánh `worktree-agent-aadec5b9831c990de`.

## Đã làm

- **Hợp đồng** (`packages/contracts/src/today.ts`): `EnergySchema` gồm `value`, `max`, `min` (0–100 hoặc null), `band` (`full`, `ok`, `low`, `drained` hoặc null), `source: "garmin"`, `asOf`, `final`; `energyBandOf` theo §17.2; `TodayResponse.energy` bắt buộc. Fixture có số cho ba kịch bản và không số cho kịch bản đang học.
- **API**: `energy.ts` dựng khối `energy` từ `daily_metrics.body_battery_*` của đúng ngày xem, `asOf` là `updatedAt`, `final = date < hôm nay giờ Việt Nam`. `today-reads.ts` thêm `readBodyBattery`. OpenAPI sinh lại bằng `pnpm build`.
- **Giao diện**: `ScoreRow` bốn cột một hàng, vòng 80px; `EnergyRing` (không phải liên kết); `RingFace` tách khỏi `ScoreRing` để dùng chung; khung xương bốn cột.
- **Tài liệu**: `docs/design/energy-ring.md` (dải, màu, chữ phụ, bố cục, số đo).
- **Test**: biên 0, 25/26, 50/51, 75/76, 100 và null ở contracts, API, `energy-bands`, `EnergyRing`, `ScoreRow`; `final` theo ranh giới nửa đêm giờ Việt Nam.

## Cách chạy để chụp

Database: bản sao `kinetiq_fe_energy` tạo bằng `pg_dump` từ `kinetiq_e3_real` (chỉ đọc nguồn), áp thêm hai migration còn thiếu, đăng nhập bằng link mời trên bản sao. Bản sao đã xóa sau khi chụp; API cổng 4911 và web cổng 4912 đã dừng. Trên bản sao, tôi chỉnh dữ liệu để có đủ ca:

- 12/12 (hôm nay): chép dòng `daily_metrics` của 11/12 (`latest` đặt 62) và dòng `scores` của 09/12, vì dữ liệu thật dừng ở 11/12.
- 08/12: xóa ba cột Body Battery để có ngày không có số.
- 11/12 và 10/12 là dữ liệu Garmin thật, không chỉnh.

## Số đo

Xem `plans/261212-1550-strain-daily-activity-and-energy-ring/evidence/measurements.json` và bảng trong `docs/design/energy-ring.md`. Đáy dòng đầu thẻ khuyến nghị: 556 (402×874) và 553 (430×932) ở hôm nay; ca xấu nhất đã đo là 612 và 585; thanh đáy từ 775 và 833.

## Lưu ý

- Quy tắc 3 của `score-bands.md` dành đỏ, vàng, xanh cho Hồi phục; vòng Năng lượng mượn `recovery-good` (Dồi dào, Ổn), `recovery-fair` (Đang cạn), `recovery-low` (Cần nghỉ) vì không thêm token. Cần chủ dự án xác nhận hoặc cấp token riêng.
- `docs/design/today-screen.md` (mục 1, 2.2, 4.1, 7), `score-states.md` (mục `size`, `order`), `motion.md` và `app-frame.md` còn nhắc "ba vòng"; không nằm trong danh sách file được sửa nên chưa cập nhật.
- Ngày đã qua hiện "Cuối ngày" từ lần đồng bộ cuối; nếu lần đó xảy ra trước hết ngày thì số chưa phải mức thật lúc đóng ngày (11/12 đồng bộ cuối lúc 16:19).
- `pnpm lint` có một cảnh báo có sẵn ở `apps/web/src/components/garmin/garmin-key-form.tsx` (không phải file của việc này).
