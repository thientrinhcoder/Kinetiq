---
title: "E6 Nhật ký hằng ngày: danh mục cá nhân, nhật ký cuối ngày, trạng thái ốm"
description: "Mỗi người tự thiết lập danh sách nhật ký (thực phẩm chức năng có liều, hành động, mục tuỳ chọn), ghi cuối ngày qua form tự hiện 22:00, điền bù buổi sáng; mục Ốm tác động lên điểm."
status: completed
priority: P1
effort: "6–8 ngày công, chạy song song còn khoảng 3 ngày"
branch: feat/e6-daily-journal
issue: 109
tags: [database, backend, worker, scoring, frontend, design]
blockedBy: []
blocks: []
created: 2026-12-14
---

# E6 Nhật ký hằng ngày

Epic: [thientrinhcoder/Kinetiq#109](https://github.com/thientrinhcoder/Kinetiq/issues/109). Backlog:
[pm-261114-1836 mục E6](../reports/pm-261114-1836-kinetiq-backlog-epics-features-stories.md).
Nguồn quyết định trước: [phase-04 của kế hoạch gốc](../261114-1052-family-health-tracker/phase-04-journal-and-telegram.md),
[Spec công thức](../../docs/health-metrics-formula-spec.md) §2 (nền bỏ ngày ốm), §4.3 (trần 50), §6.5 (trần Strain 8), §10.7.

## Hợp đồng brainstorm (14/12/2026)

- **Outcome:** người dùng tự chọn mục nhật ký, đặt liều mặc định; mở app từ giờ nhắc (mặc định 22:00) thấy form ghi nhanh
  dạng ô tích, sửa liều tại chỗ; sáng hôm sau được điền bù, dùng lại ngày gần nhất, hoặc bỏ qua; mục "Ốm / mệt" làm điểm
  và khuyến nghị đúng Spec.
- **Constraints:** dữ liệu tách theo người bằng RLS; giờ Asia/Ho_Chi_Minh; dùng dữ liệu thật ở DB local `kinetiq`
  (không mock khi kiểm thử); sao lưu DB trước migration; không đổi hợp đồng API đang có.
- **Non-goals:** nhắc qua Telegram và ghi nhật ký trong chat (E7); phân tích tác động thói quen §10.7 (E8); chế độ xem thay
  của người nhà (E9, chỉ cần cờ `is_private` sẵn); xét nghiệm, huyết áp, đường huyết (đã ở Hồ sơ hoặc ngoài E6).
- **Acceptance:** xem mục Tiêu chí nghiệm thu.
- **Trade-offs:** bảng quan hệ (`journal_items`, `journal_days`, `journal_entries`) thay vì một cột JSON mỗi ngày: tốn thêm
  hai bảng nhưng §10.7 đếm được "các sáng sau ngày có mục h" bằng SQL; JSON chỉ thắng nếu không bao giờ phân tích theo mục.
- **Better approaches:** không có. Hướng được chọn là hướng người dùng yêu cầu (đã đối chiếu `validate.ts` có sẵn cửa
  `sick` cho nền và `recovery.ts` có sẵn `journalSick`).

## Quyết định PO đã chốt (thay cho #111, #278, #116)

1. **Ba nhóm, năm kiểu mục.** Nhóm `supplement` (Thực phẩm chức năng), `activity` (Hành động), `tracking` (Theo dõi thêm).
   Kiểu: `check` (có/không), `dose` (có + liều + đơn vị), `quantity` (số + đơn vị), `scale` (1–5), `note` (chữ ≤ 500 ký tự).
2. **Đơn vị:** `mg`, `g`, `mcg`, `IU`, `ml`, `vien` (viên), `goi` (gói), `tach` (tách), `kcal`.
3. **Bộ mục có sẵn** (khoá `key` cố định, tạo khi người dùng mở danh mục lần đầu):

   | key | Tên | Nhóm | Kiểu | Mặc định | Bật sẵn | Riêng tư |
   |---|---|---|---|---|---|---|
   | zinc | Kẽm | supplement | dose | 15 mg | không | không |
   | magnesium | Magie | supplement | dose | 400 mg | không | không |
   | calcium | Canxi | supplement | dose | 500 mg | không | không |
   | omega3 | Omega-3 | supplement | dose | 1.000 mg | không | không |
   | vitamin_d | Vitamin D | supplement | dose | 1.000 IU | không | không |
   | tea | Trà | supplement | dose | 1 tách | không | không |
   | coffee | Cà phê | supplement | dose | 1 tách | có | không |
   | alcohol | Rượu bia | activity | check | | có | có |
   | stretching | Giãn cơ | activity | check | | có | không |
   | massage | Massage | activity | check | | không | không |
   | meditation | Thiền | activity | check | | không | không |
   | physio | Vật lý trị liệu | activity | check | | không | không |
   | sex | Quan hệ tình dục | activity | check | | không | có |
   | sauna | Xông hơi | activity | check | | không | không |
   | sick | Ốm / mệt | activity | check | | có | không |
   | meal | Bữa ăn | tracking | quantity | kcal | không | không |
   | water | Nước | tracking | quantity | ml | không | không |
   | energy | Năng lượng | tracking | scale | | không | không |
   | mood | Tâm trạng | tracking | scale | | không | không |
   | soreness | Đau cơ | tracking | scale | | không | không |
   | note | Ghi chú | tracking | note | | không | có |

4. **Mục riêng:** tên ≤ 40 ký tự, chọn nhóm và kiểu; tối đa 60 mục mỗi người. Mục có sẵn không xoá được, chỉ tắt. Mục riêng
   "xoá" là lưu trữ (`archived_at`), lịch sử giữ nguyên. Mục `sick` không lưu trữ được.
5. **Giới hạn giá trị:** liều và số lượng > 0 và ≤ 100.000; thang là số nguyên 1–5.
6. **Ngày nhật ký** là ngày lịch giờ Việt Nam. Từ giờ nhắc tới 23:59 form ghi cho hôm nay; từ 00:00 tới 03:59 vẫn ghi cho
   hôm qua. Ghi được mọi lúc trong ngày bằng nút "Ghi nhật ký"; tự hiện chỉ trong khung giờ trên.
7. **Thẻ điền bù:** từ 04:00 tới giờ nhắc, nếu hôm qua chưa điền và chưa bỏ qua thì hiện thẻ với **Điền ngay**,
   **Dùng lại như ngày dd/mm** (chép ngày gần nhất đã điền, kể cả liều, vào form để sửa rồi lưu), **Bỏ qua ngày này**.
   Bỏ qua ghi `status = 'skipped'` trên server, không hỏi lại. Đóng form mà không chọn gì thì không hỏi lại trong ngày
   đó trên thiết bị đó (lưu ở `localStorage`).
8. **Cài đặt:** `notification_prefs` thêm `journal_reminder_time` (mặc định 22:00) và `journal_auto_prompt` (mặc định bật).
9. **Riêng tư:** RLS của ba bảng nhật ký theo mẫu chung của mọi bảng sức khoẻ (chủ dữ liệu, và vai trò `admin` ở tầng
   database); quy tắc "Admin không đọc dữ liệu sức khoẻ" (06/12/2026) giữ ở tầng ứng dụng vì mọi route lọc theo
   `session.user.id`. Cờ `is_private` có trong hợp đồng để E7, E8, E9 lọc; đợt này không có đường nào khác đọc nhật ký.
   Mục riêng tư có ẩn với chủ gia đình khi xem thay hay không: chốt khi làm E9.
10. **Ốm:** mục `sick` được ghi cho ngày D thì ngày D là ngày ốm: không vào nền 28 ngày (`validateDay({ sick })`), Hồi phục
    của D có trần 50 (`cap_journal_sick`), Strain mục tiêu của D có trần 8. Ghi hoặc bỏ mục này cho một ngày trong 28 ngày
    gần nhất thì xếp tính lại điểm từ ngày đó, trong cùng giao dịch.
10b. Quy tắc 10 (ốm ngày D giới hạn điểm của chính ngày D) khác quy tắc 13 (thói quen ngày D ảnh hưởng sáng D + 1):
    quy tắc 13 chỉ dùng cho phân tích tác động thói quen ở E8.
11. **Giờ nhắc** chỉ chọn trong khoảng 18:00–23:30, bước 15 phút (chốt 14/12/2026 sau khi thiết kế hỏi).
12. **Lưu ngày không tích mục nào** vẫn là `filled`: người dùng xác nhận hôm đó không có gì.
13. **Gắn với đêm bị ảnh hưởng (§10.7):** nhật ký ngày D gắn với Hồi phục sáng D + 1. Đợt này chỉ lưu đúng khoá ngày để
    E8 dùng.

## Phases và luồng song song

| # | Phase | Ticket | Vai trò | Worktree, nhánh | Phụ thuộc | Status |
|---|---|---|---|---|---|---|
| 1 | [Hợp đồng và database](./phase-01-contracts-and-database.md) | #113 (một phần) | BE | `feat/e6-daily-journal` | — | Completed |
| 2 | [API danh mục và nhật ký ngày](./phase-02-journal-api.md) | #113, #280 | BE | `feat/e6-journal-api` | 1 | Completed |
| 3 | [Ốm vào điểm và khuyến nghị](./phase-03-sick-into-scoring.md) | #117 | BE | `feat/e6-sick-scoring` | 1 | Completed |
| 4 | [Thiết kế màn nhật ký](./phase-04-design.md) | #112, #279 | DS | `feat/e6-journal-design` | 1 (chỉ hợp đồng) | Completed |
| 5 | [Giao diện](./phase-05-web-ui.md) | #114, #281 | FE | `feat/e6-journal-web` | 1, 4; nối API thật sau 2 | Completed |
| 6 | [Hợp nhất, manual test, evidence, tài liệu, rà soát](./phase-06-verify-and-evidence.md) | tất cả | QA | `feat/e6-daily-journal` | 2, 3, 5 | Completed |

Phase 1 chạy một mình vì nó giữ migration và hợp đồng chung. Sau đó 2, 3, 4 chạy song song; 5 bắt đầu khi 4 xong và
nối API thật khi 2 đã gộp. Mỗi phase chỉ sửa file trong danh sách của nó.

## Cách làm từng phase (test case trước)

1. Viết test case trước: `it.todo("…")` bằng tiếng Việt trong file `*.test.ts` cạnh code, và kịch bản manual test mang mã
   `MT-E6-…` trong phase file. Không bắt buộc hiện thực unit test; test đang có phải vẫn qua.
2. Hiện thực đến khi đạt tiêu chí chấp nhận của ticket.
3. Chạy `typecheck`, `test`, `lint` của các gói đã sửa.
4. Commit theo conventional commit, không nhắc mã phase hay mã ticket trong code và tên test.

## Tiêu chí nghiệm thu

- [x] Người dùng bật, tắt, thêm, sửa liều mặc định, sắp xếp, lưu trữ mục nhật ký ở `/toi/nhat-ky`.
- [x] Đổi liều mặc định Kẽm từ 15 mg sang 25 mg thì form tối nay hiện 25 mg.
- [x] Ghi đủ một ngày bằng một request `PUT /api/me/journal/days/:date`; người khác không đọc được (isolation check).
- [x] Mở app lúc 22:10 khi hôm nay chưa ghi thì form tự hiện; lúc 07:00 khi hôm qua chưa ghi thì thấy thẻ điền bù ba nút.
- [x] "Dùng lại" điền sẵn mục và liều của ngày gần nhất đã điền; "Bỏ qua" không hỏi lại.
- [x] Ghi một ngày có 8 mục bật trong dưới 30 giây ở 402×874 (đo bằng Playwright khi manual test).
- [x] Ngày có mục Ốm: không vào nền 28 ngày, Hồi phục có cờ `cap_journal_sick`, Strain mục tiêu ≤ 8; sửa nhật ký thì điểm tính lại.
- [x] Evidence API (đầu vào, đầu ra) và ảnh chụp UI lưu trong `evidence/`; báo cáo QA ở `plans/reports/`.
- [x] `docs/database-schema.md`, Spec công thức và `docs/design/` được cập nhật.

## Kết quả (14/12/2026)

- Manual test trên DB thật `kinetiq`: API 33/33 ca đạt sau vòng sửa ([báo cáo](../reports/qa-api-261214-e6-journal-manual-test.md)),
  giao diện 12/12 ca đạt sau vòng sửa ([báo cáo](../reports/qa-ui-261214-e6-journal-manual-test.md)); evidence ở `evidence/api`, `evidence/ui`.
- Ghi một ngày 8 mục: khoảng 13 lần chạm, 15–20 giây với người thật.
- Rà soát code: [báo cáo](../reports/code-reviewer-261214-e6-daily-journal.md); H1, M1–M4, L1–L7 đã sửa
  ([back-end](../reports/fullstack-dev-261214-e6-backend-fixes.md), [web](../reports/fullstack-dev-261214-e6-web-fixes.md)); M5 giữ theo quyết định 9.
- DB thật đã chạy migration 0022 và `queue:migrate`; dữ liệu thử của QA đã xoá, điểm 30 ngày tính lại (12/12 về 93,26).
- Chưa kiểm trên DB thật: giới hạn 60 mục và đường 503 (đã có test trên DB thử).
