---
title: "E8 F8.3 + F8.4: khuyến nghị theo khung giờ, kê bài tập, lọc an toàn, tác động thói quen, tổng kết tuần"
description: "Màn Hôm nay đổi khuyến nghị theo ba khung giờ (sáng 07:00, bài tập 16:00, tổng kết 21:00); kê bài tập có khoảng nhịp tim hoặc thang gắng sức; lọc an toàn theo agent_profiles; tác động thói quen trong Nhật ký; tổng kết tuần Chủ nhật."
status: completed
priority: P1
effort: "10–12 ngày công, chạy song song còn khoảng 4 ngày"
branch: feat/e8-recommendations
issue: 138
tags: [database, backend, worker, scoring, ai, frontend, design]
blockedBy: []
blocks: []
created: 2026-12-15
---

# E8: Khuyến nghị theo khung giờ và tác động thói quen

Epic [thientrinhcoder/Kinetiq#138](https://github.com/thientrinhcoder/Kinetiq/issues/138), chỉ hai feature:
F8.3 [#151](https://github.com/thientrinhcoder/Kinetiq/issues/151) (story #152–#156) và
F8.4 [#157](https://github.com/thientrinhcoder/Kinetiq/issues/157) (story #158–#162).
Nguồn quyết định trước: [phase-05 kế hoạch gốc](../261114-1052-family-health-tracker/phase-05-ai-coach-and-recommendations.md),
[backlog mục E8](../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md),
[Spec công thức](../../docs/health-metrics-formula-spec.md) §6.5, §8, §9, §10.1–10.7,
[plan E6](../261214-1806-109-e6-daily-journal/plan.md) (nhật ký, quy tắc 13: nhật ký ngày D gắn với sáng D + 1),
[plan Hôm nay 13/12](../261213-1031-today-layout-and-recommendations/plan.md).

## Hợp đồng brainstorm (15/12/2026)

- **Outcome:**
  - Màn Hôm nay hiện khuyến nghị theo khung giờ Việt Nam:
    - **Buổi sáng 07:00–15:59:** đủ sáu phần, Hoạt động và Dinh dưỡng đứng đầu, dựa trên chỉ số sau khi ngủ.
    - **Bài tập 16:00–20:59:** chỉ phần tập luyện, có trừ Strain đã đạt từ sáng.
    - **Tổng kết 21:00–06:59 sáng hôm sau:** tổng kết sức khoẻ trong ngày từ các hoạt động. Trước 07:00 vẫn hiện tổng kết của hôm qua.
  - Kê bài tập gồm loại bài, thời lượng, khoảng nhịp tim (hoặc thang gắng sức khi có thuốc ảnh hưởng nhịp tim) và Strain mục tiêu.
  - Có lớp lọc an toàn theo `agent_profiles`.
  - Nhật ký có màn tác động thói quen.
  - Tổng kết tuần được lưu mỗi Chủ nhật và hiện trong app.
  - Có hàm dựng chữ tin Telegram, nhưng chưa gửi.
- **Ràng buộc:**
  - Mọi số do công thức tính. Mô hình chỉ viết lời, và bản có số lạ bị loại.
  - Claude API là tuỳ chọn; thiếu `ANTHROPIC_API_KEY` thì dùng bản luật. Trước khi viết code gọi Claude phải đọc skill `claude-api`.
  - Không gợi ý calo, thực đơn, thực phẩm bổ sung hay liều (Spec §10.5 giữ nguyên, chủ dự án xác nhận 15/12).
  - RLS cho mọi bảng mới. Sao lưu DB trước migration. Kiểm thử bằng dữ liệu Garmin thật ở DB `kinetiq` (không mock).
  - Giờ Asia/Ho_Chi_Minh. Không đổi hợp đồng API đang có: trường `recommendation` của Today giữ nguyên, phần mới nằm ở trường `advice`.
- **Ngoài phạm vi:**
  - F8.1 phần mục tiêu, xưng hô, ghi nhớ, hội thoại.
  - F8.2 trò chuyện. F8.5 trần sử dụng và bộ kiểm thử 30 câu.
  - Gửi Telegram thật (E7).
  - Bảng `habit_impacts` lưu sẵn: tính khi đọc là đủ.
- **Tiêu chí nghiệm thu:** xem mục cuối.
- **Đánh đổi:**
  - *Bản sáng lưu bảng, hai bản sau tính khi đọc.*
    - Giả định: bản sáng phải cố định để tin Telegram và thẻ khớp nhau, còn bản 16:00 và 21:00 cần Strain mới nhất.
    - Hỏng khi: worker không chạy buổi sáng. Khi đó API tính bản luật khi đọc với cùng `facts`, nên vẫn khớp với chữ dựng bằng luật.
  - *Tác động thói quen tính khi đọc, không lưu bảng.*
    - Giả định: 90 ngày × ≤ 60 mục × 2.000 lần bootstrap chạy dưới 300 ms.
    - Hỏng khi: danh mục rất lớn. Khi đó mới thêm cache.
- **Hướng tốt hơn:** không có. Hướng được chọn bám kiến trúc gốc (`recommendations` lưu ảnh chụp đầu vào, `daily-recommendation`
  dựa trên `facts`); chỉ khác ở chỗ bỏ bảng `habit_impacts` (bằng chứng: `journal_entries_user_item_date_idx` đủ cho truy vấn 90 ngày).

## Quyết định PO (thay cho #152 và #158, cần chủ dự án duyệt trên plan này)

### A. Hồ sơ an toàn `agent_profiles` (#152)

Bảng mới, mỗi người một dòng, RLS như mọi bảng sức khoẻ. Chỉ có các trường an toàn. F8.1 sau này thêm mục tiêu, xưng hô.

| Trường | Kiểu | Giá trị |
|---|---|---|
| `hr_medication` | text | `none`, `beta_blocker`, `other_rate_control` (vd. Bisoprolol, Metoprolol, Diltiazem, Verapamil, Ivabradine), `unspecified` |
| `conditions` | text[] | `cardiovascular` (bệnh tim mạch), `hypertension` (tăng huyết áp), `diabetes` (tiểu đường), `asthma` (hen, COPD), `other` |
| `injuries` | jsonb | `[{ area, note }]`; `area` ∈ `knee` (đầu gối), `ankle` (cổ chân), `lower_back` (lưng dưới), `shoulder` (vai), `wrist` (cổ tay), `other`; `note` ≤ 80 ký tự |
| `pregnant` | boolean | mặc định `false`; chỉ cho sửa khi `profiles.sex ≠ 'male'` |

Tuổi dưới 18 tính từ `profiles.birth_year`, không phải trường riêng. Bảng quy tắc dưới đây áp theo thứ tự ưu tiên §10.1 mục 3, sau
"khuyên đi khám" và "ốm". Khi nhiều quy tắc cùng áp, lấy giới hạn chặt nhất.

| Mã quy tắc | Khi | Quy tắc | Ví dụ câu |
|---|---|---|---|
| `hr_medication` | `hr_medication ∈ {beta_blocker, other_rate_control, unspecified}` | Bỏ khoảng nhịp/phút, dùng thang gắng sức RPE 0–10 (Borg CR10): vùng 1 → RPE 2–3, vùng 2 → 3–4, vùng 3 → 5–6, vùng 4 → 7–8, vùng 5 → 9. Kèm "nói chuyện được thành câu" cho RPE ≤ 4. | `Đạp xe 40 phút ở mức gắng sức 3–4/10 (vẫn nói chuyện được thành câu)` |
| `condition_cardio` | `conditions` có `cardiovascular` hoặc `hypertension` | Không vùng 4–5. Trần vùng 3 (RPE ≤ 6). Strain mục tiêu trần 12. Thêm dòng "hỏi bác sĩ trước khi tăng cường độ". | `Hôm nay giữ vùng 3 trở xuống; hỏi bác sĩ trước khi tăng cường độ` |
| `condition_diabetes` | có `diabetes` | Giữ kê bài như bình thường. Thêm dòng dinh dưỡng "mang theo đồ ăn có đường nhanh khi tập trên 45 phút" (không nêu liều). | `Mang theo đồ ăn có đường nhanh khi tập trên 45 phút` |
| `condition_asthma` | có `asthma` | Không vùng 5. Thêm "khởi động 10–15 phút". | `Khởi động 10–15 phút trước khi tăng nhịp` |
| `pregnancy` | `pregnant = true` | Trần vùng 3 hoặc RPE ≤ 6. Strain mục tiêu trần 10. Không gợi ý sức mạnh nặng. Không áp mục tiêu phút cường độ tuần (chỉ báo phần thiếu). | `Đi bộ nhanh 30 phút, mức gắng sức 4–5/10` |
| `under_18` | tuổi < 18 | Không nêu Strain mục tiêu bằng số. Không sức mạnh nặng. Giấc ngủ dùng nhu cầu theo tuổi đã có. Câu chữ không nói về giảm cân. | `Chơi thể thao 45–60 phút vừa sức` |
| `injury_<area>` | mỗi chấn thương | Đổi môn có tải lên vùng đó: `knee`/`ankle` → chạy, nhảy, bóng thành đạp xe, bơi; `lower_back` → không sức mạnh nặng; `shoulder`/`wrist` → không bơi, không sức mạnh phần trên. Luôn thêm "dừng nếu đau tăng". | `Đầu gối phải đang đau: đổi chạy bộ thành đạp xe 40 phút; dừng nếu đau tăng` |

Cảnh báo cứng trong lớp lọc: lời khuyên không bao giờ chứa tên thuốc, liều, chẩn đoán. Danh mục bệnh nền trên cần người có
chuyên môn y tế duyệt trước khi phát hành cho người ngoài gia đình (ghi trong Spec, giống #119).

### B. Tác động thói quen (#158), bổ sung Spec §10.7

1. **Thói quen được xét:**
   - Mục nhật ký đang bật, không riêng tư (`is_private = false`), kiểu `check`, `dose` hoặc `quantity`. Có entry nghĩa là "có".
   - Bỏ `sick` (là trạng thái, đã vào điểm trực tiếp). Bỏ `scale`, `note`.
   - Mục riêng tư không bao giờ vào phân tích, khuyến nghị hay tổng kết.
2. **"Không":** chỉ tính ngày `journal_days.status = 'filled'` mà không có entry của mục đó. Ngày `skipped` hoặc chưa ghi thì không vào nhóm nào.
3. **Kết quả theo mục,** mỗi chỉ số (Hồi phục, HRV, Giấc ngủ) một trạng thái:
   - `insufficient`: chưa đủ 5 mẫu mỗi nhóm. Trả `withCount`, `withoutCount`, không trả Δ. UI hiện `3/5 lần`.
   - `unclear`: đủ mẫu nhưng khoảng tin cậy chứa 0 hoặc |Δ| dưới ngưỡng. Không trả Δ. UI hiện `Chưa thấy liên quan rõ`.
   - `clear`: trả Δ, khoảng tin cậy 95%, số mẫu. UI hiện `HRV sáng hôm sau thấp hơn 9 ms (7 lần có, 21 lần không)`.
4. **Câu chữ:**
   - Luôn dùng "liên quan tới", "đi kèm", "thấp hơn/cao hơn trung bình".
   - Cấm "gây ra", "làm cho", "do", "vì", "khiến". Có test quét chuỗi cấm.
5. **Khuyến nghị và tổng kết tuần:** chỉ dùng `clear`. Tối đa 2 thói quen, xếp theo |Δ| chuẩn hoá theo ngưỡng.

### C. Khung giờ (yêu cầu chủ dự án 15/12/2026), Spec §10.8 mới

| Khung | Giờ VN (ngày đang xem là hôm nay) | Nội dung |
|---|---|---|
| `morning` | 07:00–15:59 | Sáu phần theo thứ tự Hoạt động, Dinh dưỡng và nước, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen. Lý do dẫn Giấc ngủ, Hồi phục, HRV đêm qua. Đọc bản đã lưu trong `recommendations`; chưa có thì tính bằng luật. |
| `training` | 16:00–20:59 | Chỉ phần tập luyện: Strain đã đạt so với mục tiêu, còn thiếu thì kê buổi (loại, thời lượng, nhịp hoặc RPE); đã đạt thì `Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút`. |
| `evening` | 21:00–23:59, và 00:00–06:59 hiện của hôm qua | Tổng kết: Strain so với mục tiêu, bước, phút cường độ tuần, Căng thẳng trung bình, Năng lượng hiện tại, hoạt động trong ngày, nhật ký (đã ghi chưa), giờ nên đi ngủ tối nay. |

- Ngày đã qua luôn hiện `evening`.
- Màn Hôm nay mặc định hiện khung hiện tại. Có thể xem lại khung đã qua trong ngày, khung chưa tới bị khoá.
- API nhận `window` tuỳ chọn; khung chưa tới trả 400.
- Dinh dưỡng buổi sáng gồm hai thứ:
  - Nước theo §10.5.
  - Giờ ăn quanh buổi tập: `Ăn bữa có tinh bột và đạm 1–2 giờ trước buổi tập`, `Bữa có đạm trong 1 giờ sau tập`.
  - Ngày dải đỏ hoặc ốm thì thay bằng `Ưu tiên bữa sáng đủ đạm, uống đủ nước`.
  - Không số calo.

### D. Tổng kết tuần và cảnh báo chủ động (#162)

- `notification_prefs.weekly_summary_time` mặc định `21:00`, chạy Chủ nhật.
- Worker lưu `weekly_summaries` theo khoá `(user_id, week_start)`, chạy lại không tạo dòng trùng. Nội dung gồm:
  - trung bình Hồi phục, Giấc ngủ, HRV so với tuần trước;
  - tổng Strain, phút cường độ so với mục tiêu;
  - số ngày ghi nhật ký;
  - ≤ 2 thói quen `clear`;
  - cảnh báo §9 xuất hiện trong tuần.
- **Cảnh báo chủ động:**
  - Mỗi sáng sau khi sinh khuyến nghị, nếu có mã "khuyên đi khám" (`rhr_very_high`, `spo2_low`) hoặc dấu hiệu ốm, lưu một dòng `proactive_alerts`. Khoá `(user_id, date, code)`, không trùng.
  - Hiện ở đầu thẻ khuyến nghị và có `messageText` dựng sẵn cho Telegram.
  - Thêm hai mã §9 còn thiếu, `rhr_very_high` và `spo2_low`. `temp_high` chỉ thêm khi có cột nhiệt độ da; nếu không có thì ghi `skipped`.

## Phases và luồng song song

Nhánh tích hợp `feat/e8-recommendations` cắt từ `origin/main`. Mỗi luồng một worktree ở `.worktrees/<luồng>` của worktree
điều phối, DB thử riêng `kinetiq_e8_<luồng>` trên `kinetiq-postgres:5433`, cổng API/web theo dải ghi trong phase. Chỉ commit
cục bộ, không push, không PR khi chủ dự án chưa cho phép.

| # | Phase | Ticket | Vai trò, skill | Nhánh | Phụ thuộc | Đợt | Status |
|---|---|---|---|---|---|---|---|
| 1 | [Spec, hợp đồng, migration](./phase-01-spec-contracts-db.md) | #152, #158 (ghi quyết định), nền cho mọi story | BE `ak:backend-development` + `ak:databases` | `feat/e8-recommendations` | — | 1 | Completed |
| 2 | [Thiết kế](./phase-02-design.md) | #153, #160 | DS `ak:frontend-design` + `ak:design` | `feat/e8-design` | 1 | 2 | Completed |
| 3 | [Kê bài tập và lọc an toàn](./phase-03-prescription-safety.md) | #154 | BE `ak:backend-development` | `feat/e8-prescription` | 1 | 2 | Completed |
| 4 | [Tác động thói quen](./phase-04-habit-impact.md) | #159 | BE `ak:backend-development` | `feat/e8-habit-impact` | 1 | 2 | Completed |
| 5 | [Khuyến nghị theo khung giờ, sinh buổi sáng, hồ sơ an toàn API](./phase-05-daily-advice.md) | #155 | BE `ak:backend-development` | `feat/e8-daily-advice` | 1, 3, 4 | 3 | Completed |
| 6 | [Tổng kết tuần và cảnh báo chủ động](./phase-06-weekly-summary.md) | #162 | BE `ak:backend-development` | `feat/e8-weekly-summary` | 1, 4 | 3 | Completed |
| 7 | [Thẻ khuyến nghị Hôm nay và hồ sơ an toàn](./phase-07-today-advice-web.md) | #156 | FE `ak:frontend-development` | `feat/e8-today-web` | 2, 5 | 4 | Completed |
| 8 | [Màn tác động thói quen và tổng kết tuần](./phase-08-habit-impact-web.md) | #161 | FE `ak:frontend-development` | `feat/e8-habit-web` | 2, 4, 6 | 4 | Completed |
| 9 | [Hợp nhất, manual test, evidence, rà soát](./phase-09-verify-and-evidence.md) | tất cả | QA `ak:test` + `ak:web-testing` | `feat/e8-recommendations` | 2–8 | 5 | Completed (2 ca UI hoãn) |

Phase 1 chạy một mình vì nó giữ migration 0023, hợp đồng và Spec. Đợt 2 chạy 2, 3, 4 song song. Đợt 3 chạy 5, 6 song song.
Đợt 4 chạy 7, 8 song song. Giữa các đợt, điều phối gộp nhánh vào `feat/e8-recommendations` và chạy cổng CI. Mỗi phase chỉ
sửa file trong danh sách của nó.

## Cách làm từng phase (test case trước, theo `/ak:cook --tdd`)

1. Viết test case trước bằng `it.todo("…")` tiếng Việt trong file `*.test.ts` cạnh code, gồm ca thường, biên và lỗi. Viết luôn
   kịch bản manual test mang mã `MT-E8-…` trong phase file. Không bắt buộc hiện thực unit test; test đang có phải vẫn qua.
2. Hiện thực đến khi đạt tiêu chí chấp nhận của ticket.
3. Chạy `typecheck`, `test`, `lint` của các gói đã sửa.
4. Commit theo conventional commit. Không nhắc AI, mã phase hay mã ticket trong code, tên test, comment, migration.

## Tiêu chí nghiệm thu

- [ ] Hôm nay lúc 07:30 hiện sáu phần, Hoạt động và Dinh dưỡng đứng đầu, mỗi phần có lý do kèm số liệu khớp `facts`.
- [ ] Lúc 16:30 chỉ hiện phần tập luyện, có Strain đã đạt so với mục tiêu. Lúc 21:30 hiện tổng kết ngày. Lúc 06:00 hiện tổng kết hôm qua.
- [ ] Kê bài có loại bài, thời lượng, nhịp/phút, Strain mục tiêu. Hồ sơ có `beta_blocker` thì không còn nhịp/phút mà là RPE.
- [ ] Mỗi quy tắc an toàn ở mục A có ít nhất một ca API chứng minh.
- [ ] Bản sáng có số không có trong `facts` thì bị loại và dùng bản luật. Không có khoá Claude thì dùng bản luật, `source = 'rules'`.
- [ ] Chữ tin Telegram dựng từ cùng bản lưu, có test so khớp từng số với thẻ.
- [ ] Màn tác động thói quen trong Nhật ký hiện số lần có/không của mỗi thói quen. Dưới ngưỡng thì `3/5 lần`, không có số Δ.
- [ ] Tổng kết tuần được lưu lúc Chủ nhật 21:00 (giờ đặt), chạy hai lần không trùng, hiện trong Nhật ký.
- [ ] `isolation:check` bao phủ `agent_profiles`, `recommendations`, `weekly_summaries`, `proactive_alerts`.
- [ ] Evidence API (đầu vào, đầu ra) và ảnh UI ở `evidence/`; báo cáo QA ở `plans/reports/`.
- [ ] `docs/database-schema.md`, Spec công thức (§10.7, §10.8 mới, §10.9 mới, §9) và `docs/design/` được cập nhật.
- [ ] Trên nhánh tích hợp xanh `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm --filter @kinetiq/api isolation:check`.

## Câu hỏi còn mở

- Danh mục bệnh nền và quy tắc ở mục A cần người có chuyên môn y tế duyệt trước khi mở cho người ngoài gia đình.
- Thử bản viết bằng Claude thật được hoãn tới khi chủ dự án cấp khoá. Khi đó ghi "hoãn" trong evidence, không chặn tiến độ.
- Hồ sơ mang thai: phần Hoạt động vẫn gợi ý bù phút cường độ tuần (vd "thêm 5 buổi vùng 2 × 60 phút"). Giữ hay thay bằng câu
  vận động nhẹ theo hướng dẫn bác sĩ.
- Cách viết trần Strain: khối kê bài ghi "Strain tối đa 12,0", chip "Vì sao" ghi "Strain mục tiêu ≤ 12,0". Chọn một cách.
- `MT-E8-UI-10`, `MT-E8-UI-11` (màn thói quen có dữ liệu): DB thật chưa có nhật ký; chờ dữ liệu thật hay nhận kết quả phase 8 trên DB thử.

## Kết quả (15/12/2026)

- Gộp 9 phase và bản sửa rà soát vào `feat/e8-recommendations`. Build, typecheck, lint (1 cảnh báo cũ), test các gói xanh.
- Migration 0023, 0024 đã chạy trên DB `kinetiq` (sao lưu `data/db-backups/kinetiq-261215-pre-0023.dump`, `…-pre-0024.dump`).
- QA API: 106 ca, 105 đạt, 1 hoãn (`MT-E8-API-09`, Claude thật). [Báo cáo](../reports/qa-api-261215-e8-manual-test.md).
- QA UI: 12 ca + 2 ca an toàn bổ sung, 12 đạt, 2 hoãn (UI-10, UI-11), 34 ảnh. [Báo cáo](../reports/qa-ui-261215-e8-manual-test.md).
- Rà soát back-end: [báo cáo](../reports/code-reviewer-261215-e8-backend.md), [bản sửa](../reports/fullstack-dev-261215-e8-review-fixes.md).
- Lệch nhỏ chưa sửa: dải an toàn không lặp ghi chú chấn thương của người dùng (cố ý); lúc 00:00–06:59 khối nhật ký vẫn ghi
  "Ghi trước khi ngủ để sáng mai…"; Next server tính "hôm nay" theo đồng hồ máy, không theo `KINETIQ_NOW` (chỉ ảnh hưởng kiểm thử).
