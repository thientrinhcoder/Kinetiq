# Tổng kết ngày (khung tối của thẻ khuyến nghị)

Thân thẻ khuyến nghị khi `advice.window = "evening"` (21:00–23:59 của hôm nay, 00:00–06:59 hiện của hôm qua, và mọi
ngày đã qua). Dữ liệu là `advice.summary` (`EveningSummary`,
[`packages/contracts/src/advice.ts`](../../packages/contracts/src/advice.ts)); luật ở
[Spec công thức](../health-metrics-formula-spec.md) §10.8. Vỏ thẻ, hàng `h2`, bộ chọn khung, cảnh báo, chân thẻ và
trạng thái tải, lỗi dùng chung với [`advice-card.md`](advice-card.md).

Ảnh: `advice-evening-402.png`, `-430.png`, `-402-full.png` (21:30 ngày 12/12/2026, số thật) và khối 4 của
`advice-states-402-full.png` (ngày đã qua 11/12/2026, số thật) ở
[`plans/261215-1908-151-157-e8-recommendations-habit-impact/design/`](../../plans/261215-1908-151-157-e8-recommendations-habit-impact/design/).
Phút vùng tim: `today-evening-2026-12-07.png` (Boxing, thanh vùng `8/21/17/14/7`), `-12-12.png` (hai buổi),
`-12-14.png`, `-12-15-no-workout.png` (không có thanh vùng) ở
[`plans/261216-1942-hr-zone-goals-and-guidance/evidence/`](../../plans/261216-1942-hr-zone-goals-and-guidance/evidence/).

## 1. Giải phẫu

```text
Tổng kết hôm nay                               [✓ Hồi phục tốt]
[ Sáng 07:00 ][ Chiều 16:00 ][■ Tối 21:00 ]
Strain 11,2, dưới mục tiêu 13,7                                   headline
┌ Strain ───────────────────────────────────────────────┐          ô rộng hai cột
│ 11,2  mục tiêu 13,7–16,7 · chưa đạt                    │
│ ████████████████░░░░░[▭▭▭▭]░░░░░░                       │
└────────────────────────────────────────────────────────┘
┌ Bước ─────────┐ ┌ Phút vùng tim 2+ tuần này ┐
│ 6.442         │ │ 102/150                   │
│               │ │ còn 48 phút               │
└───────────────┘ └───────────────────────────┘
┌ Căng thẳng TB ┐ ┌ Năng lượng (Kinetiq)┐
│ 47  Thấp      │ │ 34  Đang cạn        │
└───────────────┘ └────────────────────┘
Hoạt động trong ngày
[T] Strength Training   09:17 · 1g33p · 24p vùng 2+   8,2 Strain
[T] Quan 2 Walking      17:30 · 17p · 0p vùng 2+      0,7 Strain
──────────────────────────────────────────────
Vùng nhịp tim trong ngày                                          chỉ khi có hrZones
Tổng 1g22p trong năm vùng
Vùng 1 ████████████████  58p
Vùng 2 ████░░░░░░░░░░░░  15p
…      (vùng 3–5)
──────────────────────────────────────────────
[N] Nên đi ngủ lúc 22:30 để đủ 8g30p.
┌ [sổ] Chưa ghi nhật ký hôm nay                  [Ghi ngay] ┐
│      Ghi trước khi ngủ để sáng mai có so sánh thói quen.   │
└────────────────────────────────────────────────────────────┘
Viết theo luật · 21:30                 Không thay lời khuyên của bác sĩ
```

## 2. Ô số (`dl.grid.grid-cols-2.gap-2`, `data-part="summary"`)

Mỗi ô `div rounded-md bg-surface-raised px-3 py-2.5 flex flex-col gap-0.5 min-w-0`: `dt text-caption text-text-muted`,
`dd` số `text-title-3 font-bold font-numeric tabular-nums`, `dd` dòng phụ `text-caption text-text-muted`.

| Ô | Nguồn | Hiển thị (12/12/2026) | Khi `null` |
|---|---|---|---|
| Strain (trải hai cột) | `strain.value`, `strain.target` | Số `text-strain` `11,2`; dòng `mục tiêu 13,7–16,7 · chưa đạt` (hoặc `· đã đạt`); thanh như [`advice-card.md`](advice-card.md) mục 6.2 | `value = null`: số `—` `text-text-subtle`, không thanh. `target = null`: bỏ phần `mục tiêu …` và thanh chỉ có phần đã đạt |
| Bước | `steps` | `6.442` (`formatNumber`) | `—` |
| Phút vùng tim 2+ tuần này | `intensityWeek` | `102` + `span text-footnote text-text-muted` `/150`; dòng `còn 48 phút`, hoặc `đã đạt mục tiêu tuần` khi `remainingMin = 0` | `—`, dòng `Chưa đủ số ngày để tính` |
| Căng thẳng trung bình | `stressAvg` | `47` (làm tròn), dòng nhãn dải `Thấp` (dải §16.2: Nghỉ, Thấp, Vừa, Cao) | `—` |
| Năng lượng (Kinetiq) | `energyNow` | `34`, dòng nhãn dải `Đang cạn` | `—` |

- Tên ô Năng lượng ghi rõ `(Kinetiq)`: vòng Năng lượng trên đầu màn là Body Battery của Garmin (12/12 lúc 21:30: 20) nên
  hai số khác nhau là đúng, nhãn phải nói nguồn.
- Ô phút tuần đếm phút ở vùng tim 2 trở lên của các buổi tập từ Thứ Hai tới ngày xem (`doneMin`, Spec §10.5); mẫu số
  là mục tiêu phút trong hồ sơ, chưa đặt thì 150 ([`health-profile.md`](health-profile.md) §2). Nhãn ô là
  `INTENSITY_WEEK_LABEL`; tổng kết tuần và tin Telegram vẫn gọi là `Phút cường độ`.
- Màu dải Căng thẳng và Năng lượng **không** dùng trong ô; nhãn chữ mang dải (tránh thêm cặp màu trên `surface-raised`).
- Đọc ô: "Bước, 6.442". Thanh Strain có `aria-label` như mục 6.2 của `advice-card.md`.

## 3. Hoạt động trong ngày

`section aria-labelledby` với `h3 text-footnote font-semibold text-text-muted` `Hoạt động trong ngày`, rồi `ul`; mỗi
`summary.activities[i]` một `li flex items-center gap-3 min-h-touch`: ô biểu tượng 32 theo loại (bảng ở
[`today-screen.md`](today-screen.md) mục 6.2; hợp đồng chỉ có `label` nên FE chọn `Dumbbell` khi không biết loại, hoặc
luồng BE thêm loại sau); tên `text-body`; dòng phụ `text-footnote text-text-muted tabular-nums` nối bằng ` · ` giờ bắt
đầu (`startTime`), thời lượng và phút vùng 2+ của buổi (`09:17 · 1g33p · 24p vùng 2+`; buổi đi bộ nhẹ có thể là
`17:30 · 17p · 0p vùng 2+`). Phần `…p vùng 2+` là tổng z2–z5 của `activities[i].hrZones` (`activityZoneCaption`); buổi có
`hrZones` `null` hoặc vắng thì bỏ phần này, chỉ còn giờ và thời lượng. Bên phải Strain `text-body font-semibold
text-strain` + `text-caption text-text-muted` `Strain`. Dòng không bấm được.

`activities = []`: thay danh sách bằng `p text-footnote text-text-muted` `Không có buổi tập nào.`

### 3.1 Vùng nhịp tim trong ngày

Ngay dưới danh sách hoạt động, `div data-part="hr-zones" border-t border-border pt-3` chứa `HrZoneBars` bản `embedded`
(bỏ nền và lề của thẻ biểu đồ, tiêu đề theo kiểu `h3` của mục: `text-footnote font-semibold text-text-muted`), tiêu đề
`Vùng nhịp tim trong ngày`, `headingLevel={3}`. Năm hàng `Vùng 1`…`Vùng 5` lấy từ `summary.hrZones` (z1–z5, phút, cộng mọi
buổi tập trong ngày); dòng tổng mặc định `Tổng 1g22p trong năm vùng` (12/12; ngày 07/12 một buổi Boxing: `8/21/17/14/7` phút); hành vi chọn một vùng và lời đọc như thanh vùng ở
màn chi tiết buổi tập (`components/charts/hr-zone-bars.tsx`).

Ẩn cả khối (không có đường kẻ, không có tiêu đề) khi `hrZones` là `null`, vắng (tổng kết lưu trước khi có trường này)
hoặc năm vùng đều 0: ngày không có buổi tập, hoặc buổi tập không ghi số giây vùng (`hrZoneTimes` trả `null`).

## 4. Giờ đi ngủ và nhật ký

- **Giờ ngủ** (`bedtime ≠ null`, chỉ có với hôm nay): hàng `flex gap-3 border-t border-border pt-3`, ô biểu tượng
  `BedDouble`, chữ `text-body` `Nên đi ngủ lúc 22:30 để đủ 8g30p.` (giờ `font-semibold`). Nhu cầu `8g30p` lấy từ `figures`
  (nhãn `Nhu cầu ngủ`). `bedtime = null` (ngày đã qua): không có hàng.
- **Nhật ký** (`journal`):

| `journal` | Thể hiện |
|---|---|
| `missing`, hôm nay hoặc hôm qua trước 04:00 | Khối `bg-surface-raised border-border-strong rounded-md px-3.5 py-3` `flex items-center gap-3`: biểu tượng `NotebookPen` `text-text-muted`; tiêu đề `text-footnote font-semibold` `Chưa ghi nhật ký hôm nay`; mô tả `text-footnote text-text-muted` `Ghi trước khi ngủ để sáng mai có so sánh thói quen.`; `Link href="/nhat-ky"` tô `buttonVariants({ variant: "secondary", size: "sm" })` `Ghi ngay` |
| `missing`, ngày đã qua | Chỉ dòng chữ `Chưa ghi nhật ký ngày này.` (cạnh dòng hoạt động trống) |
| `filled` | Dòng `text-footnote text-text-muted` có `CircleCheck` 16px: `Đã ghi nhật ký hôm nay.` |
| `skipped` | Dòng có `CircleMinus` 16px: `Đã bỏ qua nhật ký hôm nay.` |

## 5. Headline mẫu

| Tình huống | Headline |
|---|---|
| Chưa đạt mục tiêu | `Strain 11,2, dưới mục tiêu 13,7` |
| Trong khoảng mục tiêu | `Strain 13,9, đúng mục tiêu` |
| Vượt trần | `Strain 17,4, trên mục tiêu 16,7` |
| Không có Strain | `Chưa có Strain hôm nay` |

## 6. Trạng thái và trình đọc

Tải, lỗi, ngoại tuyến: [`advice-card.md`](advice-card.md) mục 10. Ngày đã qua: `h2` `Tổng kết Thứ Sáu, 11/12`, không bộ
chọn, không hàng giờ ngủ (khối 4 ảnh `advice-states`: Strain 1,2 / 11,7–14,7, 2.911 bước, 144/300, Căng thẳng 20 Nghỉ,
Năng lượng 86 Dồi dào, không buổi tập, chưa ghi nhật ký). 00:00–06:59: `h2` `Tổng kết hôm qua` + `Khuyến nghị sáng nay
mở lúc 07:00`.

Thứ tự đọc: headline → ô số (cặp `dt`/`dd`) → "Hoạt động trong ngày, danh sách 2 mục" → vùng nhịp tim (nếu có) → giờ ngủ → nhật ký → chân thẻ.

## 7. Mẫu tin Telegram (chưa gửi)

```text
Tổng kết 12/12/2026
Strain 11,2, dưới mục tiêu 13,7–16,7
Bước 6.442 · phút cường độ tuần 175/300 (còn 125)
Căng thẳng trung bình 47 (Thấp) · Năng lượng Kinetiq 34 (Đang cạn)
Hoạt động: Strength Training 1g33p (Strain 8,2); Quan 2 Walking 17p (Strain 0,7)
Nên đi ngủ lúc 22:30 để đủ 8g30p.
Chưa ghi nhật ký hôm nay.
```

## 8. Checklist duyệt thiết kế

- [x] Đủ tám nội dung §10.8: Strain so với mục tiêu, bước, phút cường độ tuần, Căng thẳng trung bình, Năng lượng hiện tại,
      hoạt động trong ngày, nhật ký đã ghi chưa, giờ nên đi ngủ.
- [x] Mỗi trường `null` có cách hiện riêng (`—` kèm chữ, không bỏ trống).
- [x] Năng lượng ghi nguồn Kinetiq để không lẫn với vòng Garmin.
- [x] Không cuộn ngang, vùng chạm ≥ 44 (`Ghi ngay` 44 cao), chỉ cặp màu đã đo.
