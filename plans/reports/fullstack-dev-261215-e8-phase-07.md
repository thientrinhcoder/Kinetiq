# Báo cáo: thẻ khuyến nghị theo khung giờ trên Hôm nay và mục "Giới hạn khi tập" ở /toi

Nhánh `feat/e8-today-web`, phase [`phase-07-today-advice-web.md`](../261215-1908-151-157-e8-recommendations-habit-impact/phase-07-today-advice-web.md)
(đã đổi `status: completed`). Trạng thái: xong.

## Kết quả

- Màn Hôm nay hiện thẻ khuyến nghị mới khi `GET /api/today` có `advice`. Khi API cũ chưa có `advice` thì vẫn dùng
  `RecommendationCard` như trước.
- Khung mặc định là khung hiện tại do API chọn. `?khung=sang|chieu|toi` gửi lên API thành `window=morning|training|evening`.
  - Giá trị lạ thì trang chuyển về URL không có `khung`.
  - Khung chưa tới thì API trả 400. Trang nhận lỗi này và cũng chuyển về URL không có `khung`.
- Bộ chọn `Sáng · Chiều · Tối`:
  - Chỉ hiện khi `advice.date` là hôm nay.
  - Khung chưa tới là `span role="link" aria-disabled="true"`, có biểu tượng khoá và nhãn đọc `Tối, mở lúc 21:00`.
  - Ô bị khoá khi API không liệt kê khung đó, hoặc khi đồng hồ máy cho biết khung chưa tới. Đồng hồ máy được đọc sau
    khi hydrate, nên `page.clock` của Playwright cũng làm khoá ô.
- Ngày đã qua và khoảng 00:00–06:59 không có bộ chọn. Tiêu đề là `Tổng kết ngày dd/mm/yyyy`. Lúc 00:00–06:59 có thêm
  dòng `Khuyến nghị sáng nay mở lúc 07:00`.
- Khung sáng có sáu phần theo thứ tự của API: Hoạt động, Dinh dưỡng và nước, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen.
  - Mỗi phần có nút `Vì sao` (`button aria-expanded`, đóng sẵn). Nút mở lý do và chip số.
  - Enter và Space mở hoặc đóng lý do. Esc đóng lý do và trả tiêu điểm về nút.
- Kê bài:
  - Tiêu đề do FE ghép từ `label` và thời lượng, ví dụ `Chạy bộ 45–60 phút`.
  - `mode = hr` hiện `Vùng 4 · 151–169 nhịp/phút`. `mode = rpe` hiện `Gắng sức 5–6/10`, không có chữ "nhịp".
  - `targetStrain` có `min = max` hiện `Strain mục tiêu ≤ 12`. `min = null` hiện `Strain tối đa 8,0`.
  - `targetStrain = null` thì không có dòng Strain.
  - Dòng đầu của phần Hoạt động là câu kê bài và trùng với khối kê bài, nên FE bỏ dòng này. Tin Telegram cũng làm vậy.
- Khung chiều có thanh Strain đã đạt trên thang 0–21, khung mục tiêu và huy hiệu `Đã đạt`.
- Khung tối có các ô Strain, Bước, Phút cường độ tuần, Căng thẳng trung bình và Năng lượng (Kinetiq). Sau đó là hoạt
  động trong ngày, giờ nên đi ngủ, và khối nhật ký (`Ghi ngay` khi chưa ghi).
- Có `safety` thì hiện dải `Đã điều chỉnh theo hồ sơ: …`. Dải có các ghi chú của BE và liên kết `/toi#gioi-han`.
- Cảnh báo nằm đầu thẻ, trước `h2`. Mức nào cũng có chữ và có biểu tượng khác hình.
  - `spo2_low` và `rhr_very_high` có tiêu đề `Nên kiểm tra với bác sĩ`, biểu tượng ống nghe, và câu theo thiết kế mục 8.1.
  - Thứ tự ưu tiên mới: `spo2_low` → `rhr_very_high` → `illness`.
  - Đã sửa `recommendation-alert.ts`. Thẻ cũ vẫn dùng chung hàm này và không phải sửa.
- Bản lùi `Chưa có dữ liệu đêm qua` hiện khi khung sáng của hôm nay có `scores.recovery.value = null` kèm cờ
  `no_main_sleep`. Nếu chỉ có cờ `missing_hrv` thì tiêu đề là `Đêm qua thiếu HRV`.
- Không có số calo nào trong thẻ. Có test kiểm tra điều này.
- Mục "Giới hạn khi tập" nằm trong thẻ Hồ sơ sức khoẻ ở `/toi`, với `id="gioi-han"`.
  - Mục đọc `GET /api/me/agent-profile` và có câu thông báo rằng dữ liệu chỉ dùng để điều chỉnh khuyến nghị.
  - Bấm **Sửa** mở biểu mẫu ngay trong mục: thuốc, bệnh nền, chấn thương theo vùng kèm ghi chú, thai kỳ.
  - Giới tính nam thì ẩn ô và dòng thai kỳ.
  - Ghi chú có bộ đếm `n/80`. Đủ 80 ký tự thì báo `Đã đủ 80 ký tự.`. Quá 80 ký tự thì báo lỗi, chặn gửi, và đưa
    tiêu điểm vào khối lỗi.
  - Lưu bằng `PUT`. Sau khi lưu, mục hiện dải `role="status"` và trả tiêu điểm về nút Sửa.

## Tệp

| Tệp | Việc |
|---|---|
| `apps/web/src/components/today/advice-logic.ts` (+ test, 33 ca thật) | Khung theo giờ VN, mở/khoá khung, `?khung=`, tiêu đề, định dạng kê bài và Strain, dải an toàn, chân thẻ, bản lùi, câu đọc chip, nhật ký |
| `advice-card.tsx` (+ `advice-card.test.tsx`, 11 ca thật, 8 `it.todo`) | Vỏ thẻ |
| `advice-window-switch.tsx`, `advice-section.tsx`, `training-prescription.tsx`, `evening-summary.tsx` | Bộ chọn khung, phần và "Vì sao", kê bài và thanh Strain, tổng kết ngày |
| `recommendation-alert.ts` (+ test, thêm 3 ca thật) | Mức `Nên kiểm tra với bác sĩ`, `seeDoctor`, thứ tự ưu tiên |
| `apps/web/src/app/(today)/page.tsx` | Đọc `?khung=`, chọn thẻ mới hoặc thẻ cũ, chuyển hướng khi API trả 400 |
| `lib/today/load-today.ts` (+ `it.todo`), `lib/data-source/types.ts`, `lib/data-source/api.ts` | Thêm tham số `window`; thêm `isWindowNotOpenError` |
| `apps/web/src/app/toi/safety-profile-form.ts` (+ test, 13 ca thật, 10 `it.todo`) | Endpoint `GET`/`PUT`, nhãn, bản nháp, kiểm tra, thân `PUT`, dịch lỗi |
| `apps/web/src/app/toi/safety-profile-section.tsx`, `health-profile-card.tsx` | Mục "Giới hạn khi tập" và chỗ chèn mục |

`thu-hom-nay/page.tsx` không phải sửa.

## Kiểm chứng

- `pnpm --filter @kinetiq/web typecheck`, `test`, `lint` và `build` đều trả mã 0.
  - Web có 611 test qua và 2.740 `it.todo`.
  - `lint` còn 1 cảnh báo có sẵn ở `garmin-key-form.tsx`, không thuộc phase này.
- DB thử `kinetiq_e8_todayweb`:
  - Tạo bằng `CREATE DATABASE … OWNER kinetiq_owner`.
  - Migrate bằng drizzle-kit tới 0023 (24 migration).
  - Cấp quyền bằng `grant-app-privileges.sql`.
  - Chép dữ liệu bằng `pg_dump --data-only --schema=public` từ `kinetiq`. DB `kinetiq` chỉ bị đọc.
  - Đã chạy `queue:migrate` và `advice:run --date 2026-12-15`.
- Ảnh và số đo bằng Playwright, giả giờ bằng `page.clock` kèm `KINETIQ_NOW` cho API. Ảnh ở scratchpad của phiên, không
  phải evidence chính thức. Mọi ca ở 402×874 và 430×932 đều có `scrollWidth = clientWidth`. Trong thẻ (và trong mục
  `/toi`) không có phần tử bấm được nào dưới 44×44.

| Giờ giả | URL | Kết quả |
|---|---|---|
| 07:30 | `/` | `Khuyến nghị sáng nay`, sáu phần đúng thứ tự, Sáng đang xem, Chiều và Tối khoá |
| 07:30 | `/?khung=toi` | API trả 400, trang chuyển về `/` và hiện khung sáng |
| 16:30 | `/` | `Khuyến nghị chiều nay`, chỉ phần `training`, `2,9 Strain đã đạt · mục tiêu 12,7–15,7`, Tối khoá. Enter mở "Vì sao", Esc đóng, Space mở lại |
| 21:30 | `/` | `Tổng kết hôm nay`, cả ba khung là liên kết. Bước 3.533, `16/300 · còn 284 phút`, `Nên đi ngủ lúc 22:18 để đủ 7g39p`, `Chưa ghi nhật ký hôm nay` + `Ghi ngay` |
| 21:30 | `/?khung=sang` | Xem lại được khung sáng, sáu phần |
| 21:30 | `/?ngay=2026-12-11` | `Tổng kết ngày 11/12/2026`, không có bộ chọn |
| 06:00 | `/` và `/?khung=sang` | `Tổng kết ngày 14/12/2026` + `Khuyến nghị sáng nay mở lúc 07:00`, không có bộ chọn. Strain 5,8 / 9,7–12,7, 8.145 bước, Quan 2 Running 18:39 · 29p, 3,4 Strain |

Luồng hồ sơ an toàn qua giao diện thật, giờ giả 07:30:

1. Ở `/toi`, đặt Nhóm chẹn beta, Tăng huyết áp và Đầu gối với ghi chú `đầu gối phải`.
2. Kết quả kiểm tra ghi chú:
   - 80 ký tự hiện `Đã đủ 80 ký tự.` và `80/80`.
   - 81 ký tự báo `Có 1 ô cần sửa…`, và tiêu điểm vào khối lỗi.
3. Bấm Lưu. Mục hiện dải `Đã lưu…` và tiêu điểm về nút `Sửa giới hạn khi tập`.
4. Mở `/` thì thấy:
   - kê bài `Đạp xe 45–60 phút · Gắng sức 5–6/10 · Strain mục tiêu ≤ 12`;
   - dải `Đã điều chỉnh theo hồ sơ: đầu gối, thuốc ảnh hưởng nhịp tim, tim mạch, huyết áp`, kèm ba ghi chú.
5. Sau khi thử, tôi đặt lại hồ sơ mặc định. Vì hồ sơ đã được lưu một lần, `updatedAt` giờ khác `null`. Tôi chạy lại
   `advice:run` để có bản sáng lưu sẵn.

## AC "khớp tin Telegram"

Thẻ và chữ tin cùng đọc một bản lưu:

- Thẻ hiện `section.reason.figures[].display` nguyên văn và các số trong `advice.prescription`. FE không tự tính lại số nào.
- `renderMorningMessage` dựng chữ tin từ cùng bản `recommendations` đó.

Cách QA so:

1. Chạy `pnpm --filter @kinetiq/worker advice:run -- --user <email> --date 2026-12-15 --print` trên DB thử. Lệnh in
   JSON lời khuyên và khối `--- tin Telegram ---`.
2. Bật API với `KINETIQ_NOW=2026-12-15T07:30:00+07:00` và web với `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api`, rồi mở `/`.
3. Lấy mọi số trong chữ tin, bỏ dòng ngày đầu tin, rồi tìm từng số trong `innerText` của `[data-slot="advice"]` sau khi
   mở hết các khối "Vì sao".
   - Lần chạy của tôi: `45–60 | 4 | 151–169 | 12,7–15,7 | 284 | 300 | 5 | 2 | 60 | 2.025 | 1–2 | 1 | 22 | 18 | 7 | 39`.
   - Không thiếu số nào trên thẻ.
   - `85%` của dòng đầu tin là chip `Hồi phục` của phần Hoạt động.

## Cách QA mở từng khung và trạng thái

Chuẩn bị:

- Nạp env của repo chính. Đổi `KINETIQ_DATABASE_URL` và `KINETIQ_DATABASE_OWNER_URL` sang `kinetiq_e8_todayweb`, đặt
  `KINETIQ_API_PORT=5216`, `KINETIQ_AUTH_URL=http://localhost:5216`, `KINETIQ_WEB_ORIGIN=http://localhost:5316`.
- Chạy API: `KINETIQ_NOW=<ISO giờ VN> node apps/api/dist/main.js`.
- Build web: `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api KINETIQ_API_URL=http://localhost:5216 pnpm --filter @kinetiq/web build`.
- Chạy web: `next start -p 5316`. Đặt `page.clock.install()` cùng giờ với `KINETIQ_NOW`.

| Trạng thái | Cách mở |
|---|---|
| Sáng, Chiều, Tối, 06:00 | `KINETIQ_NOW` 07:30, 16:30, 21:30, 06:00 của 15/12/2026; mở `/` |
| Xem lại khung đã qua | `/?khung=sang` khi giờ giả ≥ 16:00 |
| Khung chưa tới | `/?khung=toi` lúc 07:30 → về `/` |
| Ngày đã qua | `/?ngay=2026-12-11` |
| Dải an toàn, RPE, `≤ 12` | Lưu hồ sơ ở `/toi` như luồng trên rồi mở `/`. Phải đặt lại hồ sơ mặc định sau khi thử |
| Cảnh báo khuyên đi khám | Làm như phase 5 trên DB thử: đặt SpO2 hai đêm dưới 90, chạy `advice:run`, rồi trả số về |
| Bản lùi | Dữ liệu thật 15/12 có Hồi phục 85, nên không tái hiện được. Cần một ngày mà `scores` có `no_main_sleep`. Hiện ca này chỉ có test render |
| Tấm nhắc nhật ký | Sau 21:00, tấm nhắc nhật ký tự mở làm nền `inert`. Bấm Esc để đóng trước khi thao tác |

## Điểm lệch và việc cho luồng khác

1. **Ghi nhầm DB thật đã được chặn.** Scratchpad của phiên đang dùng chung với một phiên song song. Phiên đó ghi đè
   `scratchpad/env.sh` của tôi, nên một API tôi vừa bật đã chạy trên cổng 5212 với DB `kinetiq`.
   - Tôi tắt nó sau khoảng 1 phút. API chỉ khởi động, không ghi gì, vì lần đăng nhập đi tới cổng 5216 và thất bại.
   - Sau đó tôi chuyển sang thư mục riêng `scratchpad/p7-todayweb/`, và env ở đó dừng nếu tên DB không phải
     `kinetiq_e8_todayweb`.
   - Lúc 20:36:36 có một dòng `recommendations` ngày 15/12 xuất hiện trong DB `kinetiq`. Đây không phải lần chạy của
     tôi: các lần `advice:run` của tôi ghi vào DB thử lúc 20:29 và 20:46.
   - Điều phối nên kiểm tra xem phiên nào đã ghi dòng này.
2. **Lỗi API (back-end):** `describePrescription` trong `packages/agent/src/messages/morning-message.ts` viết
   `Strain mục tiêu 12,0–12,0` khi `min = max`, ví dụ hồ sơ có bệnh tim mạch. Thẻ hiện `≤ 12`, nên ca này tin và thẻ
   lệch chữ. Nên sửa tin thành `Strain mục tiêu tối đa 12,0` hoặc `≤ 12`.
3. **Khác thiết kế, theo yêu cầu phase:**
   - Khối "Vì sao" là nút đóng mở. Tài liệu `advice-card.md` mục 5 ghi "luôn mở".
   - Tiêu đề ngày đã qua là `Tổng kết ngày 11/12/2026`. Thiết kế ghi `Tổng kết Thứ Sáu, 11/12`.
4. **Giữ trong danh sách tệp:** biểu mẫu "Giới hạn khi tập" mở ngay trong mục ở `/toi`, không tạo trang
   `/toi/gioi-han-khi-tap` như `safety-profile.md` mục 2. Nếu muốn đúng thiết kế thì cần một phase được phép tạo route
   mới. Có thể chuyển `SafetyForm` sang route đó mà không phải sửa logic.
5. **Câu sau khi lưu:** câu là `Đã lưu giới hạn khi tập. Màn Hôm nay dựng lại lời khuyên theo hồ sơ mới.`, vì `PUT`
   xoá bản sáng của hôm nay. Thiết kế ghi "từ sáng mai".
6. **Hiển thị khung chiều khi đã đạt mục tiêu:** dòng đầu `Đã đạt Strain mục tiêu, …` được giữ lại, không bị bỏ như câu
   kê bài, vì FE so với tiền tố tên môn. Ca này chỉ được kiểm bằng test logic.
