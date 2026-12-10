# Báo cáo luồng `ds-calibration` (#56)

Nhánh `feat/e3-ds-calibration`, cắt từ `feat/e3-core-scores` tại `4eeb872`. Ngày 10/12/2026.

## Kết quả

| Giao | Tệp |
|---|---|
| Tài liệu thiết kế | [`docs/design/score-states.md`](../../../docs/design/score-states.md) |
| Kiểu trạng thái, lời hiển thị, lời đọc, ánh xạ từ API | `apps/web/src/components/score/score-state.ts` |
| Vòng điểm SVG | `apps/web/src/components/score/score-ring.tsx` |
| Ô chỉ số | `apps/web/src/components/score/metric-tile.tsx` |
| Chip hiệu chỉnh dùng chung | `apps/web/src/components/score/calibration-notes.tsx` |
| Test case `it.todo` (ca thường, biên, lỗi, trợ năng) | `score-state.test.ts`, `score-ring.test.ts`, `metric-tile.test.ts`, `app/thu-diem/page.test.ts` |
| Trang thử | `apps/web/src/app/thu-diem/page.tsx` (`/thu-diem`) |
| Chỗ cho mục "Dải điểm" | `apps/web/src/app/thu-diem/bands-section.tsx` (component rỗng `BandsSection`) |
| Kịch bản manual test | [`manual-tests/56-calibration-states.md`](../manual-tests/56-calibration-states.md), `MT-56-01` … `MT-56-12` |
| Cặp tương phản mới | `docs/design/contrast-check.mjs`, `docs/design/contrast-report.md` |

AC "có biến thể cho vòng điểm và ô chỉ số": mỗi trạng thái (đang học, tạm tính, độ tin cậy thấp với ba
lý do, tạm tính kèm độ tin cậy thấp, chưa có điểm) có mẫu vòng lg, vòng md trong hàng ba vòng và ô chỉ
số trên `/thu-diem`. "Độ tin cậy thấp" chỉ hiện khi có ít nhất một lý do, và luôn có dòng lý do.

## Quyết định thiết kế

| Quyết định | Lý do |
|---|---|
| `ScoreState` = `learning` / `provisional` / `full`, độ tin cậy thấp là `lowConfidence: LowConfidenceReason[]` đi cùng `provisional` hoặc `full` | Fixture `scoreDayLowConfidenceFixture` có cả tạm tính và độ tin cậy thấp trên cùng một điểm; khớp `confidence` + `flags` của hợp đồng |
| `scoreStateFromDetail(detail, calibration)`: `learning` chỉ khi `value = null` và `stage = "learning"` | Trong giai đoạn học, Giấc ngủ và Strain vẫn có điểm (fixture); điểm null ngoài giai đoạn học hiện `—`, không giả "Đang học" |
| Tạm tính và độ tin cậy thấp giữ màu dải, trạng thái nằm ở chip có biểu tượng | Cấm làm nhạt bằng độ đục; màu không là tín hiệu duy nhất |
| Cung "đang học" màu `text-subtle` trên `ring-track` (4,93:1), thêm cặp vào `allowedPairs()` | Không dùng xanh/vàng/đỏ khi chưa có điểm; nét đạt 3:1 |
| Chip tự dựng (`CalibrationNotes`) và nhãn mức hồi phục tự dựng thay cho `Badge`/`RecoveryBadge` trong vòng | `Badge` có `whitespace-nowrap` + `truncate`: cột vòng md chỉ ~115px nên "Cần nghỉ ngơi", "Độ tin cậy thấp" sẽ bị cắt; chip tự dựng xuống dòng |
| Vòng là `role="img"` với `aria-label` đủ câu từ `describeScore()` | Một điểm dừng cho trình đọc màn hình, không đọc rời số và biểu tượng |
| Số giữa vòng không đếm lên | `motion.md` để việc đếm số cho luồng FE; bản dựng máy chủ hiện ngay số cuối |
| Ô chỉ số khi đang học ẩn dòng "so với nền" và hiện thanh tiến độ | Chưa có nền thì so sánh không có nghĩa |

## Kiểm tra

- `pnpm install`, rồi `pnpm build && pnpm lint && pnpm typecheck && pnpm test` ở gốc worktree: cả bốn thoát
  0. `apps/web`: 99 tệp test, 1.757 `todo`. Lint còn một cảnh báo có sẵn từ trước ở
  `components/garmin/garmin-key-form.tsx:114`, không thuộc luồng này.
- `node docs/design/contrast-check.mjs`: mọi cặp ĐẠT, cặp mới `text-subtle` trên `ring-track` 4,93:1.
- Tự kiểm bằng Playwright (Chromium 1255, `next start -p 4731`), ở 402×874 và 430×932, tỉ lệ 2, có và
  không giảm chuyển động. Kết quả đo ở [`ds-calibration/tu-kiem-do.json`](./ds-calibration/tu-kiem-do.json),
  ảnh toàn trang [`tu-kiem-402x874.png`](./ds-calibration/tu-kiem-402x874.png),
  [`tu-kiem-430x932.png`](./ds-calibration/tu-kiem-430x932.png):
  - `scrollWidth = clientWidth` (402, 430), không phần tử nào tràn phải; một `h1`; Console không lỗi.
  - Không vùng chạm nào dưới 44×44.
  - 15 vòng đều có `aria-label` tiếng Việt đúng câu (ví dụ "Hồi phục 31%, cần nghỉ ngơi. Độ tin cậy
    thấp: thiếu HRV đêm qua."). Lần đầu thấy "thiếu hrv" vì viết thường cả câu; đã sửa chỉ viết thường
    chữ đầu và thêm `it.todo` cho ca này.
  - `animationName` là `ring-fill` khi bình thường, `none` khi `reducedMotion: "reduce"`.
  - "13/14" ở vòng lg ban đầu chạm nét (`text-metric` 36px); đổi sang `text-title-1` 28px cho trạng thái
    đang học.
- Đã dừng máy chủ web cổng 4731 do luồng khởi động; cổng trống khi kết thúc.

Evidence chính thức (`evidence/56/`) do luồng `qa-ui` chụp theo kịch bản; ảnh ở đây chỉ là tự kiểm.

## Phối hợp cho phiên điều phối

- **`bands-section.tsx`:** bản giữ chỗ trả `null`. Trang đã có liên kết mục lục "Dải điểm" tới
  `#dai-diem`; luồng `ds-score-bands` nên render `ShowcaseSection id="dai-diem" index="04"` (import từ
  `../thu-thanh-phan/specimen`). Khi gộp, lấy bản của luồng đó cho tệp này.
- **`contrast-check.mjs` / `contrast-report.md`:** luồng này thêm một dòng cặp sau vòng lặp nét vòng điểm và
  sinh lại báo cáo. Nếu `ds-score-bands` cũng sửa, gộp hai bộ dòng rồi chạy lại
  `node docs/design/contrast-check.mjs --write`.
- **`score-ring.tsx` dùng `getRecoveryLevel` của `@/components/ui/badge`** cho màu cung và nhãn mức Hồi
  phục. Khi `score-bands.ts` (`scoreBand`) gộp, nên chuyển vòng sang hàm đó để Giấc ngủ có nhãn dải và
  màu theo một nguồn; luồng này không sửa `score-bands.ts`.
- **Chưa sửa** `docs/design-guidelines.md` (bảng nguồn ở đầu tệp và mục 4.11 "vòng điểm, ô chỉ số chưa có")
  để tránh xung đột với luồng song song; phiên điều phối nên thêm dòng "Trạng thái điểm |
  `docs/design/score-states.md`, trang thử `/thu-diem`" khi gộp đợt 1. Checkbox của `ds-calibration` trong
  `phase-01-spec-design-profile.md` cũng để phiên điều phối đánh.

## Câu hỏi còn mở

- Đặc tả chưa nói điểm nào bị ảnh hưởng bởi `missing_hrv` khi vẫn tính được (Hồi phục bỏ thành phần HRV
  hay không tính). Trang thử giả định Hồi phục vẫn có điểm kèm "Độ tin cậy thấp: Thiếu HRV đêm qua"; nếu
  đặc tả chốt "không tính" thì vòng hiện `—` (đã có biến thể "Chưa có điểm"), không cần đổi thành phần.
