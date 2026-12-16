# Mục tiêu phút cường độ, phút theo HR zone và khuyến nghị zone theo mục tiêu thể lực

Trạng thái: đang làm · Nhánh: `claude/brave-hamilton-5e1677` · Ngày: 16/12/2026

## Brainstorm contract

**Outcome.** Người dùng tự đặt trong hồ sơ: (a) mục tiêu phút cường độ/tuần, (b) mục tiêu thể lực
`Duy trì` / `Tăng cường` / `Biohacking`, (c) giờ đồng bộ + sinh khuyến nghị buổi sáng (mặc định 06:25).
Phút cường độ = tổng phút ở HR zone 2–5 của các buổi tập. Tổng kết cuối ngày có phút theo zone (cả ngày và
từng buổi) khi ngày đó có buổi tập; tổng kết tuần chia rõ phút theo zone 1–5. Khuyến nghị buổi sáng và tổng
kết tuần nói nên tập ở zone nào, dựa trên mục tiêu thể lực, phân bố zone đã tập trong tuần và tải/hồi phục.

**Constraints.**
- Không đổi luật an toàn hiện có: dải đỏ, cảnh báo §9, ốm, chuỗi Strain cao, ACWR > 1,3 vẫn quyết định
  trước; mục tiêu thể lực chỉ chọn zone khi dải xanh (và nhắc nhẹ ở dải vàng).
- JSON đã lưu (`recommendations.payload/facts`, `weekly_summaries`) phải vẫn parse: trường mới là `optional`.
- Trợ lý LLM chỉ viết lời từ facts; mọi số mới phải nằm trong facts để bộ kiểm số (`number-guard`) cho qua.
- Sao lưu DB `kinetiq` trước migration. Dùng dữ liệu thật, không mock.

**Non-goals.** Không tự tính lại zone từ `hr_samples` (dùng số giây zone Garmin ghi cho buổi tập); không tính
phút cường độ ngoài buổi tập (đi bộ lẻ trong ngày); không đổi khung giờ hiển thị `morning/training/evening`;
không thêm thông báo mới.

**Acceptance criteria.**
1. `/toi/ho-so` có ba trường mới; lưu xong đọc lại đúng; giá trị ngoài khoảng bị từ chối với lỗi tiếng Việt.
2. Chưa đặt mục tiêu phút → dùng 150 phút (mức tối thiểu WHO); không còn đọc mục tiêu Garmin.
3. `intensityWeek.doneMin` = round(Σ giây zone 2–5 các buổi từ Thứ Hai tới ngày xem / 60); có `zones` z1–z5.
4. Lịch: người có `morning_time = 06:25` được đồng bộ lúc 06:25 và job sinh khuyến nghị xếp ngay sau lượt đó.
   Migration đổi mặc định cột thành 06:25 và đổi các dòng đang 06:30 (chưa ai sửa được vì chưa có UI).
5. Tổng kết tối có `hrZones` của ngày và của từng buổi; thẻ tối trên web hiện thanh zone khi có buổi tập.
6. Tổng kết tuần (API, web, tin Telegram) có phút theo zone 1–5 và lời khuyên zone cho tuần sau.
7. Khuyến nghị buổi sáng (dải xanh) chọn zone theo `zoneGuidance`; facts có `zoneGuidance`.
8. `pnpm typecheck`, `pnpm lint`, `pnpm test` xanh; kiểm thử thủ công trên dữ liệu thật ghi ở `evidence/`.

## Quyết định thiết kế

**Phút cường độ.** Theo yêu cầu: phút ở zone ≥ 2 trong buổi tập, mỗi phút tính một lần (bỏ quy ước nhân đôi
phút mạnh của Garmin). Buổi tập thiếu số giây zone bị bỏ qua (không cộng 0 giả).

**Giờ buổi sáng.** `morning_time` đổi nghĩa thành "giờ đồng bộ và sinh khuyến nghị buổi sáng":
`MORNING_LEAD_MINUTES` = 0, mặc định 06:25. Tin Telegram gửi ngay khi sinh xong (luồng hiện có).

**Mục tiêu thể lực và phân bố zone mục tiêu** (tỷ lệ theo phút tập trong tuần):

| Mục tiêu | Z1–2 (nền hiếu khí) | Z3 (tempo) | Z4–5 (cường độ cao) | Ghi chú |
|---|---|---|---|---|
| `maintain` Duy trì | 75% | 20% | 5% | đủ phút tuần là chính |
| `improve` Tăng cường | 80% | 5% | 15% | phân cực 80/20 (Seiler) |
| `biohack` Biohacking | 80% (chủ yếu Z2) | 5% | 15% (1 buổi Z5 4×4) | ưu tiên Z2 cho ty thể, VO2max 1 buổi/tuần |

`zoneGuidance` (hàm thuần ở `@kinetiq/scoring`): nhận mục tiêu, `zones` tuần tới ngày xem, mục tiêu phút,
dải hồi phục, ACWR/dải tải, có cảnh báo hay không. Trả `{ goal, targetPct, actualPct, focusZone (1–5),
reason }`. Thứ tự: an toàn (đỏ, cảnh báo, ACWR > 1,3) → `focusZone` 1–2, `reason = "recovery"`; vàng → 2;
xanh → nhóm thiếu nhiều nhất so với mục tiêu (Z1–2 → zone 2, Z3 → 3, Z4–5 → 4 với `improve`/`maintain`, 5
với `biohack`). `reason` là mã enum, chữ do lớp copy dựng.

## Phases

| # | Phase | Chủ | Phụ thuộc |
|---|---|---|---|
| 1 | Hợp đồng + DB + migration | backend | — |
| 2 | Tính phút zone, `zoneGuidance`, kê bài | backend | 1 |
| 3 | Worker: lịch 06:25, facts, tổng kết tối/tuần, tin nhắn | backend | 2 |
| 4 | API hồ sơ | backend | 1 |
| 5 | Web: hồ sơ, thẻ tối, tổng kết tuần, khuyến nghị | frontend | 1–4 |
| 6 | Kiểm thử thủ công + docs | controller | 5 |

Chi tiết từng phase: [phase-01-backend.md](phase-01-backend.md), [phase-02-frontend.md](phase-02-frontend.md).

## Rủi ro

- Dòng `recommendations` cũ không có `zones`: schema để `optional`, web ẩn thanh zone khi thiếu.
- Đổi `MORNING_LEAD_MINUTES` ảnh hưởng `morningAdviceDate` và gộp mốc cố định (06:00): test lịch phải cập nhật.
- Rollback: revert nhánh; migration có câu `down` thủ công trong file evidence (đặt lại default 06:30, bỏ cột).
