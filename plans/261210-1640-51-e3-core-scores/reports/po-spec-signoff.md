# Checklist duyệt đặc tả công thức (story #53)

Soạn 10/12/2026 cho [Epic #51](https://github.com/thientrinhcoder/Kinetiq/issues/51), feature #52.
Tài liệu được duyệt: [`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md),
`algo_version` **1.1.0**, gồm mục 3.2 Ca biên vừa thêm cho #54. Agent PO soạn checklist; **chủ dự án
ký**, agent không ký thay.

**Ghi chú phiên bản.** Tiêu chí chấp nhận gốc của #53 ghi "Duyệt đặc tả công thức v1.0.0". Theo quyết
định ngày 10/12/2026 (bảng quyết định trong [plan.md](../plan.md)), phiên bản được duyệt là **1.1.0**:
changelog §14 ghi chưa có code nào chạy 1.0.0, và `ALGO_VERSION = "1.1.0"` đã chốt ở
`packages/scoring/src/params/v1.ts`. Lần làm rõ 10/12/2026 (mục 3.2) là PATCH tài liệu, không tăng
`algo_version`.

Đối chiếu với ba nguồn:

- **§11**: bảng tham số trong đặc tả.
- **v1.ts**: `packages/scoring/src/params/v1.ts` tại commit `4eeb872`.
- **DB**: các cột chuẩn hoá trong `packages/db/src/schema/health.ts` (`daily_metrics`, `sleeps`,
  `hr_samples`, `activities`, `scores`) và cách `packages/sources/src/garmin/normalize.ts` điền chúng.

Ký hiệu: ✅ khớp · ⚠️ khớp nhưng có điểm cần quyết (mã Q ở phần sau) · ❌ thiếu hoặc lệch · — không
áp dụng.

## 1. Checklist §2–§11

| Mục | Đã đọc | Khớp §11 và v1.ts | Khớp cột chuẩn hoá (DB) | Ghi chú |
|---|---|---|---|---|
| 2.1 Ngày sinh lý | ✅ | ⚠️ `PHYSIOLOGICAL_DAY`: ranh giới 4 giờ, `Asia/Ho_Chi_Minh` khớp; `mainSleepEndWindow` (3–14 giờ) không còn dùng sau Q2 | ✅ `sleeps.sleep_date` = ngày Việt Nam của `sleep_end`, khớp §2.1 sau Q2; `daily_metrics.metric_date` của nhịp nghỉ, bước chân theo `calendarDate` Garmin | Q2, Q3, Q6, Q12, Q17 |
| 2.2 Nền cá nhân | ✅ | ✅ `BASELINE`: 28 ngày, 7/14, 1,4826, sàn ×1,5, clamp ±3, sàn σ 0,08 · 1,5 · 0,3 · 0,15 | ⚠️ không có cột "ngày ốm" (chưa có nhật ký; plan nhận cờ đầu vào, mặc định không); đổi thiết bị chỉ phát hiện được từ `raw_payloads` | Q9, Q10 |
| 2.3 EWMA | ✅ | ✅ `LOAD.acuteDays` 7, `chronicDays` 28 | ✅ TRIMP ngày tính từ `hr_samples`, `activities.hr_zone_*_seconds` | Q16 |
| 2.4 Hàm Φ | ✅ | — (không có tham số) | — | Test sai số < 1e−7 thuộc #58 |
| 2.5 Làm tròn | ✅ | — | ✅ `scores.value` là `numeric`, lưu số thực | Q4: đã quyết 11/12/2026 |
| 3 Hợp đồng đầu vào | ✅ | — | ⚠️ đủ cột cho Hồi phục, Giấc ngủ, Strain; thiếu `strength_sets`, cân nặng, hồ sơ vùng và `maxHeartRateUsed` (chỉ ở bản thô), giờ báo thức | Q1, Q14 |
| 3.1 Kiểm tra hợp lệ | ✅ | ✅ `VALIDITY`: 180 phút, HRV 10–250, nhịp nghỉ 30–110, nhịp thở 8–30, mẫu 30–230, độ phủ 0,6 (§11 không liệt kê) | ✅ `sleeps.asleep_seconds`, `daily_metrics.hrv_night_avg_ms`, `resting_hr_bpm`, `sleeps.avg_respiration_brpm`, `hr_samples.bpm` (lưu cả mẫu ngoài 30–230, tầng điểm lọc) | Q19 |
| 3.2 Ca biên (mới) | ✅ | ✅ không thêm tham số | ⚠️ xem bảng đối chiếu 3.2.6 trong đặc tả | Q2, Q3, Q8–Q12, Q17–Q19 |
| 4.1 Thành phần Hồi phục | ✅ | ✅ trọng số 0,50 · 0,25 · 0,15 · 0,10; `sleepZ` 85/15; phạt nhịp thở từ 1σ | ✅ | |
| 4.2 Công thức | ✅ | ✅ k 1,0, c 0,25; clamp 1–99 (v1.ts có, §11 không liệt kê) | ✅ | |
| 4.3 Trần an toàn | ✅ | ✅ `RECOVERY.caps` 50 · 50 · 40, nhiệt độ da +1,0 | ❌ nhiệt độ da không có (gói Personal); nhật ký "ốm/mệt" chưa có bảng | Q13, Q14 |
| 4.4 Dải màu | ✅ | ✅ 67 · 34 | ✅ | Q4 |
| 5.1 Nhu cầu ngủ | ✅ | ✅ 510 · 450 · 420; 390–570; bù strain 4/10/44; nợ 0,5 · 0,3 · 0,2 tối đa 60; trừ ngủ trưa 90 | ⚠️ ngủ trưa chỉ có tổng theo ngày lịch (`sleeps.nap_seconds`, `daily_metrics.nap_seconds`) | Q7, Q8, Q17 |
| 5.2 Điểm, dải | ✅ | ✅ 85 · 70 | ✅ | Q4 |
| 5.3 Chỉ số phụ | ✅ | ✅ độ đều 7 đêm, mẫu số 90 phút | ⚠️ không có giờ lên giường, chỉ có `sleep_start` (giờ bắt đầu ngủ) | Q15 |
| 5.4 Giờ nên đi ngủ | ✅ | ✅ 15 phút vào giấc; trung vị giờ dậy 7 ngày | ❌ chưa có chỗ lưu giờ báo thức | Q14 |
| 6.1 Dự trữ nhịp tim | ✅ | ✅ Tanaka 208 − 0,7 × tuổi | ⚠️ `heart-rate-zones` chưa đồng bộ vào bảng chuẩn hoá (luồng BE thêm); plan đã sửa theo §6.1 | Q1: đã quyết 11/12/2026 |
| 6.2 TRIMP | ✅ | ✅ ngưỡng 0,30; 0,64; b 1,92 · 1,67 · 1,80; Δt tối đa 5 phút | ✅ `hr_samples`; dự phòng `activities.hr_zone_1..5_seconds` | |
| 6.3 Thang 0–21 | ✅ | ✅ a 6,5, c 25, trần 21 | ✅ ràng buộc `scores_value_range_check` 0–21 | Q20: đã quyết 11/12/2026 |
| 6.4 Tải cơ bắp | ✅ | ✅ hệ số 0,5 thân trọng | ❌ không có cột `strength_sets`, không có cân nặng | Q14 |
| 6.5 Strain mục tiêu | ✅ | ✅ 4 + 0,12·R, ±1,5; ACWR 1,3 → −2; 0,8 và R ≥ 67 → +1; trần 10 · 8 | — (không lưu ở `scores`) | Q5, Q11 |
| 7 Tải luyện tập | ✅ | ✅ 7 · 28; sàn mãn tính 10 (v1.ts có, §11 không liệt kê); ngưỡng 0,8 · 1,3 · 1,5; đơn điệu 2,0 | ✅ | Q5: đã quyết 11/12/2026; Q16 |
| 8 Vùng nhịp tim | ✅ | ✅ `HR_ZONES` 50–100% | ⚠️ vùng người dùng đặt trên Garmin chỉ có trong `raw_payloads` (`heart-rate-zones`) | Q14 |
| 9 Cảnh báo lệch nền | ✅ | ✅ `ALERTS` trong v1.ts (thêm 11/12/2026, cùng số §9); §11 chưa liệt kê | ✅ đủ cột trừ nhiệt độ da | Q13: đã quyết 11/12/2026 |
| 10 Khuyến nghị | ✅ | — (ngoài phạm vi E3; tham số nước, cà phê, ăn tối có ở §11, chưa có trong v1.ts) | — | Thuộc E4 |
| 11 Bảng tham số | ✅ | ✅ mọi giá trị §11 thuộc phạm vi E3 có trong v1.ts với cùng số. v1.ts có thêm hằng số §11 chưa liệt kê (khung ngày, §3.1, clamp, `sleepZ`, trần §4.3, sàn ACWR); mục Căng thẳng, Năng lượng, Tuổi Kinetiq chưa có trong v1.ts (ngoài phạm vi) | — | Q13 |

Không có giá trị nào của §11 khác với v1.ts. Các mục ❌ là thiếu dữ liệu hoặc thiếu hằng số, không phải
số sai.

## 2. Điểm cần chủ dự án quyết

**Cập nhật 11/12/2026.** Chủ dự án đã quyết Q1, Q2, Q4, Q5, Q12, Q13, Q18, Q20 qua phiên điều phối; mỗi
điểm có dòng "Đã quyết 11/12/2026" kèm câu trả lời. Q6 không còn áp dụng; Q3, Q17 đã cập nhật theo Q2.
Các Q còn lại vẫn theo phương án tạm và chờ chủ dự án xác nhận khi ký.

Mỗi điểm có phương án, ví dụ và đề xuất của PO. Số đo trong ví dụ là số minh hoạ (người dùng mẫu §13:
HRrest 54, HRmax 184, nam), không lấy từ dữ liệu thật.

### Cần quyết trước khi đợt 3 (công thức) chốt

**Q1. Nguồn HRmax.** §6.1 dùng `profile.hr_max` = `heart-rate-zones: maxHeartRateUsed` (HRmax người
dùng đặt trên Garmin). Bảng quyết định của plan ghi "HRmax từ `daily_metrics.max_hr_bpm`", nhưng cột này
là **nhịp cao nhất đo được trong ngày** (`heart-rate-daily: maxHeartRate`), và thêm dự phòng "nhịp cao
nhất 28 ngày" không có trong đặc tả.

- **Phương án A, theo đặc tả.** HRmax = `maxHeartRateUsed` đọc từ `raw_payloads` của
  `heart-rate-zones`; không có thì `208 − 0,7 × tuổi`; không có tuổi thì nhịp cao nhất 28 ngày, kèm cờ
  `default_profile_used`. Ngày nghỉ đi bộ nhịp 97 với HRmax 184: x =
  (97 − 54) / (184 − 54) = 0,33, TRIMP khoảng 0,40 mỗi phút.
- **Phương án B, theo plan.** HRmax = `max_hr_bpm` của ngày. Ngày nghỉ có nhịp cao nhất 118: x =
  (97 − 54) / (118 − 54) = 0,67, TRIMP khoảng 1,56 mỗi phút, gấp gần 4 lần; Strain ngày nghỉ bị đẩy lên
  như ngày tập vừa.

Đề xuất: **A**, dự phòng cuối cùng (không tuổi, không hồ sơ vùng) dùng nhịp cao nhất 28 ngày và ghi vào
changelog khi duyệt. Nếu chọn B thì phải sửa §6.1 và tăng MINOR.

**Đã quyết 11/12/2026.** HRmax lấy từ Garmin `heart-rate-zones` (`maxHeartRateUsed`, `restingHeartRateUsed`, `zone1..5Floor`) theo §6.1; một luồng BE thêm đồng bộ endpoint này và bảng lưu. Thiếu thì `208 − 0,7 × tuổi`, thiếu cả tuổi thì nhịp cao nhất 28 ngày kèm cờ `default_profile_used`. Không dùng `daily_metrics.max_hr_bpm`. Đã ghi vào §3, §6.1 và bảng quyết định của plan.

**Q2. Ca đêm và khung 03:00–14:00.** Mục 3.2.3 áp đúng §2.1: giấc 08:00–15:30 không phải giấc ngủ chính.

- **Phương án A, giữ v1.** Ngày 15/12/2026 ngủ 08:00–15:30 → không có Hồi phục, không có Giấc ngủ, hiện
  "Thiếu HRV đêm qua" và "Chưa có giấc ngủ chính đêm qua"; người làm ca đêm cố định gần như không bao giờ
  có hai điểm này.
- **Phương án B, theo giấc Garmin chọn.** Bỏ điều kiện khung giờ, giấc Garmin chọn luôn là giấc ngủ
  chính: ngày 15/12 có Giấc ngủ 420 / 450 = 93% và Hồi phục nếu có HRV; ngày sinh lý 15/12 bắt đầu
  15:30. Đổi §2.1, tăng `algo_version` lên 1.2.0.

Đề xuất: **A** cho E3 (gia đình hiện không có người làm ca), mở lại khi có người dùng ca đêm.

**Đã quyết 11/12/2026.** Nguyên văn chủ dự án: "không có làm ca đêm nhé, nên giấc ngủ chính là theo garmin thôi". Giấc ngủ chính của ngày D là dòng `sleeps` Garmin chọn, gắn vào ngày dậy D ở bất kỳ giờ nào; bỏ điều kiện khung 03:00–14:00; mốc 04:00 chỉ dùng khi không có dòng `sleeps`. Không tăng `algo_version` vì chưa có điểm nào được lưu. Đã sửa §2.1, §3.2 (quy tắc 1–2, 3.2.2, 3.2.3, 3.2.4, 3.2.6).

**Q4. Dải màu theo số thực hay số hiển thị.** §2.5 nói chỉ làm tròn khi hiển thị. Hồi phục 66,6 hiển thị
**67%** nhưng theo số thực là dải **vàng** (xanh từ 67); Giấc ngủ 84,6 hiển thị **85%** nhưng dải **Đủ**.
Hợp đồng `packages/contracts/src/today.ts` dùng số nguyên (`score100` là `int`, nên 67 → xanh), còn
`packages/contracts/src/scores.ts` dùng số thực: hai màn có thể tô khác màu cho cùng một ngày.

- **Phương án A, số thực.** Vòng điểm ghi "67%" màu vàng, nhãn "Vàng".
- **Phương án B, số đã làm tròn.** Vòng điểm ghi "67%" màu xanh, nhãn "Xanh"; số thực vẫn lưu ở `scores`.

Đề xuất: **B**, để người dùng không thấy "67% màu vàng". Luồng thiết kế (#59) đã tạm chọn B; đặc tả
§2.5 đã ghi quy tắc này dưới dạng bổ sung PATCH, đánh dấu "chờ chủ dự án duyệt" (ví dụ Hồi phục 66,5 hiện
67% và vào dải xanh). Chọn A thì xoá đoạn bổ sung đó và sửa `today.ts` để không làm tròn trước khi xếp
dải.

**Đã quyết 11/12/2026.** Duyệt phương án B: dải xếp trên giá trị đã làm tròn (Hồi phục 66,5 hiện 67% và vào dải xanh). §2.5 ghi "duyệt 11/12/2026".

**Q5. Biên ACWR ở §7.** Bảng ghi "0,8–1,3 Tối ưu" và "1,3–1,5 Cao" nên 1,3 và 1,5 thuộc hai dòng. §6.5
dùng "ACWR > 1,3 → −2", tức 1,3 vẫn là Tối ưu. Đề xuất chốt: `< 0,8` Tải đang giảm, `0,8 ≤ ACWR ≤ 1,3`
Tối ưu, `1,3 < ACWR ≤ 1,5` Cao, `> 1,5` Tăng quá nhanh. Ví dụ ACWR 1,30 → "Tối ưu", 1,50 → "Cao", 1,51
→ "Tăng quá nhanh". `LOAD.bands` của v1.ts (`optimalMax 1.3`, `highMax 1.5`) khớp nếu hiểu là cận trên
có tính.

**Đã quyết 11/12/2026.** Duyệt: Đang giảm < 0,8; Tối ưu 0,8 ≤ ACWR ≤ 1,3; Cao 1,3 < ACWR ≤ 1,5; Tăng quá nhanh > 1,5. Đã ghi vào bảng §7.

**Q12. Cửa sổ Strain ngày.** §2.1 nói Strain ngày D tính "từ lúc thức dậy ngày D tới lúc ngủ đêm đó";
`physiologicalDayWindow` trả `[dậy D, dậy D + 1)`, gồm cả giấc ngủ đêm, và #63 sẽ dùng khoảng này.

- **Phương án A, cắt ở giờ ngủ (theo đặc tả).** Đêm sốt, nhịp lúc ngủ 95 trong 6 giờ: x = 0,315, không
  cộng vì nằm ngoài cửa sổ. Độ phủ đeo tính trên đúng "giờ thức".
- **Phương án B, giữ cửa sổ của hàm.** Cùng đêm sốt: khoảng 0,37 TRIMP mỗi phút × 360 phút ≈ 133 TRIMP,
  Strain ngày tăng khoảng 4–7 điểm (tuỳ tải ban ngày) dù người dùng nằm nghỉ.

Đề xuất: **A**; BE (#63) lọc bỏ mẫu trong giấc ngủ chính đêm D → D + 1 trước khi tính TRIMP. Ngày không
có giấc ngủ chính kế tiếp thì cửa sổ tới 04:00 như hàm.

**Đã quyết 11/12/2026.** Phương án A: Strain ngày D cắt ở giờ đi ngủ đêm D, tức `sleep_start` của dòng `sleeps` ngày D + 1; không có thì 04:00 ngày D + 1. Đã ghi vào §2.1 và quy tắc 4 của §3.2.

**Q13. Ngưỡng §9 chưa có trong §11 và v1.ts.** Trần Hồi phục 40 (`illness_signs`) nằm trong phạm vi E3
nhưng các ngưỡng `z_hrv ≤ −1,0`, `rhr ≥ μ + max(2σ, 5)`, `resp ≥ μ + 1,5`, `skin_temp ≥ +0,5`, chuỗi
3/2 ngày chỉ có trong văn bản §9. Đề xuất: luồng #58 thêm hằng số `ALERTS` vào v1.ts (chỉ thêm, cùng
số), và bảng §11 thêm các dòng này ở lần PATCH tài liệu sau khi duyệt. Không đổi kết quả.

**Đã quyết 11/12/2026.** Thêm hằng `ALERTS` vào `packages/scoring/src/params/v1.ts`, giữ nguyên số theo §9 (chỉ thêm).

**Q20. Ranh giới mức Strain.** Bảng §6.3 chỉ có giá trị mẫu (3,1 Ít vận động, 7,1 Nhẹ, 11,1 Vừa, 15,6
Cao, 20,9 Rất cao), không có ranh giới, nên Strain 9,8 của buổi chạy ở §13 chưa biết là "Nhẹ" hay
"Vừa". Luồng thiết kế (#59) đã tạm chọn và đặc tả §6.3 đã ghi dưới dạng bổ sung PATCH, đánh dấu "chờ chủ
dự án duyệt":

- **Phương án A, theo luồng thiết kế.** Ít vận động < 6, Nhẹ 6–< 10, Vừa 10–< 14, Cao 14–< 18, Rất cao
  ≥ 18, xét trên số đã làm tròn một chữ số. Buổi chạy 9,8 → "Nhẹ"; Strain ngày 11,0 → "Vừa"; 5,96 hiện
  6,0 → "Nhẹ". Khớp năm giá trị mẫu và chỉ tiêu "ngày ít vận động 2–6" ở §12.3.
- **Phương án B, ranh giới ở điểm giữa hai giá trị mẫu.** Ít vận động < 5,1, Nhẹ 5,1–< 9,1, Vừa 9,1–<
  13,35, Cao 13,35–< 18,25, Rất cao ≥ 18,25. Buổi chạy 9,8 → "Vừa". Số lẻ, khó nhớ.

Đề xuất: **A**. Chọn B thì sửa bảng bổ sung ở §6.3 và `score-bands.ts` của #59.

**Đã quyết 11/12/2026.** Duyệt phương án A: Ít vận động < 6, Nhẹ 6–< 10, Vừa 10–< 14, Cao 14–< 18, Rất cao ≥ 18, xét trên số đã làm tròn. §6.3 ghi "duyệt 11/12/2026".

### Có thể quyết sau, đặc tả đã ghi phương án tạm

**Q3. Đi xa.** Mục 3.2.4 giữ giờ Việt Nam. Ví dụ chuyến San Francisco 18–24/12/2026: mọi đêm ngủ
23:00–07:00 giờ địa phương là 14:00–22:00 giờ Việt Nam, nên 7 ngày không có Hồi phục và Giấc ngủ.
Phương án B: gắn ngày theo giờ địa phương của Garmin (`sleepStartTimestampLocal`), thêm nhãn "Đang ở
múi giờ khác"; đổi §2.1, MINOR. Đề xuất giữ A cho v1.

**Cập nhật theo Q2 (11/12/2026):** vì giấc ngủ chính không còn cần kết thúc trong 03:00–14:00, chuyến San Francisco vẫn có Hồi phục và Giấc ngủ; hạn chế còn lại là ngày Việt Nam có thể thiếu giấc ngủ chính khi giờ dậy vượt nửa đêm (ví dụ Honolulu, §3.2.4). Vẫn chờ chủ dự án chọn giữ giờ Việt Nam (đề xuất) hay theo giờ địa phương.

**Q6. Biên khung 03:00–14:00.** Giấc kết thúc đúng 14:00:00 có là giấc ngủ chính không? Đề xuất: có (hai
đầu đều tính), giấc kết thúc 14:00:01 thì không. Kịch bản MT-54-07 dùng cách hiểu này.

**Không còn áp dụng (11/12/2026):** Q2 bỏ khung 03:00–14:00 nên không còn biên cần chốt.

**Q7. Trẻ dưới 14 tuổi.** §5.1 chỉ có nền 14–17, 18–64, ≥ 65; v1.ts xếp mọi tuổi ≤ 17 vào 510 phút. Bé
10 tuổi nhận nền 510 phút (8g30p) trong khi khuyến nghị cho 6–13 tuổi là 9–11 giờ, và trần chỉnh tay 570
phút không đủ. Đề xuất: E3 giữ 510 và ghi rõ "chưa hỗ trợ dưới 14 tuổi"; mở rộng ở MINOR sau.

**Q8. Nợ ngủ khi có đêm thiếu dữ liệu.** Ba đêm trước: thiếu 55 phút, không đeo, thiếu 20 phút.
Phương án tạm: đêm không đeo có `t = 0`, nợ = 0,5 × 55 + 0,3 × 0 + 0,2 × 20 = 31,5 phút. Phương án khác:
bỏ đêm đó, lấy ba đêm có dữ liệu gần nhất. Đề xuất `t = 0` (không phạt vì thiếu dữ liệu).

**Q9. "Ngày không hợp lệ" trong nền.** Mục 3.2.1 hiểu theo từng chỉ số: đêm giấc ngủ < 180 phút không vào
nền HRV và nhịp thở, nhịp nghỉ vẫn vào nếu 30–110. Cần xác nhận (cách khác: bỏ cả ngày khỏi mọi nền).

**Q10. `HRrest` ngày đầu sau đổi thiết bị.** Mục 3.2.5 dùng trung vị nhịp nghỉ từ đêm vừa kết thúc sáng
D. Nếu đêm đó thiếu nhịp nghỉ thì chưa có quy tắc; đề xuất dùng tạm nền 28 ngày cũ cho riêng `HRrest`
tới khi có đêm đầu tiên.

**Q11. Strain mục tiêu khi không có Hồi phục.** Mục 3.2.1 chọn không hiện. Cách khác: dùng tâm với
Recovery 50 (khoảng 8,5–11,5). Đề xuất giữ không hiện.

**Q14. Dữ liệu chưa chuẩn hoá.** Cần đồng ý các khoảng trống cho E3: tải cơ bắp trả 0 kg vì chưa có
`strength_sets` (đã ghi trong phase 3); bài không tạ cần cân nặng (chưa có); hồ sơ vùng và
`maxHeartRateUsed` đọc từ `raw_payloads`; giờ báo thức chưa có nên §5.4 luôn dùng trung vị giờ dậy 7
ngày; nhật ký "ốm/mệt" nhận cờ đầu vào mặc định không.

**Q15. Hiệu quả ngủ.** §5.3 chia cho "giờ dậy − giờ lên giường", nhưng `sleeps.sleep_start` là giờ bắt
đầu ngủ do Garmin chốt. Ví dụ lên giường 22:30, Garmin ghi ngủ 23:00–06:30 (450 phút), ngủ thực 420:
hiệu quả theo dữ liệu = 93%, theo nghĩa đặc tả (từ 22:30) = 88%. Đề xuất: ghi rõ ở §5.3 là "giờ bắt đầu
ngủ" (PATCH).

**Q16. Khởi tạo EWMA.** "Trung bình các ngày có dữ liệu đầu tiên" chưa nói bao nhiêu ngày, và ngày không
đeo cả ngày (đầu vào Strain `none`) là `x = 0` hay thiếu. Đề xuất: khởi tạo bằng trung bình N ngày đầu
có dữ liệu (7 cho cấp tính, 28 cho mãn tính, ít hơn thì lấy số ngày đang có); ngày `none` là `x = 0`.

**Q17. "Đoạn dài nhất" ở §2.1.** Kinetiq chỉ có giấc ngủ chính Garmin chọn và tổng ngủ trưa, nên không
xét được "dài nhất" (hạn chế ghi ở 3.2.2). Giấc trưa bắt đầu từ 00:00 tới giờ dậy thuộc ngày lịch mới
nhưng thuộc ngày sinh lý cũ, nên bị trừ chậm một đêm. Đề xuất chấp nhận ở v1.

**Một phần không còn áp dụng (11/12/2026):** theo Q2, §2.1 không còn nói "đoạn dài nhất"; giấc ngủ chính là giấc Garmin chọn. Phần giấc trưa bắt đầu từ 00:00 tới giờ dậy vẫn bị trừ chậm một đêm.

**Q18. Nhãn và cờ mới.** Mục 3.2 dùng nhãn "Chưa có giấc ngủ chính đêm qua" (Giấc ngủ) và dòng "Vì sao"
"Đã đổi thiết bị ngày 15/01/2027, Kinetiq học lại nền từ ngày này". `ScoreFlag` trong
`packages/scoring/src/types.ts` chưa có cờ cho hai trường hợp này, và trạng thái của #56 chỉ có ba lý do.
Cần chủ dự án duyệt câu chữ; phiên điều phối thêm cờ (chỉ thêm) và báo luồng DS.

**Đã quyết 11/12/2026.** Duyệt câu chữ. Thêm hai cờ `no_main_sleep` ("Chưa có giấc ngủ chính đêm qua") và `device_changed` vào `ScoreFlag` (`packages/scoring/src/types.ts`) và `ScoreFlagSchema` (`packages/contracts/src/scores.ts`), kèm lời hiển thị trong `SCORE_FLAG_LABELS` của `apps/web/src/lib/scores/explain.ts`.

**Q19. Nhãn khi giấc ngủ chính < 180 phút.** Theo §3.1, Hồi phục hiện "Thiếu HRV đêm qua" và "Vì sao"
ghi "Giấc ngủ chính 2g40p, dưới 3 giờ nên chưa tính Hồi phục". Cách khác: nhãn riêng "Ngủ dưới 3 giờ".
Đề xuất giữ nhãn §3.1 để khớp ba lý do của #56.

## 3. Kết luận

- Tham số §11 và `params/v1.ts` khớp hoàn toàn cho phạm vi E3.
- Chủ dự án đã quyết Q1, Q2, Q4, Q5, Q12, Q13, Q18, Q20 ngày 11/12/2026 và đặc tả đã cập nhật (changelog
  §14). Đặc tả §2–§11 đủ để cài đặt; các Q còn lại có phương án tạm, chủ dự án xác nhận khi ký. Các Q còn lại đã có phương án
  tạm trong mục 3.2 hoặc trong checklist này.
- Kịch bản kiểm tra: [manual-tests/53-54-spec-review.md](../manual-tests/53-54-spec-review.md).

## 4. Ký duyệt

Chủ dự án đánh dấu lựa chọn cho từng Q (ghi "theo đề xuất" nếu đồng ý toàn bộ), rồi ký. Mọi thay đổi sau
khi ký theo quy trình §12.

| Q | Lựa chọn |
|---|---|
| Q1 | Đã quyết 11/12/2026: `heart-rate-zones`, dự phòng tuổi rồi nhịp cao nhất 28 ngày |
| Q2 | Đã quyết 11/12/2026: theo giấc Garmin chọn, bỏ khung 03:00–14:00 |
| Q4 | Đã quyết 11/12/2026: B, dải theo số đã làm tròn |
| Q5 | Đã quyết 11/12/2026: biên như đề xuất |
| Q12 | Đã quyết 11/12/2026: A, cắt ở `sleep_start` ngày D + 1 |
| Q13 | Đã quyết 11/12/2026: thêm `ALERTS` |
| Q20 | Đã quyết 11/12/2026: A |
| Q18 | Đã quyết 11/12/2026: thêm `no_main_sleep`, `device_changed` |
| Còn lại | |

## Câu hỏi phát sinh khi cài đặt (11/12/2026)

Các luồng công thức đã chọn phương án tạm dưới đây và code đang chạy theo đó. Ký duyệt là đồng ý với
phương án tạm, trừ mục bạn ghi khác.

| Mã | Câu hỏi | Phương án tạm đang chạy | Ví dụ |
|---|---|---|---|
| Q21 | Nhiệt độ da không có trong gói Personal: bỏ hẳn dấu hiệu `temp_high` và trần 50 | Bỏ; "≥ 2 trong 4 dấu hiệu" thành "≥ 2 trong 3" | HRV thấp 3 ngày và nhịp nghỉ cao 3 ngày → trần Hồi phục 40 |
| Q22 | z nhịp thở kẹp ±3 trước khi trừ 1σ (§4.1 không kẹp) | Kẹp, nên z_rr trong [−2; 0] | Nhịp thở cao hơn nền 5σ → z_rr = −2 thay vì −4 |
| Q23 | Trần Strain mục tiêu 8 (ốm/mệt) làm khoảng co về một điểm | Kẹp cả tâm lẫn hai cận vào trần | Recovery 80 kèm nhật ký ốm → khoảng 8,0–8,0; đề xuất khác: 5,0–8,0 |
| Q24 | Trần 10 của dải đỏ không bao giờ chạm vì Recovery < 34 cho cận trên tối đa 9,5 | Giữ như đặc tả | Recovery 33 → khoảng 6,5–9,5 |
| Q25 | Độ đơn điệu dùng độ lệch chuẩn chia 7 hay chia 6 | Chia 7 (tổng thể) | Đổi sang chia 6 làm giá trị giảm khoảng 7,4% |
| Q26 | Buổi tập không có mẫu nhịp tim trong một ngày có mẫu | TRIMP buổi đó 0; dự phòng theo vùng chỉ áp khi cả ngày không có mẫu | Quên đeo khi bơi 40 phút → Strain buổi bơi 0,0 |
| Q27 | Mồi EWMA | N ngày đầu dùng trung bình cộng dồn, từ ngày N+1 dùng công thức truy hồi | Ngày 3 của EWMA_7 = trung bình 3 ngày đầu |
| Q28 | Chỉ số thiếu (null) | Gắn cờ bỏ thành phần như khi ngoài khoảng | Đêm không có nhịp thở → `respiration_component_skipped` |
| Q29 | Tuổi tính bằng năm của ngày D trừ năm sinh (hồ sơ chỉ có năm) | Như vậy | Sinh 1988, ngày 11/12/2026 → 38 tuổi |
| Q30 | Hiệu quả ngủ có thể vượt 100% khi Garmin ghi ngủ thực dài hơn khoảng ngủ | Không kẹp | — |
| Q31 | Cân nặng chưa có nguồn, hiệp không tạ bị bỏ khỏi tải cơ bắp | Bỏ, gắn cờ `bodyweight_sets_skipped` | 3 hiệp hít đất 15 lần → không tính |

Người duyệt: ____ · Ngày: ____
