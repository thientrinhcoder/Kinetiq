# Màn tác động thói quen và thẻ tổng kết tuần trong Nhật ký, 15/12/2026

Nhánh `feat/e8-habit-web`. Code chỉ được commit cục bộ, chưa push. Phase:
[phase-08](../261215-1908-151-157-e8-recommendations-habit-impact/phase-08-habit-impact-web.md). Trạng thái: xong.
Typecheck, test, lint và build của `@kinetiq/web` đều xanh.

## Route trên web

| Route | Nội dung |
|---|---|
| `/nhat-ky` | Thứ tự các khối: form, thẻ **Tổng kết tuần** (`#tong-ket-tuan`), dòng **Thói quen và sức khoẻ**, rồi lịch sử 14 ngày. |
| `/nhat-ky#tong-ket-tuan` | Mở thẳng tới thẻ tổng kết tuần. |
| `/nhat-ky/thoi-quen` | Màn **Thói quen và sức khoẻ**. Có `‹ Nhật ký` và đúng một `h1`. Thanh đáy vẫn sáng mục Nhật ký. |

Thiết kế dùng `/nhat-ky/thoi-quen`, phase file ghi `tac-dong`. Tôi theo đường dẫn của thiết kế.

API được gọi:
- `GET /api/me/journal/habit-impacts`;
- `GET /api/me/weekly-summaries?limit=4`;
- `GET /api/me/journal/items`, chỉ gọi khi không có mục nào được xét, để phân biệt hai trường hợp "chưa ghi" và "mọi mục
  đều riêng tư".

Cả hai route kết quả luôn đọc API thật, ở mọi chế độ nguồn dữ liệu, vì không có bản mẫu. Ở chế độ `mock` mà API không chạy,
thẻ hiện lỗi kèm nút `Thử lại`.

## Tệp

- `apps/web/src/lib/api/journal-insights.ts` (tệp mới): có `habitImpacts()` và `weeklySummaries(limit)`. Schema lấy từ
  `@kinetiq/contracts`. Tôi không sửa `endpoints.ts` hay `index.ts`, nên tránh xung đột với luồng song song.
- `apps/web/src/components/journal/`:
  - `habit-impact-logic.ts`, `habit-impact-row.tsx`, `habit-impact-list.tsx`, `habit-impact-entry.tsx`;
  - `weekly-summary-logic.ts`, `weekly-summary-card.tsx`;
  - các tệp test đi kèm.
- `apps/web/src/app/nhat-ky/thoi-quen/page.tsx` (tệp mới).
- `apps/web/src/app/nhat-ky/journal-page-panel.tsx`: thêm thẻ tổng kết tuần và dòng lối vào. Danh sách tác động được đọc lại
  sau mỗi lần lưu ngày.

## Cách QA mở màn

1. Tạo DB thử như mục bên dưới, hoặc dùng lại `kinetiq_e8_habitweb` vì DB này vẫn còn.
2. Bật API ở cổng 5215, trỏ vào DB thử. Nạp env của repo, đổi `KINETIQ_DATABASE_URL` sang DB thử, đặt
   `KINETIQ_API_PORT=5215`, `KINETIQ_AUTH_URL=KINETIQ_WEB_ORIGIN=http://localhost:5315`, rồi chạy
   `pnpm --filter @kinetiq/api start`.
3. Bật web: trong `apps/web`, chạy
   `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://127.0.0.1:5215 pnpm exec next dev --port 5315`.
4. Đăng nhập admin bằng mật khẩu seed, rồi mở `http://localhost:5315/nhat-ky` và `/nhat-ky/thoi-quen`.

## Dữ liệu trên DB thử `kinetiq_e8_habitweb`

- **Tạo DB:**
  - `CREATE DATABASE … OWNER kinetiq_owner`, migrate 0000–0023 (24 bản), cấp quyền bằng `sql/grant-app-privileges.sql`.
  - Chép dữ liệu bằng `pg_dump --data-only --schema=public` từ `kinetiq`. DB `kinetiq` chỉ bị đọc.
- **Danh mục:** lần `GET /api/me/journal/items` đầu tiên tự tạo danh mục mặc định với `created_at` là hôm nay. Theo luật
  §10.7, nhóm Không chỉ tính ngày từ ngày tạo mục, nên tôi lùi `journal_items.created_at` của admin về 01/09/2026, **chỉ
  trên DB thử**. Nếu không lùi thì nhóm Không luôn bằng 0.
- **Nhật ký thử:** ghi qua `PUT /api/me/journal/days/:date` cho 20 ngày từ 25/11 tới 14/12/2026, ngày nào cũng ở trạng thái
  `filled`:
  - **Giãn cơ** (7 ngày): 25/11, 28/11, 01/12, 04/12, 07/12, 10/12, 13/12. Ngày được chọn theo nhịp cố định 3 ngày một
    lần, không xem trước số đo.
  - **Cà phê** (3 ngày, 1 tách): 27/11, 04/12, 11/12.
  - 10 ngày còn lại được ghi mà không tích mục nào.
- **Kết quả thật của API:**
  - Giãn cơ hiện `Có 7 lần · Không 13 lần` ở trạng thái `unclear`, nên màn hiện "Chưa thấy liên quan rõ".
  - Cà phê hiện `Có 3 lần · Không 17 lần` ở trạng thái `insufficient`: `3/5 lần`, thanh tiến độ
    `aria-valuenow=3` với nhãn "Cà phê: 3 trên 5 lần có".
  - Không có thói quen nào ở trạng thái `clear`. Ca này có test hiển thị riêng (`habit-impact-row.test.tsx`, dựng theo
    schema).
- **Tổng kết tuần:** chạy `weekly:run` cho hai tuần, 2026-12-07 và 2026-11-30.
  - Thẻ hiện tuần 07/12–13/12/2026: Hồi phục 68% (cao hơn 11, tuần trước 57%), Giấc ngủ 81 điểm (bằng tuần trước), HRV
    55 ms, Strain 51,8, 206/300 phút, nhật ký 7/7.
  - Bấm `‹` sang tuần 30/11–06/12, có cảnh báo `Lưu ý: Nhiều chỉ số cùng lệch nền · 06/12`.

## Tự kiểm bằng Playwright (`deviceScaleFactor: 1`)

Tôi chạy ở 402×874 và 430×932, mỗi cỡ có và không có `reducedMotion: reduce`:
- Cả `/nhat-ky` và `/nhat-ky/thoi-quen` đều có `scrollWidth === clientWidth`.
- Không có `a` hay `button` nào trong `main` nhỏ hơn 44×44.
- Mỗi màn có một `h1`.
- Chữ trên màn không chứa từ cấm.
- Vùng `aria-live` đọc `Tổng kết tuần 30/11–06/12/2026` khi đổi tuần.

Ảnh tự kiểm nằm ở scratchpad, không phải evidence. Ảnh evidence do QA chụp ở phase 9.

## Câu hỏi còn mở

- **Chưa có tuần nào:** `weekly-summary.md` mục 1 ghi là không hiện thẻ, còn phase 8 yêu cầu hiện
  "Tổng kết đầu tiên vào Chủ nhật 21:00". Tôi theo phase 8 và hiện một thẻ nhỏ có tiêu đề cùng câu đó.
  - Chữ "Chủ nhật" viết thường theo đúng tiêu chí, nhưng `design-guidelines.md` mục 8.1 viết "Chủ Nhật". Cần thiết kế chốt.
  - Giờ lấy từ `DEFAULT_WEEKLY_SUMMARY_TIME` (21:00), vì web chưa đọc `notification-prefs`. Schema của route đó vẫn nằm
    ở API.
- **Tên cảnh báo và câu thói quen trong thẻ:** cả hai theo tin Telegram của BE (ví dụ "HRV thấp hơn mức nền") để thẻ và tin
  khớp nhau. Mẫu thiết kế ghi "HRV thấp 3 ngày liền", tức vẫn là câu hỏi mở đã nêu ở báo cáo phase 6.
- **Dòng phụ dưới tiêu đề thẻ:** dòng `lưu Thứ Ba 20:11` hiện thật thứ và giờ lưu vì job được chạy tay. Lịch thật sẽ cho
  `lưu Chủ Nhật 21:00`.
