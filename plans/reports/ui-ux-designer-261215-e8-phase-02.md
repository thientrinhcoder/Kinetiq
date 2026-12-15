# Báo cáo Phase 2 E8: thiết kế thẻ khuyến nghị theo khung giờ, hồ sơ an toàn, tác động thói quen, tổng kết tuần

Ngày 15/12/2026 · nhánh `feat/e8-design` · phase [`phase-02-design.md`](../261215-1908-151-157-e8-recommendations-habit-impact/phase-02-design.md) (đã đổi `status: completed`).

## Kết quả

FE dựng được thẻ khuyến nghị ba khung, hồ sơ an toàn, màn tác động thói quen và thẻ tổng kết tuần mà không cần hỏi lại.
Đặc tả dùng token đang có; **không có token mới, không có cặp màu mới** (`node docs/design/contrast-check.mjs`: 143/143
cặp đạt, mọi cặp các màn mới dùng đều nằm trong danh sách đã đo). Mười một mockup HTML tĩnh đều được chụp ở 402×874 và
430×932 `@2x`, kèm ảnh cả trang ở 402. Số đo Playwright cho thấy không có trang nào cuộn ngang, không phần tử bấm được
nào dưới 44×44, và bản `prefers-reduced-motion` cho cùng số đo.

| Tệp | Nội dung |
|---|---|
| `docs/design/advice-card.md` (mới) | Chọn thẻ theo `advice`, bộ chọn `Sáng · Chiều · Tối` (khoá khung chưa tới), sáu phần, khối "Vì sao" kèm chip số, kê bài HR và RPE, Strain đã đạt, dải an toàn, cảnh báo khuyên đi khám, bản lùi "Chưa có dữ liệu đêm qua", nhãn nguồn, trạng thái, lời đọc, mẫu Telegram, checklist |
| `docs/design/evening-summary.md` (mới) | Tổng kết ngày: ô số, hoạt động, giờ ngủ, nhật ký, mọi trường `null`, mẫu Telegram |
| `docs/design/safety-profile.md` (mới) | Mục "Giới hạn khi tập" trong thẻ `/toi` và trang `/toi/gioi-han-khi-tap`, lỗi kiểm tra, lời đọc |
| `docs/design/habit-impact.md` (mới) | `/nhat-ky/thoi-quen`: thứ tự, ba trạng thái (`3/5 lần`, `Chưa thấy liên quan rõ`, rõ kèm Δ), câu "liên quan tới", trạng thái trống |
| `docs/design/weekly-summary.md` (mới) | Thẻ tổng kết tuần trong `/nhat-ky` và chữ tin Telegram cùng số |
| `docs/design/today-screen.md` | Khối 4 dẫn tới thẻ mới; mục 11 về phép tính màn đầu và khác biệt so với thẻ cũ |
| `docs/design/journal-screen.md` | Ba lối vào mới; mục 12 về thứ tự khối `/nhat-ky` |
| `plans/261215-1908-151-157-e8-recommendations-habit-impact/design/` | 11 mockup HTML, `kit.css` (token thật), `kit.js`, 35 ảnh PNG, `render-screenshots.cjs`, `measurements.json` |

## Dữ liệu ví dụ

- Số thật của admin, chỉ đọc từ `kinetiq-postgres`. **Ngày 14/12/2026 không có dữ liệu**: lần đồng bộ cuối là 13/12 lúc
  19:34, `scores` của 13/12 và 14/12 có cờ `missing_hrv` và `no_main_sleep`, không có `daily_metrics` từ 13/12. Vì vậy:
  - khung sáng, chiều, tối dùng ngày đủ dữ liệu gần nhất là **Thứ Bảy 12/12/2026**: Hồi phục 93, HRV 64 ms (nền 54),
    nhịp nghỉ 46 bpm (nền 52), ngủ 9g05p, Garmin 90, Strain 11,2 với mục tiêu 13,7–16,7, 6.442 bước, vùng 2 119–137 và
    vùng 4 151–168 nhịp/phút;
  - bản lùi "Chưa có dữ liệu đêm qua" chính là trạng thái thật sáng 15/12;
  - tổng kết tuần dùng tuần thật 07/12–13/12: 69% so với 57%, 84 so với 87, 55 ms so với 53 ms, Strain 44,1, phút cường độ
    `null`.
- **Ca dựng** (ghi rõ trong tệp và tài liệu): ảnh danh sách tác động thói quen (admin chưa có mục nhật ký nào), hồ sơ an
  toàn đã khai, cảnh báo `spo2_low` 89% → 88%.
- Vòng điểm ở đầu các mockup khung sáng, chiều dùng số cuối ngày đã lưu (Strain 11,2 lúc 08:40). Vòng chỉ là bối cảnh; thẻ
  mới là phần được thiết kế.

## Quyết định thiết kế cần luồng khác biết

1. Khối "Vì sao" luôn mở. `reason.text` nên nói xu hướng và **không lặp số**, vì số đã nằm ở chip `figures`.
2. `prescription.label` chỉ là tên môn hay tên bài (`Boxing`, `Đạp xe`); thời lượng và cường độ do FE ghép.
3. Bản lùi lấy số ngày gần nhất và **ghi ngày vào nhãn chip** (`HRV gần nhất 12/12`), để vẫn đủ sáu phần với
   `figures` ≥ 1 như hợp đồng bắt buộc. FE nhận bản lùi qua `scores.recovery.flags`, không cần trường mới.
4. Tiêu đề dải an toàn dùng nhãn theo mã (`đầu gối`, `thuốc ảnh hưởng nhịp tim`). Chi tiết `đầu gối phải` nằm trong
   `safety[].note` do BE dựng.
5. Cảnh báo chủ động không có thành phần riêng trên màn. Nó là khối cảnh báo §9 đã chuyển lên đầu thẻ, có thêm mức
   "Nên kiểm tra với bác sĩ".
6. URL `?khung=sang|chieu|toi` ánh xạ sang `window`. Ngày đã qua và khoảng 00:00–06:59 không có bộ chọn.
7. Ô Năng lượng trong tổng kết ngày ghi `(Kinetiq)` vì vòng trên đầu màn là Body Battery của Garmin (cùng lúc 21:30 là
   34 so với 20).
8. Tác động thói quen không tô xanh hay đỏ: chiều tăng giảm thể hiện bằng mũi tên và chữ.

## Kiểm chứng

| Mã | Kết quả |
|---|---|
| MT-E8-DS-01 | `advice-morning` 402×874: `scrollWidth = clientWidth`. Đáy dòng đầu phần Hoạt động ở 617, thanh đáy ở 776 (430×932: 614 / 834) |
| MT-E8-DS-02 | `habit-impact-insufficient-402.png`: Kẽm `3/5 lần` kèm thanh, Nước `0/5 lần`, không có Δ |
| MT-E8-DS-03 | contrast-check 143/143 đạt; không có cặp mới. Liệt kê cặp đã dùng ở từng tài liệu |

Chạy lại ảnh và số đo: `CHROME_BIN=<chrome-headless-shell> node design/render-screenshots.cjs <đường dẫn module playwright>`.
Gói `playwright` không có trong dependency của repo và cũng không có sẵn khi `require('playwright')`. Tôi đã cài tạm
`playwright` 1.66.0 vào scratchpad của phiên và dùng Chromium headless shell 1255 có sẵn trong cache máy. Repo không đổi.

## Câu hỏi còn mở

1. `WeeklySummary.averages.sleep` lấy điểm Giấc ngủ Kinetiq (84), trong khi vòng Giấc ngủ trên màn Hôm nay là điểm của
   Garmin (tuần này trung bình khoảng 80). Tổng kết tuần nên theo điểm nào? Đặc tả hiện ghi `84 điểm`, kèm chữ "điểm" để
   phân biệt với vòng.
2. `EveningSummary.activities` không có giờ bắt đầu hay loại môn. Có thêm `startAt` và `type` vào hợp đồng không, hay FE
   ghép từ `TodayResponse.activities`?
3. Khoảng 13/12–15/12 admin chưa đồng bộ được dữ liệu Garmin. Nếu cần ảnh của đúng ngày 14/12 thì phải đồng bộ lại trước.
