# Báo cáo fe-rings: bộ chọn ngày và ba vòng điểm

Nhánh `feat/e4-fe-rings`. Trạng thái: hoàn thành, còn việc cho điều phối (xem cuối).

## Đã làm

- `apps/web/src/app/page.tsx`: bố cục theo `today-screen.md` (bộ chọn ngày là `h1`, hàng đồng bộ `data-slot="sync"` giữ `TodaySync`, banner passkey, `score-row`, bốn vùng `recommendation`, `metrics`, `activities`, `journal` dạng `hidden` để `fe-cards` lấp). Đọc `?ngay=`; ngày tương lai, sai dạng, không có trên lịch hoặc lặp tham số thì `redirect` về `/` trước khi gọi dữ liệu, giữ `kich-ban`. Nhánh lỗi vẫn có bộ chọn ngày và nút đồng bộ.
- `components/today/date-stepper.tsx`: `‹` là `Link` tô như `IconButton` (44×44); `›` là `IconButton disabled` ở hôm nay, liên kết ở ngày cũ; nhãn đọc `Xem ngày trước, Thứ Năm 10/12`.
- `components/today/score-row.tsx`: ba `ScoreRing size="md"` đặt thẳng trên nền, mỗi cột là `Link` tới `scoreExplainHref(date, kind)` kèm `Xem giải thích.`.
- `lib/today/today-date.ts` (ngày hôm nay giờ Việt Nam, `shiftDate`, `parseViewedDate`, `dateLabel`, `dateHref`), `lib/today/today-score-states.ts` (`ringLabel` dùng `scoreBand`, không chép ngưỡng; `todayScoreStates`).
- Test case `it.todo` tiếng Việt (biên Hồi phục 0/33/34/66/67/100, Giấc ngủ 69/70/84/85, Strain 5,9/6/9,9/10/13,9/14/17,9/18, null/learning/provisional, nhãn ngày, `?ngay=`, `›` tắt) trong `lib/today/*.test.ts`, `components/today/*.test.ts`, `app/page.test.ts`.
- Biểu tượng `ChevronLeft`, `ChevronRight` dùng được với `lucide-react` 1.83.0 (typecheck và dev chạy).

## Kiểm chứng

- `pnpm install`, `pnpm lint` (0 lỗi, 1 cảnh báo cũ ở `garmin-key-form.tsx`), `pnpm typecheck`, `pnpm test` (38 pass, nhiều todo) đều xanh. `pnpm build` chưa chạy (lệnh bị chặn trong subagent).
- Chạy `next dev` cổng 4832 chế độ mock (đã dừng). Ảnh dev 402×874 và 430×932 cho `ready`, `learning`, `provisional`, `alert`, `?ngay=` hôm qua và 09/12, `/thu-diem`: `evidence/77/dev-*.png`, số đo `evidence/77/dev-measurements.json`. Chụp bằng Chrome headless shell của Playwright qua CDP (không có module Playwright).
- Số đo: không cuộn ngang (402/402, 430/430); cột vòng cao 154 (Đủ), 182 (Tạm tính), 190 (Đang học), khớp đặc tả; đỉnh vòng ở y = 234 (402) / 231 (430); `‹ ›` 44×44; liên kết vòng 115×154 (402), 125×154 (430); URL không hợp lệ đều chuyển về `/` (kiểm trong trình duyệt).
- Manual test: `manual-tests/77-date-and-rings.md` (MT-77-01..15).

## Quyết định và lưu ý

- Hợp đồng `TodayResponse` không có `confidence` hay cờ lý do theo từng điểm. Suy ra: nền học thì Hồi phục `learning`; nền 7–13 ngày thì chỉ Hồi phục `provisional` (khớp `recovery.ts`, cờ `provisional` chỉ ở Hồi phục); điểm `null` ngoài giai đoạn học là `unscored` không có lý do, nên chưa hiện chip `Thiếu HRV đêm qua` như `today-screen.md` §4. Cần thêm cờ vào hợp đồng nếu muốn chip này.
- Giá trị biên không lái được trên trang chủ qua mock (chỉ bốn fixture); manual test dùng `/thu-diem-dai` cùng `scoreBand`.
- Tài khoản Admin mock có thể thêm banner passkey; ảnh dev chụp ở trạng thái đó nếu banner hiện (không thấy trong ảnh `provisional`).
- Fixture mock bỏ qua `date`, nên mọi ngày hiện cùng điểm; `fe-wire` nối API thật theo `date`.

## Việc còn lại cho điều phối

- `pnpm build` (bị chặn trong subagent).
- Commit đã tạo cục bộ, không push.
