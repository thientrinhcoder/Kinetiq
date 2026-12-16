# Frontend: mục tiêu vùng tim và hướng dẫn tập theo vùng

Ngày 16/12/2026 · Nhánh `claude/brave-hamilton-5e1677` · Trạng thái: xong, chưa push.

## Commit

| Commit | Nội dung |
|---|---|
| `ba6ba58` | feat(web): hồ sơ có ba trường mới (form `/toi/ho-so`, thẻ `/toi`) |
| `c4cd563` | feat(web): thẻ tối có vùng tim của ngày và phút vùng 2+ từng buổi; bản sáng có dòng vì sao chọn vùng |
| `615162c` | feat(web): tổng kết tuần có phút Z1–Z5 và khối `Tuần sau nên tập` |

## Tệp đã đổi (chỉ `apps/web`)

- Hồ sơ: `app/toi/health-profile-copy.ts`, `health-profile-form.ts`, `health-profile-card.tsx`, `ho-so/health-profile-form.tsx` và hai test.
- Mới: `lib/metrics/hr-zone-minutes.ts` (+test). Hàm `hrZoneTimes` đổi z1–z5 thành `ZoneTime[]`, trả `null` khi không có số vùng. Hàm `zone2PlusMinutes` tính phút vùng 2+.
- Hôm nay: `components/today/advice-logic.ts` (`INTENSITY_WEEK_LABEL`, `activityZoneCaption`, `morningZoneLine`), `evening-summary.tsx`, `advice-card.tsx` (prop `data` thêm `recommendation`) và các test.
- Biểu đồ: `charts/hr-zone-bars.tsx` thêm prop `embedded` (bỏ nền và lề thẻ, tiêu đề theo kiểu tiêu đề mục), `charts/chart-frame.tsx` (`ChartTitle` nhận `className`).
- Tuần: `components/journal/weekly-summary-logic.ts` (`weeklyZoneTimes`, `nextWeekGuidance`), `weekly-summary-card.tsx` và các test.

## Kiểm thử

- `pnpm --filter ./apps/web typecheck` sạch. Lint: 0 lỗi, còn 1 cảnh báo có sẵn ở `garmin-key-form.tsx`. Test: 639 qua (trước đó 611), không test nào bị nới.
- `pnpm -r typecheck` sạch.
- Chạy với dữ liệu thật: API cổng 4111 dựng từ worktree, web cổng 4211 với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`. Đăng nhập bằng tài khoản seed admin local trong `apps/api/.env`. Đã dừng cả hai server sau khi chụp.

## Ảnh (`plans/261216-1942-hr-zone-goals-and-guidance/evidence/`, 402×874 @2x)

- `toi-health-profile-card.png`: ba dòng mới. Hiện `150 phút` (mặc định WHO), `Duy trì`, `06:25`.
- `toi-ho-so-form.png`: ô phút, ba lựa chọn mục tiêu kèm giải thích, ô giờ 06:25.
- `toi-ho-so-validation-error.png`: gõ 20 phút thì báo lỗi tiếng Việt ở client, không gửi PUT nào.
- `today-evening-2026-12-07.png`: Boxing `59p vùng 2+`, thanh vùng `8/21/17/14/7`, khớp số backend.
- `today-evening-2026-12-12.png`: hai buổi tập, buổi đi bộ `0p vùng 2+`.
- `today-evening-2026-12-14.png`: chạy bộ `15p vùng 2+`.
- `today-evening-2026-12-15-no-workout.png`: ngày không tập nên không có thanh vùng.
- `today-morning-2026-12-16-fallback.png`: bản sáng hôm nay.
- `weekly-summary-top.png`, `weekly-summary-zones.png`: tuần 07–13/12 hiện Z1 1g20p, Z2 54p, Z3 36p, Z4 25p, Z5 7p. Khối `Tuần sau nên tập` dùng đúng câu của tin Telegram, kèm bảng: Z1–Z2 66%/75% (nên bù), Z3 18%/20%, Z4–Z5 16%/5%.

## Lệch so với plan

- Dòng vùng tim của bản sáng chưa chụp được trên dữ liệu thật. Sáng 16/12 không có giấc ngủ đêm qua, nên thẻ dùng bản lùi và `zoneGuidance` là `null`. Màn Hôm nay chỉ cho xem khung sáng của hôm nay, ngày cũ chỉ còn tổng kết tối. Dòng này được kiểm bằng test render (`advice-card.test.tsx`) và test logic.
- Bản sáng dựng mới đã có dòng này trong phần Hoạt động (do `@kinetiq/scoring` đưa vào), nên web chỉ thêm khi chưa có. Trường hợp chưa có: bản lưu dựng trước khi có trường mới, hoặc `fitLines` cắt mất dòng. Web không hiện dòng ở bản lùi, khi lý do là an toàn, và ở khung khác sáng.
- Nhãn `Phút cường độ` của tổng kết tuần giữ nguyên để khớp tin Telegram. Chỉ ô của thẻ tối đổi thành `Phút vùng tim 2+ tuần này`.
- Không đổi `lib/data-source/mock*`: mock không phục vụ advice hay tổng kết tuần, còn hồ sơ dùng `profileFixture` đã có ba trường.
- Playwright không có trong repo. Đã cài tạm vào scratchpad và dùng chromium có sẵn trong cache, repo không đổi.

## Câu hỏi còn mở

- Không có.
