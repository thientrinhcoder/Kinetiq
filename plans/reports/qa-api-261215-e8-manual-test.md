# QA API E8: khuyến nghị theo khung giờ, an toàn, tác động thói quen, tổng kết tuần (15/12/2026)

Nhánh `feat/e8-recommendations`, commit `e092076`. Chạy từ 20:28 đến 20:45 giờ Asia/Saigon. Chạy lại sau sửa trên commit
`4138df3` lúc khoảng 21:00–21:20 (xem mục "Chạy lại sau sửa"). Kế hoạch:
[plan.md](../261215-1908-151-157-e8-recommendations-habit-impact/plan.md). Evidence nằm ở
`plans/261215-1908-151-157-e8-recommendations-habit-impact/evidence/api/`, mỗi ca một tệp `MT-E8-*.json`.

## Kết quả

Sau khi chạy lại trên `4138df3`, có 106 ca: 105 đạt, 0 không đạt, 1 hoãn (`MT-E8-API-09`, chưa có khoá Claude). Con số
này gồm 97 ca của lần đầu và 9 ca mới. Không ca nào làm API lỗi 5xx. Mọi ca `MT-E8-DB-*` và `MT-E8-API-*` có trong phase
1, 3, 4, 5, 6 đều đã chạy.

Lần chạy đầu trên `e092076` có 93 ca đạt, 3 không đạt và 1 hoãn. Phần còn lại của mục này và các mục "Bảng ca", "Lỗi tìm
thấy" giữ nguyên kết quả của lần đó.

- Ba ca không đạt của lần đầu cho thấy hai lỗi mức Trung bình và một chỗ lệch nhỏ giữa spec và code:
  - Chip "Strain mục tiêu" bỏ qua trần an toàn.
  - Bộ kiểm số cho lọt số lấy từ chuỗi ngày.
  - Tin Telegram có số không nằm trong `advice.figures`.
- Ba khung giờ đúng ở mọi mốc ranh giới đã thử. Lời khuyên không có số calo nào. Mỗi quy tắc an toàn ở mục A có ít nhất
  một ca đạt qua API.

## Cách chạy

- **API:** chạy trên cổng 5212 bằng `node … main.js` của worktree, nạp env của checkout chính, không có `ANTHROPIC_API_KEY`.
  Giờ server được giả bằng `KINETIQ_NOW`; mỗi mốc giờ khởi động lại API một lần, mất khoảng 2 giây. Mỗi evidence ghi
  `serverTime.fakeNow` và giờ máy thật.
- **DB thật `kinetiq`:** dùng cho ca khung giờ, ca hồ sơ an toàn của admin, job sáng 15/12, job tuần 07/12 và ca đọc.
- **DB thử `kinetiq_e8_qa`:**
  - Tạo bằng `CREATE DATABASE … OWNER kinetiq_owner`, cấp quyền bằng `grant-app-privileges.sql`, migrate tới 24 migration
    và chạy `queue:migrate`.
  - Dữ liệu chép bằng `pg_dump --data-only --schema=public`.
  - Dùng cho các ca cần dữ liệu không có thật: tuổi dưới 18, giới tính nam hoặc nữ, nhật ký gieo bằng SQL, SpO2 thấp và
    nhịp nghỉ cao. `rls:check` và `isolation:check` cũng chạy ở đây.
- **Unit test của các mô-đun E8 đều qua:** api `src/advice` (8 qua), agent (31 qua), scoring `recommend` và `habit-impact`
  (62 qua), worker (25 qua).

## Bảng ca

| Nhóm | Ca | Kết quả | Ghi chú chính |
|---|---|---|---|
| DB | DB-01, 02, 03 | Đạt | 4 bảng mới có ENABLE, FORCE và 4 policy. `{flu}` bị CHECK chặn. Người A thấy 0 dòng ở cả 4 bảng. |
| Cách ly | ISO-01 | Đạt | 107 route, 253 lượt, 0 trượt. Có lượt RLS cho cả 4 bảng mới. |
| Khung sáng | API-01, WIN-01..03 | Đạt | 07:30: sáu phần đúng thứ tự, phần nào cũng có `figures`. `training`, `evening` hay giá trị lạ đều trả 400 kèm câu tiếng Việt. |
| Ranh giới | WIN-11..19 | Đạt | 06:59 trả `evening` của 14/12. 07:00 và 15:59 trả `morning`. 16:00 và 20:59 trả `training`. 21:00 và 23:59 trả `evening`. 16/12 lúc 00:00 và 06:59 trả `evening` của 15/12. |
| Khung tập | API-02, WIN-04..06, WIN-10 | Đạt | 16:30: chỉ phần training, `strainSoFar` 2,9 bằng `scores.strain`. Ngày 03/12 đã đạt Strain nên hiện "Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút". |
| Khung tối | API-03, WIN-07 | Đạt | 21:30: `summary` đủ trường, `sections = []`, `prescription = null`. Số bước 3.533 khớp ô bước, Năng lượng 62 khớp Kinetiq. |
| Ngày cũ | API-04, API-05, WIN-08, 09 | Đạt | Lúc 08:00 gọi `evening` trả 400. Ngày 14/12 chỉ có `evening`; gọi khung khác trả 400 "Ngày đã qua chỉ có tổng kết tối." |
| Hồ sơ an toàn | API-10..16l, SAFE-01..12, 14..16 | Đạt | Chi tiết ở mục sau. |
| Chip Strain | SAFE-13 | **Không đạt** | Lỗi 1. |
| Job sáng | API-06, API-07 | Đạt | Chạy hai lần vẫn 1 dòng, `source = rules`, lý do `no_api_key`. Mọi số trong tin đều có trên thẻ. |
| Bộ kiểm số | API-08 | **Không đạt** | Lỗi 2. |
| Claude thật | API-09 | Hoãn | Chưa có khoá. |
| Tin khớp thẻ | TG-01 | **Không đạt** | Lỗi 3. |
| Cảnh báo | ALR-01, 02, API-34, API-34a, PA-01..03 | Đạt | Xem ghi chú bên dưới bảng. |
| Thói quen | API-20, 20a, 21, 22, 23, HAB-01, 02 | Đạt | "Bia tối" có 8 lần, không 17 lần, Δ Hồi phục −47,5 (tính tay ra −47,4). Mục 3 lần là `insufficient`, không có Δ. Mục riêng tư, mục tắt và mục `scale` không xuất hiện. Không có từ cấm. |
| Tổng kết tuần | API-30..33, 32b, WK-01..04, NP-01, 02 | Đạt | Tuần 07/12: Hồi phục 68, HRV 55, Strain 51,8, phút cường độ 206 (66 + 2 × 70), khớp dữ liệu gốc. Thứ Bảy không sinh, Chủ nhật 21:00 sinh, 21:20 bắt bù, Thứ Hai không bù. |
| Không phiên | AUTH-01..04, API-16j, 16k | Đạt | 401 |

Ghi chú cho nhóm Cảnh báo:

- Trên DB thử, SpO2 89 → 88 và nhịp nghỉ 64 bpm sinh `spo2_low` và `rhr_very_high`. Headline là "Nên kiểm tra SpO2 với
  bác sĩ", buổi tập là đi bộ nhẹ. Chạy hai lần vẫn mỗi mã 1 dòng.
- Sau khi chạy job sáng cho 30 ngày, `proactive-alerts` khớp lịch sử cảnh báo của màn Hồi phục: `illness` ngày 21/11 và
  06/12. `resp_high` không phải mã chủ động nên không có trong bảng.
- Trên DB thật, route trả rỗng. Lý do: bảng chỉ được ghi từ nay về sau, không có dữ liệu quá khứ.

### Quy tắc an toàn (mục A), bài gốc hôm nay là chạy bộ 45–60 phút vùng 4

| Quy tắc | Ca | Quan sát |
|---|---|---|
| `hr_medication` | API-11, SAFE-01, 02 | Cả `beta_blocker`, `other_rate_control` và `unspecified` đều chuyển sang RPE 7–8/10 cho vùng 4. Không còn bpm hay "nhịp/phút". |
| `condition_cardio` | API-12, SAFE-03 | Tăng huyết áp và tim mạch đều cho vùng 3 (138–151), trần Strain 12 và câu "hỏi bác sĩ trước khi tăng cường độ". |
| `condition_diabetes` | SAFE-04 | Bài kê giữ nguyên. Phần Dinh dưỡng thêm "Mang theo đồ ăn có đường nhanh khi tập trên 45 phút". |
| `condition_asthma` | SAFE-05 | Thêm câu khởi động 10–15 phút. Bài gốc đã ở vùng 4 nên trần vùng 4 không đổi gì; trần chỉ được unit test kiểm. |
| `pregnancy` | API-14, 14b, SAFE-15 | Vùng 3, trần Strain 10. Dòng cường độ tuần chỉ báo phần thiếu. Lúc 16:30 ngày 12/12, Strain 11,2 ≥ 10 nên chuyển sang giãn cơ. |
| `under_18` | API-15 | `targetStrain = null`, không còn chip Strain. |
| `injury_*` | API-13, SAFE-06..10 | Đầu gối và cổ chân đổi chạy bộ sang đạp xe. Mọi vùng đều có "dừng nếu đau tăng". Ghi chú người dùng gõ không lọt vào lời khuyên. |
| Nhiều quy tắc | SAFE-11, 12 | Lấy giới hạn chặt nhất (RPE, vùng 3, Strain 10, đạp xe). Không có tên thuốc, liều hay tên bệnh. |
| Hồ sơ API | API-16a..l, SAFE-14 | GET mặc định, PUT rồi GET khớp. Ghi chú 81 ký tự, bệnh lạ, bệnh trùng, `other` thiếu ghi chú, trường lạ, tên thuốc và nam mang thai đều trả 400. `PUT` xoá bản sáng đã lưu của hôm nay. |

Chưa chứng minh qua API, vì bài gốc là chạy bộ: lưng dưới, vai, cổ tay đổi môn sức mạnh hoặc bơi, và lệnh cấm sức mạnh
nặng. Hiện chỉ unit test của `safety.ts` kiểm các trường hợp này.

## Lỗi tìm thấy

1. **Trung bình: chip "Strain mục tiêu" của bản sáng bỏ qua trần an toàn** (SAFE-13).
   - Tái hiện: lúc 07:30, `PUT /api/me/agent-profile` với `conditions: ["hypertension"]`, rồi gọi
     `GET /api/today?date=2026-12-15`.
   - `prescription.targetStrain` là `{12, 12}`, nhưng chip ở `sections[0].reason.figures` vẫn hiện `12,7–15,7`.
   - Hồ sơ mang thai cho `{10, 10}` và chip cũng vẫn hiện `12,7–15,7`.
   - Nguyên nhân: `packages/scoring/src/recommend/advice.ts:268` gọi `targetFigure(ctx, rec.targetStrain)`, tức mục tiêu
     trước lớp lọc. Khung tập (dòng 474) đã dùng `safe.prescription.targetStrain`.
   - Suy từ code, chưa chạy: tin Telegram ghi Strain theo `prescription` (`morning-message.ts:21`), nên thẻ và tin sẽ lệch
     nhau với các hồ sơ này.
2. **Trung bình, chỉ ảnh hưởng khi có khoá Claude: bộ kiểm số cho lọt số lấy từ chuỗi ngày** (API-08).
   - Bản mô hình giả thêm ", nhắm Strain 14" vẫn được nhận với `source = llm`.
   - Nguyên nhân: `allowedNumbersOf` (`packages/agent/src/daily/number-guard.ts`) duyệt sâu `facts` và đọc số trong chuỗi
     `intensityWeek.weekStart = "2026-12-14"`. Vì thế mọi số ngày, tháng (1–31, 12) và năm luôn được coi là hợp lệ.
   - Đổi `weekStart` thành `2026-12-07` thì cùng chữ đó bị loại với lý do `unknown_number`.
   - Các trường hợp `7g12p`, `8.432`, `kcal`, lỗi 408 và thiếu khoá đều chuyển đúng sang bản luật. Log không chứa nội dung.
3. **Thấp: tin Telegram có số không nằm trong `advice.figures`** (TG-01).
   - Các số đó là 45, 60, 4, 151, 169, 284, 5, 2 và 22:18. Chúng có trong dòng chữ và `prescription` của thẻ (API-07 đạt).
   - Phase 5 viết "mọi số trong tin có trong `advice.figures`", còn test `morning-message.test.ts` nới thành figures,
     prescription và facts. Giờ đi ngủ và số phút cường độ còn thiếu không có chip. Cần chủ dự án chọn một tiêu chí.
4. **Thấp:**
   - Trần Strain thấp hơn `min` thì mục tiêu hiện thành `12–12` hoặc `10–10` (dev đã nêu).
   - Thiếu trường khi `PUT` hồ sơ nhận câu "Tối đa 10 chấn thương…", không nói là thiếu trường (API-16h).
   - Khi có cả `rhr_very_high` và `rhr_high_streak`, phần Hồi phục lặp "Nhịp tim nghỉ 64 → 64 → 64 bpm" hai lần (ALR-01).
   - Cùng một màn hiện hai mức nền HRV khác nhau: ô HRV +7,8 tức nền 53,2, còn chip ghi "Nền HRV 55" (API-01).
5. **Thông tin:**
   - `recommendations.facts` không lưu đầu vào của chip: HRV 61, ngủ 433 phút, điểm ngủ 94, cân nặng, các mức nền. Dòng
     đã lưu vì thế không đủ để kiểm lại mọi số về sau.
   - Trong `isolation:check`, lượt HTTP của `proactive-alerts` và `PUT agent-profile` chỉ nhận 400. Phần cách ly dữ liệu
     của hai route này dựa vào lượt RLS.

## Chạy lại sau sửa (15/12/2026, commit `4138df3`)

Bản sửa được mô tả ở [fullstack-dev-261215-e8-review-fixes.md](fullstack-dev-261215-e8-review-fixes.md). Lần này chạy
lại 3 ca không đạt, mọi lỗi Thấp, hồi quy khung giờ và an toàn mục A, cùng 9 ca mới. Tổng cộng 51 ca, cả 51 đều đạt.
Evidence của các ca này đã được ghi đè hoặc thêm mới trong cùng thư mục. Ghi chú của mỗi ca bắt đầu bằng "Chạy lại sau
sửa", trừ ca mới.

### Môi trường

- Worktree `.worktrees/qa-api`, detached ở `4138df3`. Đã chạy `pnpm install` và `pnpm -r build`, cả hai đều xanh. Không
  sửa code sản phẩm.
- Chỉ dùng DB thử `kinetiq_e8_qa`, migrate tới 25 migration và có cột `data_status`. Đã chạy `queue:migrate`.
  - Hàng đợi `generate-advice` có `retry_limit` 8, `retry_delay` 15, `retry_backoff` và `retry_delay_max` 300.
  - Script env dừng ngay nếu bất kỳ `KINETIQ_DATABASE*_URL` nào không trỏ tới `kinetiq_e8_qa`.
  - Không đụng DB thật `kinetiq`.
- API chạy ở cổng 5214, không có `ANTHROPIC_API_KEY`. Giờ được giả bằng `KINETIQ_NOW`, và mỗi mốc giờ khởi động lại API.
- DB thử còn dữ liệu do lần trước chỉnh: nhịp nghỉ 64 bpm, SpO2 89 → 88, hồ sơ thuốc chẹn beta và dòng `profiles`.
  - Ca `ALR-01` chạy trước, khi dữ liệu chỉnh còn đó.
  - Sau đó trả số gốc lấy từ bản dump dữ liệu thật: nhịp nghỉ 48, 49, 47 và SpO2 97, 98. Đồng thời xoá dòng `profiles` và
    `agent_profiles`, để bài gốc giống lần đầu: chạy bộ 45–60 phút vùng 4, Strain 12,7–15,7.
- Unit test đều xanh: agent 31, scoring 240, worker 82, api 292.
  - Phần lớn test mới của bản sửa là `it.todo`. Ví dụ, `advice.service.test.ts` và `habit-impacts.service.test.ts` có 0
    test thật.
  - Vì vậy, với `data_status` ở API và `KINETIQ_NOW` của thói quen, các ca thủ công dưới đây là bằng chứng duy nhất.

### Bảng kết quả

| Ca | Trước sửa | Sau sửa | Quan sát |
|---|---|---|---|
| SAFE-13 | Không đạt | Đạt | Chip của tăng huyết áp là `≤ 12,0`. Mang thai, và mang thai cộng tăng huyết áp, là `≤ 10,0`. `targetStrain = {min: null, max}`. Tin Telegram ghi "Strain tối đa 12,0" hoặc "10,0". Bản lưu và bản dựng khi đọc khớp nhau. |
| API-08 | Không đạt | Đạt | Mô hình giờ chỉ trả `headline` và `reasonText`. Các chữ sau bị loại với lý do `unknown_number`: "nhắm Strain 14" (trước sửa lọt), "Strain mười bốn", "từ ngày 14", "chạy bộ vùng 5", "7g12p", "8.432 ml", "−9 ms". "đi bơi" bị loại với `changed_activity`, "kcal" với `forbidden_word`. Lỗi 408 cho `unavailable`, thiếu khoá cho `no_api_key`. Log chỉ có lý do. |
| TG-01 | Không đạt | Đạt | Theo tiêu chí đã chốt (số trong tin phải có trên thẻ), chạy với 4 hồ sơ: trống, tăng huyết áp, mang thai, mang thai cộng tăng huyết áp. Không số nào nằm ngoài thẻ. Thẻ GET là bản lưu `ready` (`generatedAt` trùng bản lưu). |
| API-12, SAFE-03, API-14, SAFE-11 (`12–12`) | Thấp | Đạt | Không còn khoảng suy biến. Khi cận dưới chạm trần thì chỉ hiện `≤ trần`. |
| API-16h | Thấp | Đạt | Thiếu trường thì `details` có `{path: "injuries", message: "Thiếu trường injuries (chấn thương)."}`. Câu "Tối đa 10 chấn thương" không còn xuất hiện. |
| ALR-01 | Thấp | Đạt | Mã cảnh báo vẫn có `spo2_low`, `rhr_very_high` và `rhr_high_streak`. Phần Hồi phục chỉ còn một dòng có "Nhịp tim nghỉ 64 → 64 → 64 bpm", cùng headline "Nên kiểm tra SpO2 với bác sĩ" và bài đi bộ nhẹ với Strain ≤ 8. |
| API-01 (hai mức nền) | Thấp | Đạt | Ô HRV 61 (+7,8) cho nền 53,2, khớp chip "Nền HRV 53,2 ms". Ô nhịp nghỉ 47 (−3,7) cho nền 50,7, khớp chip "50,7 bpm". Đúng cho cả bản lưu `ready` lẫn bản dựng khi đọc. Thứ tự 6 phần đúng, không có calo. |
| DS-01 (mới) | | Đạt | Bản lưu `insufficient_data` có headline đổi thành "Bản lưu thử QA". API không dùng bản này mà dựng lại, `generatedAt` là 07:30. |
| DS-02 (mới) | | Đạt | Cùng dòng đó đổi sang `ready` thì API trả đúng bản lưu, kèm headline thử và `generatedAt` lúc sinh. |
| DS-03 (mới) | | Đạt | Bỏ tạm điểm Hồi phục 15/12 rồi chạy `advice:run` (chế độ `replace`). Kết quả: `du_lieu = insufficient_data`, `bo_ghi = already_ready`. Dòng `ready` không bị hạ cấp. |
| DS-04 (mới) | | Đạt | Sinh lúc thiếu Hồi phục thì dòng là `insufficient_data` và headline "Tập vừa sức tới khi có số đêm qua". Khi điểm về, GET dựng lại thành "Hồi phục tốt: tập vừa đến cao" dù dòng lưu chưa đổi. Lượt sinh sau đó nâng dòng lên `ready`, và API chuyển sang dùng bản lưu. |
| LLM-01 (mới) | | Đạt | Client giả trả thêm `lines` "Chạy bộ 60 phút vùng 5, nhắm Strain 14". `lines`, figures, kê bài và an toàn giữ nguyên bản luật. Chỉ `headline` và `reason.text` lấy từ mô hình (`source = llm`). |
| CAP-01 (mới) | | Đạt | 15/12 lúc 16:30, mang thai cộng tăng huyết áp: "Còn 7,1 Strain nữa là tới mục tiêu", chip "Strain mục tiêu ≤ 10,0" và "Còn thiếu 7,1", vùng 3. |
| CAP-01b (mới) | | Đạt | 12/12 lúc 16:30, Strain 11,2. Với tăng huyết áp: "Còn 0,8 Strain", chip `≤ 12,0`. Với mang thai: "Đã đạt Strain mục tiêu", chuyển sang giãn cơ. |
| CAP-02 (mới) | | Đạt | Tổng kết tối có `summary.strain.target = {null, trần}`. Các headline: "Strain 2,9, trong mức tối đa 10,0" (15/12); "Strain 11,2, trên mục tiêu 10,0" (12/12, mang thai); "Strain 11,2, trong mức tối đa 12,0" (12/12, tăng huyết áp). |
| HAB-03 (mới) | | Đạt | Với `KINETIQ_NOW` 01/12 09:00: `from` 2026-09-03, `to` 2026-12-01; Bia tối 4/9 lần. Với 15/12 07:30: `to` 2026-12-15; Bia tối 8/17 lần. Đồng hồ máy lúc đó là 15/12. |
| Khung giờ: WIN-11, 12, 14, 16, 18 | Đạt | Đạt | 06:59 trả `evening` của 14/12. 07:00 trả `morning`. 16:00 trả `training`. 21:00 trả `evening`. 16/12 lúc 00:00 trả `evening` của 15/12. |
| API-02, API-03 | Đạt | Đạt | Lúc 16:30, `strainSoFar` 2,9 bằng `scores.strain`. Tổng kết lúc 21:30 đủ trường, không có calo. |
| An toàn mục A: API-10, 11, 13, SAFE-01, 02, 04..10, 12, 15, 16 | Đạt | Đạt | Kết quả như lần đầu. Thuốc chuyển sang RPE 7–8. Đầu gối và cổ chân đổi sang đạp xe. Hen thêm khởi động. Tiểu đường thêm đồ ăn có đường. Không có tên thuốc hay tên bệnh. |
| API-16a..k (trừ h) | Đạt | Đạt | Kết quả của GET mặc định, PUT/GET và các lỗi 400/401 không đổi. |

Không chạy lại `MT-E8-API-09`: Claude thật vẫn hoãn vì chưa có khoá. Cũng không chạy lại `API-14b`, `API-15`, `API-16l`,
`SAFE-14` và các nhóm DB, ISO, WK, ALR-02, PA.

### Ghi chú sau khi chạy lại

- Chưa chạy job hàng đợi `regenerate` sau lượt đồng bộ, vì việc này cần worker chạy nền và một lượt đồng bộ Garmin thật.
  Ở DS-04, dùng `advice:run` để thay cho lượt sinh lại đó.
- Mang thai vẫn giữ dòng "Còn thiếu 284 phút cường độ để đạt 300 phút tuần này: thêm 5 buổi vùng 2 × 60 phút". Đây là
  hành vi cũ (chỉ báo phần thiếu), không nằm trong phạm vi lần sửa này.
- Đã tắt API ở cổng 5214 (theo PID). DB thử `kinetiq_e8_qa` đã bị xoá bằng `DROP DATABASE` sau khi chạy.

## Thay đổi trên DB thật `kinetiq` và hoàn nguyên

| Thay đổi | Hoàn nguyên | Trạng thái cuối |
|---|---|---|
| `agent_profiles` của admin bị ghi nhiều lần qua `PUT` | `DELETE FROM agent_profiles`, hai lần: trước job sáng và sau SAFE-14 | 0 dòng |
| `recommendations` 15/12: job ghi 2 lần, SAFE-14 xoá, chạy lại job | Giữ lại theo yêu cầu | 1 dòng, `rules`, cường độ `hr`, hồ sơ trống |
| `weekly_summaries` tuần 07/12 do job ghi 2 lần | Giữ lại | 1 dòng |
| `session`: 29 phiên do lần đăng nhập của harness | `DELETE … WHERE user_agent = 'Python-urllib/3.13' AND created_at >= 13:28Z` | Đã xoá |
| `journal_*`, `proactive_alerts`, `notification_prefs`, `profiles` | Không ghi trên DB thật | 0 dòng mỗi bảng; migration vẫn là 24 |

- API cổng 5212 đã tắt và cổng 5212 đã trống.
- Tệp cookie trong scratchpad đã xoá.
- Tiến trình `node … main.js` ở cổng 5216 thuộc worktree `today-web`, không phải của tôi nên tôi không tắt.
- Sau lần đầu, DB thử `kinetiq_e8_qa` được giữ lại. Lần chạy lại dùng tiếp DB này rồi xoá nó.

## Câu hỏi còn mở

- Đặt `birth_year = 2010` bằng SQL thì nhu cầu ngủ vẫn là 7g39p, giống người lớn. Có thể phải chạy tính lại điểm mới thấy
  đổi. Chưa kiểm qua route hồ sơ kèm worker, nên chưa kết luận quy tắc "nhu cầu ngủ theo tuổi".
- Lỗi 3 đã chốt tiêu chí: số trong tin phải nằm trên thẻ (chip, dòng, kê bài, an toàn).
