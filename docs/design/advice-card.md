# Thẻ khuyến nghị theo khung giờ

Đặc tả giao diện thẻ khuyến nghị mới của màn Hôm nay (#153): ba khung giờ, bộ chọn khung, sáu phần có lý do kèm
số, khối kê bài, dải an toàn, cảnh báo chủ động, bản lùi khi chưa có dữ liệu đêm qua, nhãn nguồn, mẫu tin Telegram.
Dữ liệu là trường `advice` (`DayAdvice`, [`packages/contracts/src/advice.ts`](../../packages/contracts/src/advice.ts))
của `GET /api/today`; luật sinh nội dung ở [Spec công thức](../health-metrics-formula-spec.md) §10.8–§10.10. Tổng kết
ngày (khung tối) ở [`evening-summary.md`](evening-summary.md). Vị trí trên màn ở [`today-screen.md`](today-screen.md)
mục 1 và 11.

Không có token mới và không có cặp màu mới: mọi cặp dưới đây đã đo trong [`contrast-report.md`](contrast-report.md)
(chạy `node docs/design/contrast-check.mjs` ngày 15/12/2026: 143/143 cặp đạt).

Mockup HTML tĩnh và ảnh `@2x` ở
[`plans/261215-1908-151-157-e8-recommendations-habit-impact/design/`](../../plans/261215-1908-151-157-e8-recommendations-habit-impact/design/):

| Ảnh (`-402.png`, `-430.png`, `-402-full.png`) | Ca | Dữ liệu |
|---|---|---|
| `advice-morning` | Khung sáng 08:40, sáu phần | Thật, Thứ Bảy 12/12/2026 |
| `advice-training` | Khung chiều 18:10, còn thiếu Strain | Thật, 12/12/2026 |
| `advice-evening` | Khung tối 21:30, tổng kết ngày | Thật, 12/12/2026 |
| `advice-fallback` | Chưa có dữ liệu đêm qua | Thật, trạng thái sáng 15/12/2026 |
| `advice-alert-safety` | Cảnh báo "khuyên đi khám" + dải an toàn + kê bài theo gắng sức | Ca dựng trên nền số 12/12 |
| `advice-states` | Đang tải, lỗi, khung chiều đã đạt (03/12), ngày đã qua (11/12), tiêu điểm, bản trợ lý viết | Thật trừ hai khối tải và lỗi |

Số đo (Playwright, safe-area máy thật chèn bằng CSS) ở `design/measurements.json`; chạy lại bằng
`design/render-screenshots.cjs`.

## 1. Khi nào hiện thẻ nào

| Điều kiện (`TodayResponse`) | Thẻ |
|---|---|
| `advice` vắng hoặc `null` (API cũ, chưa dựng được) | Thẻ cũ `RecommendationCard` ([`today-screen.md`](today-screen.md) mục 3), không đổi |
| `advice.window = "morning"` | Thẻ này, sáu phần (mục 4) |
| `advice.window = "training"` | Thẻ này, khối Strain đã đạt (mục 6) + một phần `training` |
| `advice.window = "evening"` | Thẻ này, thân là tổng kết ngày ([`evening-summary.md`](evening-summary.md)) |

Khung đang xem lấy từ URL `?khung=sang|chieu|toi` (ghép với `?ngay=`), gửi lên API là `window=morning|training|evening`.
Không có tham số thì API trả khung hiện tại theo giờ Việt Nam. `?khung=` trỏ vào khung chưa tới (API trả 400) thì trang
chuyển hướng về URL không có `khung`, như cách xử lý `?ngay=` tương lai.

| Ngày đang xem, giờ mở | `h2` của thẻ | Bộ chọn |
|---|---|---|
| Hôm nay 07:00–15:59 | `Khuyến nghị sáng nay` | Sáng (đang xem) · Chiều khoá · Tối khoá |
| Hôm nay 16:00–20:59 | `Khuyến nghị chiều nay` | Sáng · Chiều (đang xem) · Tối khoá |
| Hôm nay 21:00–23:59 | `Tổng kết hôm nay` | Sáng · Chiều · Tối (đang xem) |
| Hôm nay 00:00–06:59 (`advice.date` = hôm qua) | `Tổng kết hôm qua` | Không hiện; dưới `h2` có `p text-caption text-text-subtle` `Khuyến nghị sáng nay mở lúc 07:00` |
| Ngày đã qua | `Tổng kết Thứ Sáu, 11/12` (cùng quy tắc nhãn với bộ chọn ngày) | Không hiện (`availableWindows` chỉ có `evening`) |

Bộ chọn chỉ hiện khi `advice.date` là hôm nay **và** ngày đó đã qua 07:00. Khung nằm trong `availableWindows` là liên
kết; khung không nằm trong đó là ô khoá.

## 2. Giải phẫu

```text
┌ section#khuyen-nghi (Card bg-surface rounded-lg p-4 gap-3) ───────────────┐
│ ┌ Cảnh báo (chỉ khi advice.alerts có mã) ─────────────────────────────┐   │ data-part="alert"
│ │ [ống nghe] Nên kiểm tra với bác sĩ                                   │   │
│ │            SpO2 khi ngủ 89% → 88% hai đêm liền, dưới mức 90%.        │   │
│ └──────────────────────────────────────────────────────────────────────┘   │
│ Khuyến nghị sáng nay                               [✓ Hồi phục tốt]        │ data-part="header"
│ ┌ Sáng 07:00 ┐ ┌🔒 Chiều 16:00┐ ┌🔒 Tối 21:00┐                            │ data-part="windows"
│ Hồi phục tốt: được tập chất lượng                                         │ data-part="headline"
│ ┌ Bản lùi "Chưa có dữ liệu đêm qua" (mục 8) ───────────────────────────┐   │ data-part="fallback"
│ ┌ Dải an toàn (chỉ khi advice.safety có mã, mục 7) ─────────────────────┐   │ data-part="safety"
│ [T] Hoạt động                                                             │ data-part="section" kind=training
│     ┌ Boxing 45–60 phút ─────────────────────────┐                       │ data-part="prescription"
│     │ Cường độ        Vùng 4 · 151–168 nhịp/phút │                       │
│     │ Strain mục tiêu 13,7–16,7                  │                       │
│     └────────────────────────────────────────────┘                       │
│     Được tập buổi chất lượng, có quãng vùng 4–5.                          │ lines
│     ▏Vì sao: Hồi phục cao và tải tập đang cân bằng.                       │ data-part="reason"
│     ▏[Hồi phục 93%] [Tải 7/28 ngày 1,04] [Boxing 28 ngày 5 buổi]          │ figures
│ ───────────────────────────────────────────────────────────────────────── │
│ [D] Dinh dưỡng và nước … [N] Giấc ngủ … [H] Hồi phục … [C] Căng thẳng …   │
│ [Q] Thói quen …                                                           │
│ ───────────────────────────────────────────────────────────────────────── │
│ Viết theo luật · 08:32                       Không thay lời khuyên của bác sĩ │ data-part="source"
└───────────────────────────────────────────────────────────────────────────┘
```

| Phần | Thành phần, lớp | Ghi chú |
|---|---|---|
| Vỏ | `<section id="khuyen-nghi" aria-labelledby="khuyen-nghi-tieu-de" data-slot="advice" data-window>` bọc `Card` | Thẻ không bấm được |
| Hàng đầu | `CardHeader` `flex items-start justify-between gap-3`; `h2#khuyen-nghi-tieu-de` `text-footnote font-semibold text-text-muted`; phải là badge Hồi phục như [`today-screen.md`](today-screen.md) mục 3.2 | Badge lấy từ `scores.recovery`, không từ `advice` |
| Bộ chọn khung | Mục 3 | |
| Headline | `p text-headline text-text` = `advice.headline` | Tối đa 36 ký tự (một dòng ở 338px) |
| Danh sách phần | `div.flex.flex-col`; mỗi phần `section aria-labelledby` `flex gap-3 py-3.5 border-t border-border` (phần đầu không viền, `pt-0.5`) | Thứ tự đúng `advice.sections` |
| Ô biểu tượng | `size-8 rounded-sm bg-surface-raised text-text-muted`, biểu tượng `size-5` `aria-hidden` | Bảng biểu tượng mục 4.1 |
| Tiêu đề phần | `h3 text-footnote font-semibold text-text-muted pt-1.5` = `section.title` | `pt-1.5` để chữ ngang giữa ô biểu tượng 32 |
| Cột nội dung | `flex min-w-0 flex-1 flex-col gap-2` | |
| Dòng việc | `ul flex flex-col gap-1.5`, `li text-body text-text` = `section.lines[i]` | 1–4 dòng, không cắt chữ |
| Lý do | Mục 5 | |
| Chân thẻ | `p flex justify-between gap-2 border-t border-border pt-2.5 text-caption text-text-subtle` | Mục 9 |

Khoảng cách: con của `Card` cách nhau `gap-3` (12); trong một phần `gap-2` (8); giữa hai phần là viền 1px và `py-3.5`.

## 3. Bộ chọn khung `Sáng · Chiều · Tối`

`nav aria-label="Khung giờ của lời khuyên"` `grid grid-cols-3 gap-1 p-1 rounded-md bg-bg border border-border`.

| Ô | Phần tử | Lớp | Nội dung |
|---|---|---|---|
| Khung xem được, không đang xem | `Link href="?khung=sang" scroll={false}` (giữ `ngay`) | `h-touch rounded-sm flex items-center justify-center gap-1.5 text-footnote font-semibold text-text-muted` + `focusRing` + `pressFeedback`; nhấn: `bg-surface-pressed` | `Sáng` + `span.font-normal.tabular-nums` `07:00` |
| Khung đang xem | Như trên + `aria-current="page"` | `bg-action text-on-action` | |
| Khung chưa tới | `span role="link" aria-disabled="true" tabIndex={0}` | `text-text-subtle font-normal`, biểu tượng `Lock` 14px `aria-hidden` trước chữ; không đổi nền khi nhấn, không chuyển trang | `🔒 Tối 21:00` |
| Đang chuyển khung | Ô vừa bấm thành `aria-current` ngay (optimistic); thân thẻ dưới bộ chọn thay bằng khung xương mục 10 với `aria-busy="true"` | | |

- Nhãn `Sáng 07:00` (cả giờ) cũng là chỗ báo khung mở lúc nào, nên ô khoá không cần chú thích riêng. Ô khoá đọc:
  "Tối, mở lúc 21:00, mờ" (`aria-label="Tối, mở lúc 21:00"` + `aria-disabled`).
- Mỗi ô 44 cao, rộng khoảng 109 ở 402 (`(338 − 8 − 8) / 3`). Chữ dài nhất `🔒 Chiều 16:00` khoảng 96px, vừa một dòng.
- Màu không là tín hiệu duy nhất: ô đang xem đổi nền sáng và có `aria-current`, ô khoá có biểu tượng khoá.
- Bấm ô khoá không làm gì; không hiện toast.
- Đổi khung là điều hướng thật (`router.push`, `scroll: false`): Quay lại của trình duyệt về khung trước.

## 4. Sáu phần của khung sáng

### 4.1 Biểu tượng và tên đọc theo `kind`

| `kind` | Biểu tượng `lucide-react` | Tên đọc `sr-only` (đã có ở `h3`) | `title` mẫu từ API |
|---|---|---|---|
| `training` | `Dumbbell` | Hoạt động | `Hoạt động` (khung chiều: `Tập luyện`) |
| `nutrition` | `Utensils` | Dinh dưỡng và nước | `Dinh dưỡng và nước` |
| `sleep` | `BedDouble` | Giấc ngủ | `Giấc ngủ` |
| `recovery` | `BatteryCharging` | Hồi phục | `Hồi phục` |
| `stress` | `Wind` | Căng thẳng | `Căng thẳng` |
| `habits` | `ListChecks` | Thói quen | `Thói quen` |

Phần `habits` thêm một liên kết cuối cột: `Link href="/nhat-ky/thoi-quen"` tô `buttonVariants({ variant: "ghost", size: "sm" })`
`-ml-3.5 self-start`, chữ `Xem tác động thói quen` + `ChevronRight` 16px (44 cao).

### 4.2 Nội dung mẫu (khung sáng 12/12/2026, số thật)

| Phần | Dòng | Lý do (`reason.text`) | `figures` (`label` · `display`) |
|---|---|---|---|
| Hoạt động | Kê bài `Boxing 45–60 phút`, `Vùng 4 · 151–168 nhịp/phút`, `Strain mục tiêu 13,7–16,7`; `Được tập buổi chất lượng, có quãng vùng 4–5.`; `Còn thiếu 6 phút cường độ để đạt 150 phút tuần này.` | Hồi phục cao và tải tập đang cân bằng. | Hồi phục · 93% · Tải 7/28 ngày · 1,04 · Boxing 28 ngày · 5 buổi · Cường độ tuần · 144/150 phút |
| Dinh dưỡng và nước | `Uống khoảng 2.025 ml nước.` `Ăn bữa có tinh bột và đạm 1–2 giờ trước buổi tập.` `Bữa có đạm trong 1 giờ sau tập.` | Nước tính theo cân nặng, chưa cộng giờ tập hôm nay. | Cân nặng 29/11 · 67,5 kg · Mỗi kg · 30 ml |
| Giấc ngủ | `Nên đi ngủ lúc 22:30 để đủ 8g30p.` `Nợ ngủ 1g33p: lên giường sớm hơn 30 phút trong 3 đêm.` `Giữ giờ dậy cố định, kể cả cuối tuần.` | Đêm qua ngủ dài nhưng giờ ngủ các đêm còn lệch nhau. | Ngủ đêm qua · 9g05p · Garmin · 90 · Độ đều · 25% · Nợ ngủ · 1g33p |
| Hồi phục | `Chưa cần ngày nghỉ; giữ nhịp sinh hoạt như hôm qua.` | HRV và nhịp tim nghỉ đều tốt hơn nền 28 ngày. | HRV đêm qua · 64 ms · Nền HRV · 54 ms · Nhịp tim nghỉ · 46 bpm · Nền · 52 bpm |
| Căng thẳng | `Khung tập trung tốt 10:14–13:14.` `Căng thẳng hôm qua thấp, chưa cần bài thở riêng.` | Căng thẳng hôm qua dưới nền của bạn. | Hôm qua · 20 · Nghỉ · Nền 28 ngày · 40 · Dậy lúc · 08:14 |
| Thói quen | `Chưa có thói quen nào đủ dữ liệu để thấy liên quan. Ghi nhật ký tối nay để bắt đầu so sánh.` | Cần ít nhất 5 lần có và 5 lần không có một thói quen. | Ngày đã ghi, 90 ngày · 0 |

Nguồn số: `scores` 1.8.0 ngày 12/12 (Hồi phục 93,26; HRV 64, nền 54; nhịp nghỉ 46, nền 52; ngủ 545 phút, nhu cầu 510,
giờ ngủ 22:30, độ đều 25,3, nợ 93,3 phút; Strain mục tiêu 13,69–16,69, ACWR 1,036), `sleeps.vendor_score` 90,
`source_hr_profiles` (vùng 2 từ 119, vùng 3 từ 138, vùng 4 từ 151, vùng 5 từ 169), `derived_days` stress 11/12 = 20,3
(nền 28 ngày 39,7), `body_measurements` 67,5 kg ngày 29/11, `activities` 28 ngày có 5 buổi boxing, phút cường độ tuần
từ 07/12 tới 11/12 là 144. Câu `lines`, `reason.text` là mẫu cho luồng BE viết `copy.ts`; ở khung có thói quen `clear`,
dòng thói quen theo mẫu ở [`habit-impact.md`](habit-impact.md) mục 4.

### 4.3 Giới hạn độ dài (ràng buộc cho mẫu câu luật và lời trợ lý)

| Trường | Giới hạn | Lý do |
|---|---|---|
| `headline` | 36 ký tự | Một dòng `text-headline` trong 338px |
| `lines[i]` | 90 ký tự | Tối đa ba dòng `text-body` trong 282px (cột nội dung ở 402) |
| `reason.text` | 80 ký tự, **không lặp số đã có trong `figures`** | Số nằm ở chip; câu chỉ nói xu hướng ("tốt hơn nền", "còn dưới mục tiêu") |
| `figures[i].label` | 24 ký tự | Chip một dòng |
| `figures[i].display` | 16 ký tự | |
| Số chip mỗi phần | 1–4 | Nhiều hơn 4 làm khối lý do cao hơn dòng việc |

Giao diện không cắt chữ; vượt giới hạn chỉ làm thẻ cao hơn.

### 4.4 Dòng vùng tim theo mục tiêu thể lực (khung sáng)

Phần Hoạt động của bản sáng có một dòng nói vì sao hôm nay chọn vùng tim này, dựng từ
`recommendation.facts.zoneGuidance` (`ZoneGuidance`, [`packages/contracts/src/advice.ts`](../../packages/contracts/src/advice.ts))
bằng `zoneGuidanceTodayLine` của `@kinetiq/scoring`; luật chọn vùng ở [Spec công thức](../health-metrics-formula-spec.md)
§10.5a, mục tiêu thể lực đặt ở hồ sơ ([`health-profile.md`](health-profile.md) §4.2). Kê bài (mục 6.1) dùng cùng
`focusZone` nên vùng trong dòng này khớp vùng của kê bài. Dòng là một `lines[i]` thường, nằm cuối phần, mở bằng
`Mục tiêu {Duy trì | Tăng cường | Biohacking}`:

| `reason` | Câu mẫu |
|---|---|
| `base_deficit`, `tempo_deficit`, `hard_deficit` | `Mục tiêu Duy trì: vùng 1–2 tuần này 67%, cần 75%; hôm nay ưu tiên vùng 2` (12/12/2026, số thật). Biohacking thiếu nhóm cao: `…; hôm nay ưu tiên 4 × 4 phút vùng 5`. Nhóm đủ tỷ lệ nhưng thiếu phút: `Mục tiêu Duy trì: vùng 1–2 chưa đủ 75% số phút mục tiêu tuần; hôm nay ưu tiên vùng 2` |
| Lý do thiếu, tuần chưa có phút (`actualPct = null`) | `Mục tiêu Duy trì: tuần này chưa có phút tập, bắt đầu bằng vùng 2` |
| `yellow` | `Mục tiêu Tăng cường: hồi phục vừa nên giữ vùng 2, để buổi nặng cho ngày xanh` |
| `vo2max_due` (Biohacking, tuần chưa có buổi ≥ 10 phút vùng 5, hôm qua không tập nặng) | `Mục tiêu Biohacking: tuần này chưa có buổi VO2max; hôm nay 4 × 4 phút vùng 5` |
| `build_load` (Tăng cường, ACWR < 0,8) | `Mục tiêu Tăng cường: tải tập đang giảm, buổi vùng 2 dài hơn để kéo tải lên` |
| `base_deficit` của Biohacking có bảng kiểm | Nói theo liều tập thay cho tỷ lệ: `Mục tiêu Biohacking: vùng 2 tuần này 54/180 phút, buổi vùng 2 dài 0/3; hôm nay ưu tiên vùng 2` |
| `balanced` | `Mục tiêu Duy trì: phân bố vùng tim tuần này đã cân đối, giữ vùng 2`; Biohacking có bảng kiểm: `Mục tiêu Biohacking: đã đủ liều vùng 2 và VO2max tuần này, giữ buổi vùng 2 duy trì` |
| `recovery`, `load_high` | Không có dòng: dải an toàn và kê bài đã nói việc cần làm |

Câu Biohacking theo liều tập cần `recommendation.facts.checklist` (`TrainingChecklist`, cùng tệp hợp đồng); web truyền
`zoneGuidanceTodayLine(zoneGuidance, checklist)`. Bản lưu chưa có `checklist` thì Biohacking nói theo tỷ lệ vùng như các
mục tiêu khác. Ngày `vo2max_due`, phần Hoạt động của bản dựng mới còn có `Kết thúc trước 19:30 để không ảnh hưởng giấc
ngủ`, Biohacking vùng 2 có `Nói chuyện được thành câu, thở bằng mũi`, và Thứ Sáu–Chủ nhật có `Tuần này còn thiếu 1 buổi
sức mạnh`; ba dòng này do `@kinetiq/scoring` đưa vào `lines`, web không dựng lại.

Khi nào có dòng: khung sáng của đúng ngày đang xem, không phải bản lùi (mục 8.2), `zoneGuidance ≠ null` và lý do không
phải an toàn. Khung chiều, khung tối và ngày đã qua không có dòng.

Không lặp: bản sáng dựng từ luật đã có sẵn dòng này trong `lines` của phần Hoạt động. Web
(`morningZoneLine` ở `components/today/advice-logic.ts`) chỉ thêm dòng khi phần Hoạt động chưa có dòng nào mở bằng
`Mục tiêu {nhãn}`: bản lưu dựng trước khi có `zoneGuidance`, hoặc dòng bị bỏ vì phần đã đủ số dòng tối đa.

## 5. Khối "Vì sao" (lý do kèm số)

`div data-part="reason"` `flex flex-col gap-1.5 border-l-2 border-border-strong pl-2.5`:

- Câu: `p text-footnote text-text-muted`, mở bằng `b.font-semibold.text-text` `Vì sao:` rồi `reason.text`.
- Chip số: `div flex flex-wrap gap-1.5`; mỗi `figures[i]` là `span` `inline-flex items-baseline gap-1 h-6 px-2 rounded-xs
  bg-surface-raised text-caption max-w-full`: nhãn `text-text-muted`, giá trị `font-numeric font-semibold tabular-nums
  text-text`. Chip không bấm được.
- Luôn mở, không thu gọn: tiêu chí nghiệm thu yêu cầu thấy lý do kèm số ở mọi phần.
- Viền trái `border-strong` (3,54:1 trên `surface-raised`, 3,88:1 trên `surface`) là dấu nhóm, không mang nghĩa riêng.

Lời đọc: "Vì sao: Hồi phục cao và tải tập đang cân bằng. Hồi phục 93%. Tải 7/28 ngày 1,04. …" (mỗi chip một câu,
nối bằng dấu chấm trong `sr-only`; phần nhìn thấy `aria-hidden` để không đọc "1,04" thành "một phẩy không bốn" lạc
ngữ cảnh). Hai mốc số đặc biệt: `7g12p` đọc "7 giờ 12 phút", `93%` đọc "93 phần trăm".

## 6. Khối kê bài và Strain đã đạt

Có buổi tập AI soạn thì khối này hiện buổi đó thay kê bài của luật: [`advice-insight.md`](advice-insight.md) mục 1b.

### 6.1 Kê bài (`advice.prescription`, nằm trong phần `training`, trước `lines`)

`div data-part="prescription"` `rounded-md bg-surface-raised p-3 flex flex-col gap-2`:

| Hàng | Nguồn | Hiển thị |
|---|---|---|
| Tiêu đề | `label`, `durationMin` | `p text-body font-semibold`: `Boxing 45–60 phút` (`formatRange(min, max)` + ` phút`; `min = max` thì `40 phút`) |
| Cường độ, `mode = "hr"` | `zone`, `bpm` | `Vùng 4 · 151–168 nhịp/phút` |
| Cường độ, `mode = "rpe"` | `zone`, `rpe`, `talkTest` | `Gắng sức 2–3/10`, thêm ` · vẫn nói chuyện được thành câu` khi `talkTest`; **không** hiện nhịp/phút |
| Strain mục tiêu | `targetStrain` | `{min, max}` → `Strain mục tiêu 13,7–16,7`; `min = null` → `Strain tối đa 8,0`; `null` (dưới 18 tuổi) → không có hàng. Khung chiều đổi nhãn thành `Strain mục tiêu cả ngày`. Giá trị `text-strain` |

Các hàng là `dl grid grid-cols-2 gap-x-3 gap-y-2`; mỗi cặp là `div flex flex-col gap-0.5`, `dt text-caption
text-text-muted`, `dd text-footnote font-semibold tabular-nums`. Hàng cường độ trải hai cột (`col-span-2`) vì chuỗi
nhịp/phút dài. `label` phải là tên môn hay tên bài (`Boxing`, `Đạp xe`, `Giãn cơ`), không chứa thời lượng.

### 6.2 Strain đã đạt (chỉ khung chiều, khi `prescription.strainSoFar ≠ null`)

Nằm giữa headline và phần `training`. `div data-part="strain-progress" flex flex-col gap-2`:

- Hàng số: `span text-title-2 font-numeric text-strain` `11,2` + `span text-footnote text-text-muted` `Strain đã đạt ·
  mục tiêu 13,7–16,7`. Đã đạt (`strainSoFar ≥ targetStrain.min`, hoặc `≥ max` khi `min = null`): thêm `Badge tone="neutral"
  size="sm" icon={<Check />}` `Đã đạt` ở cuối hàng.
- Thanh: `div role="img"` cao 10, `rounded-full bg-ring-track`, thang 0–21. Phần đã đạt `bg-strain` rộng
  `strainSoFar / 21`. Khoảng mục tiêu là khung viền `border-2 border-text-subtle rounded-xs` cao 18 (tràn 4 trên dưới),
  từ `min/21` tới `max/21`. `strain` trên `ring-track` 5,67:1, `text-subtle` trên `ring-track` 4,93:1.
- Dưới thanh: `text-caption text-text-subtle` `0` · `khung là mục tiêu` · `21` (`aria-hidden`).
- `aria-label` của thanh: "Strain đã đạt 11,2 trên thang 21, mục tiêu từ 13,7 đến 16,7" (+ ", đã đạt").
- Headline mẫu: còn thiếu `Còn 2,5 Strain nữa là tới mục tiêu` (hiệu `min − strainSoFar`, một chữ số thập phân); đã
  đạt `Đã đạt Strain mục tiêu`, kê bài `Giãn cơ 10 phút` vùng 1, dòng `Đã đạt Strain mục tiêu, buổi tối nên giãn cơ 10 phút.`
  (ảnh `advice-states`, ca 03/12/2026: Strain 11,5, mục tiêu 9,3–12,3).

## 7. Dải an toàn (`advice.safety`)

Hiện khi `safety.length > 0`, ngay dưới headline (và dưới bản lùi nếu có).

`div data-part="safety"` `flex gap-3 items-start rounded-md bg-surface-raised px-3.5 py-3`: biểu tượng `ShieldCheck` 20px
`text-text-muted`; cột chữ:

- Tiêu đề `p text-footnote font-semibold`: `Đã điều chỉnh theo hồ sơ: ` + nhãn ngắn của các mã, nối `, `, bỏ trùng, theo
  thứ tự bảng dưới.
- Danh sách `ul text-footnote text-text-muted`, mỗi `safety[i].note` một `li` có gạch đầu dòng `–` `text-text-subtle`.
- Liên kết `Xem hồ sơ an toàn` + `ChevronRight` tô `ghost sm`, `href="/toi#gioi-han"` (44 cao, `-ml-3.5 -mb-2.5`).

| Mã | Nhãn ngắn |
|---|---|
| `injury_knee`, `injury_ankle`, `injury_lower_back`, `injury_shoulder`, `injury_wrist`, `injury_other` | `đầu gối`, `cổ chân`, `lưng dưới`, `vai`, `cổ tay`, `chấn thương khác` |
| `hr_medication` | `thuốc ảnh hưởng nhịp tim` |
| `condition_cardio` | `tim mạch, huyết áp` |
| `condition_diabetes` | `tiểu đường` |
| `condition_asthma` | `hen, COPD` |
| `pregnancy` | `thai kỳ` |
| `under_18` | `dưới 18 tuổi` |

Ví dụ (ảnh `advice-alert-safety`): tiêu đề `Đã điều chỉnh theo hồ sơ: đầu gối, thuốc ảnh hưởng nhịp tim`; ghi chú
`Đầu gối phải: không chạy, nhảy; dừng nếu đau tăng.`, `Dùng mức gắng sức thay cho nhịp/phút.` Chi tiết vùng (`đầu gối
phải`) đến từ `note` do BE dựng từ ghi chú chấn thương; FE không ghép ghi chú của hồ sơ vào tiêu đề. Dải không bao giờ
nêu tên thuốc, liều hay chẩn đoán.

## 8. Cảnh báo chủ động và bản lùi

### 8.1 Cảnh báo ở đầu thẻ (`advice.alerts`)

Dùng lại khối cảnh báo §9 của [`today-screen.md`](today-screen.md) mục 3.4 (một khối, mã ưu tiên cao nhất làm tiêu đề,
mã khác thêm dòng), nay là phần tử **đầu tiên** của thẻ, trên hàng `h2`. Thêm mức mới đứng trên mọi mức cũ:

| Mã | Mức | Nền, viền, biểu tượng | Tiêu đề | Mô tả |
|---|---|---|---|---|
| `spo2_low` | Khuyên đi khám | `bg-recovery-low-soft border-danger`, `Stethoscope` `text-danger` | `Nên kiểm tra với bác sĩ` | `SpO2 khi ngủ 89% → 88% hai đêm liền, dưới mức 90%.` rồi `Đồng hồ đo ở cổ tay có sai số; hôm nay chỉ vận động nhẹ.` |
| `rhr_very_high` | Khuyên đi khám | như trên | `Nên kiểm tra với bác sĩ` | `Nhịp tim nghỉ 63 → 64 → 66 bpm ba ngày liền, cao hơn nền 52 bpm từ 10 trở lên.` |
| `illness` | Cảnh báo | như mục 3.4 cũ (`TriangleAlert`) | `Cảnh báo: có dấu hiệu sắp ốm` | như cũ |

Thứ tự ưu tiên: `spo2_low` → `rhr_very_high` → `illness` → `hrv_low_streak` → `rhr_high_streak` → `resp_high`. Câu không
nêu bệnh. Khi có mã khuyên đi khám, headline của luật là `Nên kiểm tra SpO2 với bác sĩ` hoặc `Nên kiểm tra nhịp tim nghỉ
với bác sĩ`. Số trong ví dụ `spo2_low` và `rhr_very_high` là ca dựng (admin chưa từng có hai mã này).

Cảnh báo chủ động (`proactive_alerts`) **không** có thành phần riêng trên màn: cùng mã đã nằm trong `advice.alerts` của
ngày đó. Bảng này chỉ để gửi Telegram (mục 12.2).

### 8.2 Bản lùi "Chưa có dữ liệu đêm qua"

Khi nào: khung sáng của hôm nay và `today.scores.recovery.value = null` với cờ `no_main_sleep` hoặc `missing_hrv`
(trạng thái thật của admin sáng 15/12/2026: lần đồng bộ cuối 13/12 lúc 19:34, ngày 13/12 và 14/12 có hai cờ này).

- Badge `Badge tone="neutral" size="sm" icon={<CircleSlash />}` `Chưa có Hồi phục` (như thẻ cũ).
- Khối `div data-part="fallback"` cùng khuôn khối cảnh báo, `bg-surface-raised border-border-strong`, biểu tượng
  `RefreshCw` `text-text-muted`, không có `role`:

| Cờ | Tiêu đề | Mô tả |
|---|---|---|
| `no_main_sleep` | `Chưa có dữ liệu đêm qua` | `Lần đồng bộ gần nhất 13/12 lúc 19:34. Bấm Đồng bộ ngay ở trên; trong lúc chờ, lời khuyên dưới đây dùng số gần nhất có ngày đi kèm.` |
| chỉ `missing_hrv` | `Đêm qua thiếu HRV` | `Chưa tính được Hồi phục. Lời khuyên dưới đây dùng số gần nhất có ngày đi kèm; đeo đồng hồ khi ngủ để có gợi ý sáng mai.` |

- Sáu phần vẫn hiện (hợp đồng bắt buộc). Số lấy từ ngày gần nhất có dữ liệu và **nhãn chip mang ngày**: `HRV gần nhất 12/12`
  · `64 ms`, `Hồi phục 12/12` · `93%`. Headline mẫu `Tập vừa sức tới khi có số đêm qua`. Kê bài vùng 2, không Strain mục tiêu.
- Không thêm nút đồng bộ thứ hai trong thẻ: nút **Đồng bộ ngay** nằm ngay trên bốn vòng.
- Đo: đáy dòng đầu phần Hoạt động ở 747 (402×874), 726 (430×932), vẫn trên thanh đáy (776, 834).

## 9. Chân thẻ: nguồn và giờ

| `source` | Chữ trái | Biểu tượng |
|---|---|---|
| `rules` | `Viết theo luật · 08:32` | không |
| `llm` | `Viết bởi trợ lý · 08:32` | `Sparkles` 14px `aria-hidden` |

Giờ là `formatTime(generatedAt)`; ngày khác hôm nay thì `15/12 07:40`. Chữ phải luôn là `Không thay lời khuyên của bác sĩ`.
`text-subtle` trên `surface` 6,29:1.

## 10. Trạng thái

| Trạng thái | Thể hiện |
|---|---|
| Mặc định | Như mục 2 |
| Nhấn ô khung | `bg-surface-pressed` + `scale-(--press-scale)` 100ms; ô đang xem giữ `bg-action` |
| Tiêu điểm | `focusRing` (outline 2px `focus`, cách 2px) quanh ô khung, liên kết `Xem tác động thói quen`, `Xem hồ sơ an toàn`; `focus` trên `bg` 10,79:1 |
| Vô hiệu | Ô khung chưa tới (mục 3); không có nút vô hiệu khác |
| Đang tải lần đầu | Khung xương của `today-screen.md` mục 4.1 cho thẻ đổi thành: hàng đầu (`Skeleton` `w-36 h-4.5` + `w-24 h-6`), khối bộ chọn `h-13.5 rounded-md`, headline `h-6 w-4/5`, một khối `h-30 rounded-md`; giữ `LoadingState` (`role="status"`, `Đang tải lời khuyên sáng nay…`) |
| Đang đổi khung | Hàng đầu và bộ chọn giữ nguyên; phần dưới bộ chọn thay bằng headline + khối khung xương, `aria-busy="true"` trên `section` |
| Lỗi tải `advice` (API trả lỗi riêng phần này, hoặc đổi khung lỗi) | Dưới bộ chọn: khối `role="alert"` cùng khuôn bản lùi, biểu tượng `CircleAlert`, tiêu đề `Chưa tải được lời khuyên`, mô tả `Máy chủ Kinetiq chưa phản hồi. Điểm trong ngày vẫn đúng, hãy thử lại sau ít phút.`, `Button variant="secondary" size="sm"` `Thử lại` (`router.refresh()`) |
| Lỗi toàn màn | Như `today-screen.md` mục 4 (thẻ không hiện) |
| Ngoại tuyến | Banner chung; thẻ hiện bản lưu; ô khung khác bản đang lưu thành ô khoá với `aria-label` "…, cần kết nối mạng" |
| Có cảnh báo | Mục 8.1 |
| Có hồ sơ an toàn | Mục 7 |
| Chưa có dữ liệu đêm qua | Mục 8.2 |

## 11. Trình đọc màn hình

| Phần tử | Tên đọc |
|---|---|
| Thẻ | `section` "Khuyến nghị sáng nay, vùng" |
| Bộ chọn | `nav` "Khung giờ của lời khuyên"; liên kết "Sáng 07:00, trang hiện tại"; ô khoá "Chiều, mở lúc 16:00, mờ" |
| Cảnh báo | Đọc trước `h2` theo thứ tự tài liệu; chuỗi số có bản `sr-only` "SpO2 khi ngủ hai đêm gần nhất: 89 phần trăm, rồi 88 phần trăm, dưới mức 90." |
| Mỗi phần | `section aria-labelledby` trỏ `h3` ("Hoạt động, tiêu đề cấp 3"); dòng là `ul` |
| Kê bài | `dl` đọc theo cặp: "Cường độ, Vùng 4, 151 đến 168 nhịp mỗi phút"; khoảng số có `sr-only` "từ 151 đến 168" |
| Strain đã đạt | `role="img"` với `aria-label` mục 6.2 |
| Lý do | Mục 5 |
| Dải an toàn | Văn bản thường; liên kết "Xem hồ sơ an toàn" |
| Chân thẻ | Văn bản thường |

Đổi khung xong, tiêu điểm ở lại ô khung vừa bấm; vùng `aria-live="polite"` `sr-only` đọc headline mới.

## 12. Mẫu tin Telegram (chưa gửi, chữ thường)

Dựng từ **cùng** bản lưu của khung sáng (`recommendations`), cùng số và cùng định dạng với thẻ: `formatNumber`,
`formatDuration`, `formatTime`, dấu `–` cho khoảng, `→` cho chuỗi, `−` (U+2212) cho số âm. Không Markdown, không
emoji, không liên kết rút gọn. Mỗi số trong tin phải có trong `figures`, `prescription` hoặc `facts` (luồng BE có test
so khớp từng số).

### 12.1 Lời khuyên buổi sáng

```text
Sáng 12/12/2026 · Hồi phục 93% (Hồi phục tốt)
Hồi phục tốt: được tập chất lượng

Hoạt động: Boxing 45–60 phút, vùng 4 (151–168 nhịp/phút), Strain mục tiêu 13,7–16,7. Còn thiếu 6 phút cường độ để đạt 150 phút tuần này.
Dinh dưỡng và nước: uống khoảng 2.025 ml nước; ăn bữa có tinh bột và đạm 1–2 giờ trước buổi tập; bữa có đạm trong 1 giờ sau tập.
Giấc ngủ: nên đi ngủ lúc 22:30 để đủ 8g30p. Nợ ngủ 1g33p: lên giường sớm hơn 30 phút trong 3 đêm.
Hồi phục: HRV đêm qua 64 ms, nền 54 ms; nhịp tim nghỉ 46 bpm, nền 52 bpm.
Căng thẳng: khung tập trung tốt 10:14–13:14.
Thói quen: chưa có thói quen nào đủ dữ liệu.

Viết theo luật. Không thay lời khuyên của bác sĩ.
```

Có dải an toàn: thêm dòng `Đã điều chỉnh theo hồ sơ: đầu gối, thuốc ảnh hưởng nhịp tim.` ngay sau headline; kê bài theo
gắng sức viết `Đi bộ nhẹ 20–30 phút, gắng sức 2–3/10 (vẫn nói chuyện được thành câu), Strain tối đa 8,0.`

### 12.2 Cảnh báo chủ động (`ProactiveAlert.messageText`)

```text
Kinetiq · 12/12/2026
Nên kiểm tra với bác sĩ: SpO2 khi ngủ 89% → 88% hai đêm liền, dưới mức 90%.
Đồng hồ đo ở cổ tay có sai số; hôm nay chỉ vận động nhẹ.
```

`illness`: `Cảnh báo: có dấu hiệu sắp ốm. HRV thấp và nhịp tim nghỉ cao cùng sáng nay. Hôm nay nên nghỉ.`
`rhr_very_high`: `Nên kiểm tra với bác sĩ: nhịp tim nghỉ 63 → 64 → 66 bpm ba ngày liền, cao hơn nền 52 bpm từ 10 trở lên.`

## 13. Màu, vùng chạm, chuyển động, chiều cao

- **Cặp màu dùng** (đều đã đo): `text`/`surface` 16,59; `text-muted`/`surface` 8,28; `text-muted`/`bg` 8,94 (ô khung);
  `text-subtle`/`bg` 6,79 (ô khoá); `on-action`/`action` 17,92 (ô đang xem); `text`/`surface-raised` 15,13 (chip, kê bài);
  `text-muted`/`surface-raised` 7,55; `strain`/`surface-raised` 6,59; `strain`/`surface` 7,23; `text`/`recovery-low-soft`
  15,32; `recovery-low`/`recovery-low-soft` 6,01 (biểu tượng ống nghe, viền); `strain`/`ring-track` 5,67;
  `text-subtle`/`ring-track` 4,93; `border-strong`/`surface` 3,88; `focus`/`surface-raised` 9,11.
- **Màu không là tín hiệu duy nhất:** khung đang xem có `aria-current` và nền khác hẳn; khung khoá có biểu tượng khoá;
  cảnh báo có chữ mức và biểu tượng khác hình; mục tiêu Strain có chữ số và chữ `Đã đạt`/`chưa đạt`.
- **Vùng chạm:** ô khung 109×44 (402) / 116×44 (430); liên kết `Xem tác động thói quen`, `Xem hồ sơ an toàn` ≥ 44 cao;
  `Thử lại` 44 cao. Đo bằng Playwright: không phần tử bấm được nào dưới 44×44 ở cả hai cỡ.
- **Không cuộn ngang:** đo `scrollWidth = clientWidth` ở 402 và 430 cho cả sáu mockup; chip `max-w-full`, mọi cột `min-w-0`.
- **Dynamic Island:** đầu trang dính có `pt-(--safe-top)` nền `bg` đặc (không đổi).
- **Chuyển động:** đổi khung: thân thẻ `animate-fade-in` (160ms). Không trượt ngang giữa các khung. Thanh Strain không chạy
  từ 0. Với `prefers-reduced-motion: reduce`: khung xương đứng yên, nhấn không thu nhỏ, mờ dần giữ 160ms tuyến tính
  (theo `motion.css`). Ảnh chụp ở chế độ giảm chuyển động cho cùng số đo (`*@402-reduced` trong `measurements.json`).
- **Chiều cao đo được:** thẻ sáng 1.874 (402) / 1.838 (430); chiều 686 / 670; tối 750 / 750; bản lùi 1.476 / 1.404.
  Đáy dòng đầu phần Hoạt động ở khung sáng: 617 (402×874, thanh đáy 776), 614 (430×932, thanh đáy 834).

## 14. Checklist duyệt thiết kế (đóng vai test case)

- [x] Khung sáng có đủ sáu phần đúng thứ tự Hoạt động, Dinh dưỡng và nước, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen
      (`advice-morning`).
- [x] Mỗi phần có chỗ cho dòng việc **và** khối "Vì sao" kèm ít nhất một chip số; không phần nào chỉ có chữ.
- [x] Lý do khung sáng dẫn số sau khi ngủ: ngủ 9g05p, Garmin 90, HRV 64 ms so với nền 54 ms, nhịp nghỉ 46 bpm.
- [x] Kê bài có loại, thời lượng, `Vùng 4 · 151–168 nhịp/phút` và Strain mục tiêu; bản RPE không có nhịp/phút và có
      `vẫn nói chuyện được thành câu` (`advice-alert-safety`).
- [x] Khung chiều chỉ một phần tập luyện, có Strain đã đạt so với mục tiêu (11,2 / 13,7–16,7) và ca đã đạt (11,5 / 9,3–12,3).
- [x] Khung tối là tổng kết ngày ([`evening-summary.md`](evening-summary.md)).
- [x] Bộ chọn `Sáng · Chiều · Tối`: khung chưa tới có khoá, giờ mở và `aria-disabled`; ngày đã qua và 00:00–06:59 không có bộ chọn.
- [x] Dải an toàn `Đã điều chỉnh theo hồ sơ: …` có ghi chú và liên kết tới hồ sơ.
- [x] Bản lùi `Chưa có dữ liệu đêm qua` dùng trạng thái thật 15/12/2026; chip số ghi ngày của số.
- [x] Cảnh báo khuyên đi khám ở đầu thẻ, không nêu bệnh.
- [x] Nhãn nguồn `Viết theo luật` / `Viết bởi trợ lý` kèm giờ.
- [x] Không có số calo, thực đơn, thực phẩm bổ sung hay liều ở bất kỳ chữ nào.
- [x] Mẫu tin Telegram cùng số, cùng định dạng với thẻ (mục 12).
- [x] Không cuộn ngang, vùng chạm ≥ 44, chỉ cặp màu đã đo, có bản giảm chuyển động (MT-E8-DS-01, MT-E8-DS-03).
