# Frontend: bảng kiểm liều tập tuần và ba mục tiêu thể lực

Ngày 16/12/2026 · Nhánh `claude/brave-hamilton-5e1677` · Đặc tả: `plans/261216-1942-hr-zone-goals-and-guidance/phase-03-goal-checklists.md`
(mục Hiển thị) · Trạng thái: xong, chưa push.

## Commit

| Commit | Nội dung |
|---|---|
| `f0d2778` | feat(web): ba câu mô tả mục tiêu thể lực theo bảng đặc tả (`health-profile-copy.ts`), `docs/design/health-profile.md` |
| `284f068` | feat(web): `morningZoneLine(..., checklist)` truyền `facts.checklist` vào `zoneGuidanceTodayLine`; `advice-card.tsx`; `docs/design/advice-card.md` §4.4 |
| `2158974` | feat(web): khối `Liều tập tuần này` của tổng kết tuần, bỏ bảng % khi Biohacking có bảng kiểm, câu tuần sau dùng `checklist`; `docs/design/weekly-summary.md` §3b |

## Hành vi

- Tổng kết tuần: khối mới nằm giữa `Phút theo vùng tim` và `Tuần sau nên tập`. Mỗi mục một hàng gồm biểu tượng
  (`CircleCheck` / `CircleDashed`, `aria-hidden`), nhãn `TRAINING_CHECKLIST_LABELS`, số `54/180 phút` hoặc `0/3`, và chữ
  ` · đạt` / ` · chưa đạt`. Mục giới hạn trên (`hard_late_sessions`) chỉ ghi `0`. Hàng VO2max ghi `54,5 · đang tăng`,
  xu hướng `unknown` thì chỉ ghi số, còn `value = null` thì ghi `—`. Không có `checklist` thì ẩn khối.
- Bảng % chỉ bị bỏ khi `zoneGuidance.goal` và `checklist.goal` đều là `biohack`. Biohacking ở tổng kết cũ (chưa có
  bảng kiểm) vẫn giữ bảng %, vì backend khi đó vẫn khuyên theo phân bố vùng. Duy trì và Tăng cường luôn giữ bảng %.
- Bản sáng: lý do `vo2max_due` và `build_load` dùng câu của `@kinetiq/scoring`. Quy tắc không lặp giữ nguyên (so tiền tố
  `Mục tiêu {nhãn}`).
- Hồ sơ: ba câu theo đúng bảng đặc tả. Chỉ đổi `4×4` thành `4 × 4` cho cùng cách viết với các câu khác của app.

## Kiểm thử

- `pnpm --filter ./apps/web typecheck`: sạch. Lint: 0 lỗi, còn 1 cảnh báo có sẵn ở `garmin-key-form.tsx`.
- Test web: 651 qua (trước 639, thêm 12), không nới test nào. `pnpm -r typecheck`: sạch.
- Test mới gồm 7 test logic bảng kiểm và câu tuần sau (`weekly-summary-logic.test.ts`), 2 test render Biohacking và Duy
  trì (`weekly-summary-card.test.tsx`; test tổng kết cũ kiểm thêm việc ẩn khối), 1 test `morningZoneLine` cho lý do mới
  và quy tắc không lặp, 1 test render thẻ sáng Biohacking, 1 test câu Tăng cường của hồ sơ. Câu Duy trì và Biohacking
  của hồ sơ được kiểm trong hai test có sẵn.

## Ảnh (`plans/261216-1942-hr-zone-goals-and-guidance/evidence/`, 402 px @2x)

- `checklist-weekly-biohack.png`: tuần 07–13/12 với số bảng kiểm thật trong báo cáo backend (54/180, 0/3, 0/1, 1/2, 0,
  VO2max 54,5). Thanh vùng vẫn còn, không có bảng %. Câu tuần sau là `thêm buổi hiệp ngắn Z5, tuần này chưa có buổi
  VO2max`.
- `checklist-weekly-maintain.png`: Duy trì có bảng kiểm (`Phút cường độ 122/150 phút`, `Buổi sức mạnh 1/2`) và vẫn giữ
  bảng %.
- `checklist-profile-goal-options.png`: ba lựa chọn mới trên `/toi/ho-so`.

## Lệch so với yêu cầu

- Không chạy được trên dữ liệu thật qua API. Worktree không có `apps/api/.env`, còn `DATABASE_URL` và mật khẩu admin chỉ
  nằm trong tệp `.env` không được đọc. Tổng kết đã lưu cũng chưa có `checklist`. Vì vậy ảnh tổng kết tuần được chụp
  như sau: một test tạm render thẻ ra HTML, ghép với CSS của web dev (cổng 4211, chế độ mock) rồi chụp bằng Playwright
  ở scratchpad. Test tạm đã xoá và không commit. Ảnh hồ sơ dùng phiên mock với tài khoản fixture có sẵn trong mã. Web dev
  do tôi khởi động đã dừng, cổng 4111 không dùng tới. Không ghi DB, không đổi hồ sơ.
- Với Duy trì và Tăng cường, mục `Phút cường độ` trong bảng kiểm lặp số của dòng `Phút cường độ` phía trên. Đây là do yêu
  cầu "liệt kê từng mục"; tin Telegram thì bỏ mục này.

## Câu hỏi còn mở

- Với Duy trì và Tăng cường, có nên bỏ hàng `Phút cường độ` khỏi khối bảng kiểm như tin Telegram để không lặp số không?
