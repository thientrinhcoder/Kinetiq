# QA UI E8: thẻ khuyến nghị theo khung giờ, hồ sơ an toàn, tác động thói quen, tổng kết tuần (15/12/2026)

Code ở worktree `.worktrees/qa-ui`, detached ở `4138df3` (nhánh tích hợp `feat/e8-recommendations`). Chạy từ 21:03 đến
21:25 giờ Asia/Saigon trên DB thật `kinetiq`, tài khoản admin. Ảnh evidence ở
`plans/261215-1908-151-157-e8-recommendations-habit-impact/evidence/ui/`.

## Kết quả

Đạt 10 ca, hoãn 2 ca, không ca nào hỏng. Có thêm 2 ca an toàn ngoài danh sách (S1, S2), cả hai đều đạt.

- UI-10 và UI-11 bị hoãn vì DB thật chưa có mục nhật ký nào. Tôi chụp trạng thái rỗng thay cho hai ca này.
- Không có lỗi chặn. Có 4 điểm lệch mức Thấp, xem mục "Lỗi và điểm lệch".
- Ở cả 402×874 và 430×932, mọi màn đã thử đều không cuộn ngang. Không có phần tử bấm được nào dưới 44×44, và không có
  số calo nào trong thẻ khuyến nghị. Chữ của các phần mới đều đạt AA.

## Bảng ca

| Ca | Giờ giả | Kết quả | Điểm đã kiểm | Ảnh |
|---|---|---|---|---|
| UI-01 | 07:30 15/12 | Đạt | Tiêu đề `Khuyến nghị sáng nay`. Có sáu phần theo đúng thứ tự Hoạt động, Dinh dưỡng và nước, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen. Sáng là ô đang xem (`aria-current`). Chiều và Tối có khoá, `aria-disabled`, nhãn `Chiều, mở lúc 16:00`. Bấm ô khoá thì không chuyển trang. Sáu nút "Vì sao" đóng sẵn. Enter mở lý do, Esc đóng và tiêu điểm vẫn ở nút, bấm thì mở cả sáu. Mở `/?khung=toi` thì trang về `/` ở khung sáng. | `MT-E8-UI-01-*` |
| UI-02 | 16:30 | Đạt | Tiêu đề `Khuyến nghị chiều nay`, chỉ có phần `Tập luyện`. Headline `Còn 9,8 Strain nữa là tới mục tiêu`. Thanh Strain đọc `Strain đã đạt 2,9 trên thang 21, mục tiêu từ 12,7 đến 15,7, chưa đạt`. Nhãn là `Strain mục tiêu cả ngày`. `?khung=sang` mở lại được khung sáng. `?khung=toi` về `/`. | `MT-E8-UI-02-*` |
| UI-03 | 21:30 | Đạt | Tiêu đề `Tổng kết hôm nay`, cả ba khung đều là liên kết. Có Strain 2,9 / 12,7–15,7 `chưa đạt`, Bước 3.533, `16/300 · còn 284 phút`, Căng thẳng 43, Năng lượng (Kinetiq) 62. Có dòng `Nên đi ngủ lúc 22:18 để đủ 7g39p`, câu `Chưa ghi nhật ký hôm nay` và nút `Ghi ngay`. Mở `/?ngay=2026-12-11` thì tiêu đề là `Tổng kết ngày 11/12/2026` và không có bộ chọn khung. | `MT-E8-UI-03-*` |
| UI-04 | 06:00 16/12 | Đạt | Tiêu đề `Tổng kết ngày 15/12/2026`, có dòng `Khuyến nghị sáng nay mở lúc 07:00`, không có bộ chọn khung. Mở `?khung=sang` thì trang về `/`. Ca này phải giả cả giờ của máy chủ Next (xem điểm lệch 1). | `MT-E8-UI-04-*` |
| UI-05 | 07:30 | Đạt | Ở `/toi`, chọn `Nhóm chẹn beta` rồi Lưu. Mục hiện `Đã lưu giới hạn khi tập…` và tiêu điểm về nút `Sửa giới hạn khi tập`. Thẻ Hôm nay hiện `Chạy bộ 45–60 phút · Gắng sức 7–8/10 · Strain mục tiêu 12,7–15,7`. Kê bài không có chữ "nhịp". Dải an toàn là `Đã điều chỉnh theo hồ sơ: thuốc ảnh hưởng nhịp tim`, liên kết `/toi#gioi-han` có kích thước 168×44. | `MT-E8-UI-05-*`, `-toi-form`, `-toi` |
| UI-06 | 07:30 | Đạt | Chấn thương Đầu gối, ghi chú `đầu gối phải`. Môn đổi từ Chạy bộ sang `Đạp xe 45–60 phút`. Dải an toàn là `Đã điều chỉnh theo hồ sơ: đầu gối` với ghi chú `Đầu gối: tránh chạy, nhảy, chơi bóng; dừng nếu đau tăng` (xem điểm lệch 3). | `MT-E8-UI-06-*` |
| S1 (thêm) | 07:30 | Đạt | Mang thai: `Vùng 3 · 138–151 nhịp/phút`, `Strain tối đa 10,0`, dải `thai kỳ`. Không có `10–10`. | `MT-E8-UI-S1-*` |
| S2 (thêm) | 07:30 | Đạt | Bệnh tim mạch và Tăng huyết áp: Vùng 3, `Strain tối đa 12,0`, dải `tim mạch, huyết áp`, chip `Strain mục tiêu ≤ 12,0`. Không có `12,0–12,0` hay `12–12`. Mọi số trong tin dựng từ `advice` của API đều có trên thẻ, và tin viết `Strain tối đa 12,0`. | `MT-E8-UI-S2-*` |
| UI-07 | 07:30 | Đạt | 430×932: `scrollWidth = clientWidth = 430`. 402: bằng 402. Hai cỡ cũng không cuộn ngang ở 16:30, 21:30, 06:00, ở `/toi` và trong `/nhat-ky`. | `MT-E8-UI-07-*` |
| UI-08 | 07:30 | Đạt | Tin sáng lấy từ dòng `recommendations` 15/12 đã lưu. Mọi số trong tin đều có trên thẻ, không thiếu số nào: `85% · 45–60 · 4 · 151–169 · 12,7–15,7 · 284 · 300 · 5 · 2 · 60 · 2.025 · 1–2 · 1 · 22:18 · 7g39p`. | (số liệu trong bảng này) |
| UI-10 | 21:30 | Hoãn | DB thật có 0 dòng `journal_days`, nên màn `/nhat-ky/thoi-quen` hiện trạng thái rỗng `Chưa có nhật ký để so sánh`, có đúng một `h1`. Không có dòng nào để đếm số lần có/không. Các dòng thói quen đã được phase 8 kiểm trên DB thử. | `MT-E8-UI-10-*` (trạng thái rỗng) |
| UI-11 | 21:30 | Hoãn | Không có mục ở trạng thái `insufficient` để hiện `3/5 lần`, cùng lý do với UI-10. | `MT-E8-UI-11-*` (trạng thái rỗng) |
| UI-12 | 21:30 | Đạt | Thẻ tuần `07/12–13/12/2026 · lưu Thứ Ba 20:38` hiện Hồi phục 68% (cao hơn 11, tuần trước 57%), Giấc ngủ 81 điểm, HRV 55 ms, Strain 51,8, `206/300 phút · còn 94 phút` và nhật ký `0/7`. Hai nút `‹ ›` bị tắt vì chỉ có một tuần. Số khớp báo cáo QA API. | `MT-E8-UI-12-*` |
| UI-13 | 21:30 | Đạt | `/nhat-ky` không cuộn ngang ở cả hai cỡ. Lối vào `Thói quen và sức khoẻ` có kích thước 370×62 (402) và 398×62 (430). Các ô tích 24×24 thuộc form nhật ký E6 và nằm trong `label` cao 48 nên vẫn đạt. | `MT-E8-UI-13-*` |

Không ca nào ở đây cần chạy Claude thật. Các trạng thái cảnh báo khuyên đi khám và bản lùi `Chưa có dữ liệu đêm qua`
không xuất hiện được trên dữ liệu thật, và nhiệm vụ này không cho ghi `proactive_alerts` giả. Hai trạng thái đó không
có trong danh sách UI-01..13.

## Kiểm thêm

- **Tương phản (AA, nền tối):** tôi đo màu chữ của từng nút văn bản so với nền thật phía sau (tính cả lớp chồng). Không
  có chữ nào dưới ngưỡng trong thẻ khuyến nghị ở cả 4 khung, dải an toàn, mục và form `Giới hạn khi tập`, thẻ tổng kết
  tuần và màn thói quen. Các tỉ lệ thấp nhất:
  - chân thẻ `Viết theo luật` 6,29:1;
  - số Strain trên `surface-raised` 6,59:1;
  - Strain tuần 7,23:1.
- **Calo:** không có trong thẻ khuyến nghị, mục an toàn hay các màn nhật ký. Lưới chỉ số E1 trên Hôm nay có ô
  `Calo 1.304 kcal · Vận động 132 kcal`, nằm ngoài thẻ E8.
- **Ghi DB của giao diện:** lần ghi duy nhất là `PUT /api/me/agent-profile` từ form. Các màn nhật ký và thói quen không
  gửi yêu cầu nào khác GET.

## Lỗi và điểm lệch

1. **Môi trường thử, không phải lỗi sản phẩm:**
   - Next server tính "hôm nay" bằng đồng hồ của chính nó (`currentVnDate()` trong `app/(today)/page.tsx`), không theo
     `KINETIQ_NOW` của API.
   - Lần đầu chạy UI-04 khi chưa giả giờ của server, thẻ ghi `Tổng kết hôm nay` kèm bộ chọn khung và
     `Chưa ghi nhật ký hôm nay`, vì giờ thật lúc chạy là ngày 15/12.
   - Tôi chạy lại với một preload trong scratchpad để lệch đồng hồ Next server, và ca đạt. Code sản phẩm không bị sửa.
   - Ca 06:00 của phase 7 đạt được vì ngày giả và ngày thật lệch nhau đúng một ngày.
   - QA sau này cần giả cả giờ của Next server, nếu không ca qua ngày sẽ sai.
2. **Thấp, về chữ trong thẻ (S1, S2):**
   - Kê bài ghi `Strain tối đa 12,0`, nhưng chip "Vì sao" cùng thẻ ghi `Strain mục tiêu ≤ 12,0`. Như vậy một trần được
     viết theo hai cách.
   - Brief của QA mong `Strain mục tiêu ≤ 12`, nhưng API trả `targetStrain {min: null, max: 12}`, và FE hiện theo
     `advice-card.md` §6.1 (`min = null` → `Strain tối đa`). Thẻ và tin khớp nhau.
   - Cần chủ dự án chọn một cách viết. Nếu cần sửa thì tệp nghi ngờ là `apps/web/src/components/today/advice-logic.ts`
     (định dạng Strain) và chỗ BE dựng chip `Strain mục tiêu`.
3. **Thấp (UI-06), dải an toàn bỏ chi tiết vùng:**
   - Ghi chú `đầu gối phải` không có trong dải. Dải chỉ ghi `Đầu gối: tránh chạy…`, còn thiết kế §7 ví dụ
     `Đầu gối phải: không chạy, nhảy; dừng nếu đau tăng.`
   - Tái hiện: ở `/toi`, thêm chấn thương Đầu gối với ghi chú `đầu gối phải`, Lưu, rồi mở `/`.
   - Tệp nghi ngờ là phần dựng `safety[].note` trong `packages/scoring` (recommend/safety).
4. **Thấp (UI-04), chữ ở 06:00:**
   - Khối nhật ký ghi `Chưa ghi nhật ký hôm qua` rồi `Ghi trước khi ngủ để sáng mai có so sánh thói quen.` Lúc 06:00,
     câu thứ hai không còn hợp.
   - Huy hiệu đầu thẻ ghi `Đang học 14/14 ngày`, vì lúc này 16/12 chưa có điểm Hồi phục.
   - Tệp nghi ngờ: `apps/web/src/components/today/evening-summary.tsx` / `advice-logic.ts`.
5. **Thông tin:**
   - Dòng `recommendations` 15/12 có `data_status = insufficient_data` dù đủ số, nên API dựng lại khung sáng mỗi lần
     đọc. Lần này thẻ dựng lại và tin đọc từ dòng lưu vẫn khớp số.
   - Khi giả giờ 07:30, chip `Năng lượng 14:00 76` đọc số thật lấy sau 07:30. Đây là hệ quả của việc giả giờ.
   - Ảnh toàn trang UI-01 và UI-02 có thanh tab đáy nằm giữa trang, do cách chụp `fullPage`. Các ảnh sau đã sửa cách
     chụp. Ảnh thẻ của S1 và S2 bị đầu trang dính che dòng cuối, nhưng chữ đã được kiểm bằng `innerText`.

## Cách chạy

- Build `@kinetiq/api`, `@kinetiq/worker` và các gói phụ thuộc, rồi build web với
  `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://127.0.0.1:5212`.
  - API chạy ở cổng 5212 với `KINETIQ_NOW` theo từng mốc.
  - Web chạy ở cổng 5312 bằng `next start`. Từ UI-04 trở đi có preload lệch đồng hồ server.
  - Env đặt riêng ở `scratchpad/qa-ui/env.sh` và dừng nếu tên DB không phải `kinetiq`. Cổng 5214 của agent khác không bị
    đụng tới.
- Playwright (`playwright-core` của codex runtime, `chrome-headless-shell` 1255) chạy với `deviceScaleFactor: 2`,
  `page.clock` cùng giờ với API, và `colorScheme: dark`.
  - Đăng nhập bằng `POST /api/auth/sign-in/email` với email và mật khẩu seed lấy từ env. Không gõ mật khẩu nào.
  - Tấm nhắc nhật ký tự mở được đóng bằng Esc trước khi thao tác.
- Tin sáng được in bằng một script chỉ đọc trong scratchpad (`readMorningAdvice` + `renderMorningMessage`). Tôi không
  chạy `advice:run`, vì lệnh này luôn sinh lại bản sáng và có thể ghi `proactive_alerts`.

## Thay đổi trên DB thật và hoàn nguyên

| Thay đổi | Hoàn nguyên | Cuối buổi |
|---|---|---|
| `agent_profiles` của admin, 4 lần `PUT` qua form | Xoá bằng SQL sau mỗi ca và cuối buổi | 0 dòng (trước buổi cũng 0) |
| `recommendations` 15/12 morning bị `PUT` xoá | Đã sao lưu cả dòng trước khi thử, chèn lại cuối buổi | 1 dòng, giống hệt bản sao lưu (so `row_to_json`); tin in ra trùng từng chữ |
| `journal_items`: 21 dòng của danh mục mặc định, do `GET /api/me/journal/items` tự tạo khi mở Hôm nay lần đầu | `DELETE … WHERE created_at >= 14:06Z` | 0 dòng (trước buổi cũng 0) |
| `session`: 1 phiên do lần đăng nhập | Xoá theo khoảng thời gian tạo | 26 phiên (bằng trước buổi) |
| `weekly_summaries`, `journal_days`, `journal_entries`, `proactive_alerts`, `notification_prefs` | Không ghi | 1 / 0 / 0 / 0 / 0 |

- API (pid 28070) và web (pid 28087) đã tắt. Cổng 5212 và 5312 trống. Tệp cookie trong scratchpad đã xoá.
- Lần đầu mở Hôm nay, danh mục nhật ký mặc định sẽ được tạo lại. Đây là hành vi có sẵn của E6.

## Câu hỏi còn mở

- Trần Strain viết `Strain tối đa 12,0` hay `Strain mục tiêu ≤ 12`, và chip có cần viết giống kê bài không (điểm lệch 2)?
- UI-10 và UI-11 cần dữ liệu nhật ký thật. Chờ người dùng ghi đủ, hay chấp nhận kết quả DB thử của phase 8?
