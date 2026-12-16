# Phase: tách rõ ba mục tiêu thể lực, Biohacking thành bảng kiểm liều tập tuần

Người dùng duyệt ngày 16/12/2026: làm lại theo khuyến cáo chuyên gia, dùng **vùng 2 của Garmin** (không ước lượng
lại vùng 2 sinh lý), để mục "gắng sức ngắn trong ngày" (VILPA) cho sau. Đẩy vào cùng PR #285.

## Vấn đề

`improve` và `biohack` đang cùng tỷ lệ 80/5/15, chỉ khác vùng 4 với vùng 5. Hướng tuổi thọ không đo bằng tỷ lệ % vùng
tim mà bằng liều tập tối thiểu mỗi tuần và chỉ số đầu ra (VO2max).

## Ba mục tiêu sau khi sửa

| Mục tiêu | Cách đo | Chọn vùng hôm nay (dải xanh) |
|---|---|---|
| `maintain` Duy trì (WHO/ACSM) | Bảng kiểm: phút vùng 2+ đạt mục tiêu tuần; 2 buổi sức mạnh. Phân bố 75/20/5 giữ như hiện tại. | Như hiện tại (nhóm thiếu nhiều nhất). |
| `improve` Tăng cường (phân cực Seiler) | Bảng kiểm: phút vùng 2+; 2 buổi sức mạnh. Phân bố 80/5/15. Tải mạn tính tăng dần. | Như hiện tại, thêm: ACWR < 0,8 → `reason = "build_load"`, focus 2, buổi dài hơn để kéo tải lên (ACWR mục tiêu 1,0–1,3). |
| `biohack` Biohacking (healthspan) | Bảng kiểm bốn liều tập (dưới đây) + xu hướng VO2max. Không dùng % mục tiêu. | Theo bảng kiểm, xem thứ tự dưới. |

### Bảng kiểm Biohacking (tuần Thứ Hai–Chủ nhật, tính tới ngày xem)

| `code` | Cách đếm | Mục tiêu | Căn cứ |
|---|---|---|---|
| `zone2_minutes` | Σ phút vùng 2 (Garmin) các buổi tập | 180 phút | San Millán; Attia (~3–4 giờ vùng 2/tuần, 80% vùng 2 / 20% VO2max) |
| `zone2_long_sessions` | Buổi dài ≥ 45 phút có ≥ 50% thời lượng ở vùng 2 | 3 buổi | Attia (buổi vùng 2 liên tục ≥ 45 phút) |
| `vo2max_sessions` | Buổi có ≥ 10 phút ở vùng 5 | 1 buổi | Helgerud 2007 (4×4 phút 90–95% HRmax: +7,2% VO2max sau 8 tuần) |
| `strength_sessions` | Buổi có `activity_type` thuộc nhóm sức mạnh (`SportKind = "strength"` trong `prescription.ts`) | 2 buổi | Momma 2022 (30–60 phút/tuần, tử vong thấp nhất) |
| `hard_late_sessions` | Buổi có ≥ 10 phút vùng 4–5 mà kết thúc < 3 giờ trước giờ ngủ đêm đó (giờ bắt đầu giấc ngủ chính đã ghi; chưa có giấc ngủ thì không đếm) | 0 buổi (`met` khi = 0) | Stutz 2019; Frimpong 2021 (cường độ cao 0,5–4 giờ trước ngủ giảm REM) |

Maintain/improve dùng `intensity_minutes` (= `intensityWeek.doneMin` / `goalMin`) và `strength_sessions` (2).

`vo2max`: `{ value: số VO2max Garmin gần nhất trong 28 ngày | null, trend: Vo2Trend }` — dùng lại cách tính xu hướng
VO2max đã có ở trạng thái tập (`packages/scoring/src/training-status*.ts`, `Vo2TrendSchema`).

### Chọn vùng hôm nay cho Biohacking (dải xanh, không cảnh báo, ACWR ≤ 1,3)

1. Chưa có `vo2max_sessions` trong tuần và hôm qua không có buổi ≥ 10 phút vùng 4–5 → `focusZone 5`, `reason
   "vo2max_due"`; kê buổi 4×4 (4 phút vùng 5, nghỉ 3 phút vùng 1–2, khởi động 10 phút). Lời khuyên thêm: kết thúc
   trước giờ ngủ khuyến nghị − 3 giờ khi có `facts.bedtime` (`Kết thúc trước 19:30 để không ảnh hưởng giấc ngủ`).
2. `zone2_minutes` hoặc `zone2_long_sessions` chưa đạt → `focusZone 2`, `reason "base_deficit"`, kê 45–60 phút vùng 2,
   kèm dòng tự kiểm `Nói chuyện được thành câu, thở bằng mũi`.
3. Còn lại → `reason "balanced"`, focus 2 (buổi duy trì). Dải vàng → 2, đỏ/cảnh báo/ACWR > 1,3 → như hiện tại.

Gợi ý sức mạnh: khi `strength_sessions` chưa đạt và còn ≤ 3 ngày trong tuần, thêm dòng `Tuần này còn thiếu 1 buổi sức
mạnh` (không thay buổi kê chính).

## Hợp đồng (`packages/contracts`)

- `TrainingChecklistItemSchema`: `{ code: enum(intensity_minutes, zone2_minutes, zone2_long_sessions, vo2max_sessions,
  strength_sessions, hard_late_sessions), done: int ≥ 0, target: int ≥ 0, unit: "min" | "session", met: boolean }`.
- `TrainingChecklistSchema`: `{ goal: TrainingGoal, weekStart, items: Item[] (thứ tự cố định theo bảng), vo2max: {
  value: number | null, trend: Vo2Trend } }`.
- `ZoneGuidanceSchema.reason` thêm `"vo2max_due"`, `"build_load"`. Với `biohack`, `targetPct`/`actualPct` vẫn có (để
  tương thích) nhưng web không hiển thị bảng % cho biohack.
- `RecommendationFacts.checklist?`, `WeeklySummary.checklist?` (`.nullable().optional()`, dữ liệu cũ vẫn parse).

## Hiển thị

- **Web, tổng kết tuần:** khối `Liều tập tuần này` liệt kê từng mục `✓/✗ Vùng 2: 54/180 phút`…, dòng `VO2max 54,5 ·
  ổn định`. Biohack bỏ bảng %; maintain/improve giữ bảng % và thêm bảng kiểm.
- **Web, thẻ khuyến nghị sáng:** dòng lý do theo `reason` mới (`Tuần này chưa có buổi VO2max → hôm nay 4×4 vùng 5`).
- **Telegram tuần:** các dòng bảng kiểm, mọi số phải nằm trong summary (bộ kiểm số).
- **Hồ sơ:** mô tả ba lựa chọn đổi theo bảng trên.

## Ví dụ kiểm thử từ dữ liệu thật (tuần 07–13/12, mục tiêu biohack)

`zone2_minutes` 54/180 ✗ · `zone2_long_sessions` 0/3 ✗ (Boxing 65 phút chỉ 21 phút vùng 2) · `vo2max_sessions` 0/1 ✗
(nhiều nhất 7 phút vùng 5) · `strength_sessions` 1/2 ✗ (12/12 `strength_training` 93 phút) · `hard_late_sessions` 0 ✓
· VO2max 54,5 (13/12).
