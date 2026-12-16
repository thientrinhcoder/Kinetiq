# Tổng kết tuần: thẻ trong app và mẫu tin Telegram

Đặc tả thẻ **Tổng kết tuần** trong `/nhat-ky` và chữ tin Telegram dựng từ cùng số (#160, #162). Dữ liệu là
`WeeklySummary` ([`packages/contracts/src/weekly-summary.ts`](../../packages/contracts/src/weekly-summary.ts)), route
`GET /api/me/weekly-summaries?limit=4`; luật ở [Spec công thức](../health-metrics-formula-spec.md) §10.10. Tin Telegram
chưa gửi thật (E7); `messageText` do BE dựng, thẻ và tin phải cùng số, cùng định dạng.

Ảnh `weekly-summary-402.png`, `-430.png`, `-402-full.png` ở
[`plans/261215-1908-151-157-e8-recommendations-habit-impact/design/`](../../plans/261215-1908-151-157-e8-recommendations-habit-impact/design/):
tuần Thứ Hai 07/12 – Chủ Nhật 13/12/2026, **số thật** của admin. Phút theo vùng tim và khối `Tuần sau nên tập`:
`weekly-summary-top.png`, `weekly-summary-zones.png` ở
[`plans/261216-1942-hr-zone-goals-and-guidance/evidence/`](../../plans/261216-1942-hr-zone-goals-and-guidance/evidence/)
(cùng tuần, dựng lại sau khi phút cường độ tính từ giây vùng tim của buổi tập).

| Trường | Tính từ DB `kinetiq` | Hiển thị |
|---|---|---|
| `averages.recovery` | `scores.recovery` 1.8.0: tuần này 5 ngày có điểm, TB 68,63; tuần trước 7 ngày, TB 57,40 | `69%`, `Cao hơn 12 so với tuần trước (57%)` |
| `averages.sleep` | `scores.sleep` (điểm Kinetiq): 84,09; tuần trước 87,06 | `84 điểm`, `Thấp hơn 3 so với tuần trước (87)` |
| `averages.hrv` | `daily_metrics.hrv_night_avg_ms`: 55,4; tuần trước 52,86 | `55 ms`, `Cao hơn 2 ms so với tuần trước (53 ms)` |
| `strainTotal` | Σ `scores.strain` 6 ngày = 44,15 | `44,1` |
| `intensityWeek` | Phút vùng 2–5 của các buổi tập trong tuần (Spec §10.5): 122, mục tiêu 150; `zones` z1–z5 = 80, 54, 36, 25, 7 | `122/150 phút`, `còn 28 phút`; thanh vùng mục 3a |
| `zoneGuidance` | Mục tiêu Duy trì; Z1–Z2 66% / 75%, Z3 18% / 20%, Z4–Z5 16% / 5%; `reason = base_deficit` | Khối `Tuần sau nên tập` (mục 3a) |
| `checklist` | Bảng kiểm liều tập tuần (Spec §10.5a), cùng tuần khi mục tiêu Biohacking: vùng 2 54/180 phút, buổi vùng 2 dài 0/3, buổi VO2max 0/1, buổi sức mạnh 1/2, buổi nặng sát giờ ngủ 0; VO2max 54,5 (13/12) | Khối `Liều tập tuần này` (mục 3b) |
| `journalDaysFilled` | 0 (`journal_days` rỗng) | `0/7` |
| `habits` | `[]` | `Chưa có thói quen nào liên quan rõ.` |
| `alerts` | `[]` (z HRV 04–06/12 là −1,22, −0,64, −1,11: không đủ ba ngày liền ≤ −1,0; tuần này không mã nào) | `Không có cảnh báo nào.` |

## 1. Vị trí trong `/nhat-ky`

Thứ tự `/nhat-ky` mới (xem [`journal-screen.md`](journal-screen.md) mục 12): `h1` + nút Danh mục → thẻ điền bù (nếu có)
→ form hôm nay → **Tổng kết tuần** → **dòng Thói quen và sức khoẻ** → Lịch sử 14 ngày. Thẻ có `id="tong-ket-tuan"` để tin
Telegram và thông báo sau này mở thẳng `/nhat-ky#tong-ket-tuan`.

Chưa có tuần nào (`summaries = []`): không hiện thẻ; dòng Thói quen vẫn hiện.

## 2. Giải phẫu

`section#tong-ket-tuan aria-labelledby="tk-tieu-de" data-slot="weekly-summary"` tô `Card` (`p-4 gap-3`).

| Phần | Lớp | Nội dung |
|---|---|---|
| Đầu thẻ | `flex justify-between items-start`; trái `h2#tk-tieu-de text-title-3` `Tổng kết tuần` + `p text-footnote text-text-muted` `07/12–13/12/2026 · lưu Chủ Nhật 21:00` (`weekStart`, `weekEnd`, giờ của `generatedAt`); phải hai `IconButton` ghost 44×44 `ChevronLeft`, `ChevronRight`, `-mr-2.5` | `‹`: `aria-label="Tuần trước, 30/11–06/12/2026"`, tắt khi đang ở tuần cũ nhất trong 4 tuần đã tải; `›`: tắt ở tuần mới nhất, `aria-label="Không có tuần sau"` |
| Dòng số | `dl`; mỗi dòng `div grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 py-2.5 border-t border-border`; `dt text-body text-text-muted`; `dd` số `text-headline text-right tabular-nums`; `dd` so sánh `col-span-2 text-footnote text-text-muted flex gap-1.5` | Mục 3 |
| Phút theo vùng tim, liều tập tuần này, tuần sau nên tập | Mục 3a, 3b; mỗi khối có `border-t border-border py-2.5`, chỉ hiện khi có số | Mục 3a, 3b |
| Thói quen, cảnh báo | `div border-t border-border pt-2.5 flex flex-col gap-1`, hai `h3 text-footnote font-semibold text-text-muted` | Mục 4 |

Đổi tuần là đổi state trong trang (4 tuần đã có trong một lần gọi), không đổi URL; nội dung `animate-fade-in`, vùng
`aria-live="polite"` đọc `Tổng kết tuần 30/11–06/12/2026`.

## 3. Dòng số

| Dòng | Số | Dòng so sánh | `null` |
|---|---|---|---|
| Hồi phục trung bình | `formatPercent(round(thisWeek))` `69%` | `TrendingUp` + `Cao hơn 12 so với tuần trước (57%)`; bằng nhau: không biểu tượng, `Bằng tuần trước (57%)`; giảm: `TrendingDown` + `Thấp hơn …` | `thisWeek = null`: số `—`, dòng `Tuần này chưa có điểm.`; `lastWeek = null`: bỏ dòng so sánh |
| Giấc ngủ trung bình | `84 điểm` | `Thấp hơn 3 so với tuần trước (87)` | như trên |
| HRV trung bình | `55 ms` | `Cao hơn 2 ms so với tuần trước (53 ms)` | như trên |
| Tổng Strain | `formatNumber(strainTotal, { fractionDigits: 1 })` `text-strain` `44,1` | — | `—` |
| Phút cường độ | `122/150 phút` (phút vùng 2–5 / mục tiêu trong hồ sơ, mặc định 150) | `còn 28 phút` hoặc `đã đạt mục tiêu tuần` | `—`, `Chưa đủ số ngày để tính tổng tuần.` |
| Ngày đã ghi nhật ký | `0/7` | — | — |

Chênh lệch tính trên hai số **đã làm tròn** hiển thị (69 − 57 = 12), để người đọc tự trừ ra đúng số. Không tô màu tăng,
giảm; mũi tên và chữ mang nghĩa.

## 3a. Phút theo vùng tim và tuần sau nên tập

Ba khối nằm giữa dòng số và Thói quen, theo thứ tự: `Phút theo vùng tim`, `Liều tập tuần này` (mục 3b), `Tuần sau nên
tập`.

**Phút theo vùng tim** (`div data-part="hr-zones"`): `HrZoneBars` bản `embedded` (bỏ nền và lề thẻ biểu đồ, tiêu đề kiểu
`h3` của thẻ: `text-footnote font-semibold text-text-muted`), tiêu đề `Phút theo vùng tim`, năm hàng `Vùng 1`…`Vùng 5`
từ `intensityWeek.zones` (`weeklyZoneTimes`), dòng tổng mặc định `Tổng 3g22p trong năm vùng`, mỗi hàng ghi phút
(`1g20p`, `54p`, `36p`, `25p`, `7p`). Ẩn khi `intensityWeek = null`, khi `zones` vắng (tổng kết lưu trước khi có trường
này) hoặc năm vùng đều 0.

**Tuần sau nên tập** (`section aria-labelledby="tk-tuan-sau"`): `h3` `Tuần sau nên tập`; câu `text-body` có
`HeartPulse` 20px `text-strain` `aria-hidden`, đúng câu của tin Telegram (`zoneGuidanceNextWeekLine(zoneGuidance,
checklist)`):
`Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%`. Dưới câu là bảng `text-footnote
tabular-nums` (`caption sr-only` `Tỷ lệ phút theo nhóm vùng tim tuần này so với mục tiêu`):

| Nhóm vùng | Tuần này | Mục tiêu |
|---|---|---|
| `Z1–Z2 · nền hiếu khí · nên bù` | `66%` | `75%` |
| `Z3 · tempo` | `18%` | `20%` |
| `Z4–Z5 · cường độ cao` | `16%` | `5%` |

- `Tuần này` từ `zoneGuidance.actualPct`, tuần chưa có phút nào (`actualPct = null`) thì `—`; `Mục tiêu` từ `targetPct`
  theo mục tiêu thể lực (Spec §10.5a).
- Dấu ` · nên bù` (`font-semibold`) chỉ ở nhóm ứng với lý do thiếu (`base_deficit` → Z1–Z2, `tempo_deficit` → Z3,
  `hard_deficit` → Z4–Z5); hàng đó nhãn `text`, số tuần này `font-semibold`, các hàng khác nhãn `text-muted`. Lý do
  khác (`balanced`, `recovery`, `load_high`, `yellow`) không đánh dấu hàng nào. Màu không mang nghĩa: chữ `nên bù` mang.
- Câu theo lý do: `…: giữ phân bố vùng tim như tuần này` (`balanced`), `…: ưu tiên Z1–Z2 để hồi phục` (an toàn, vàng),
  `…: bắt đầu bằng các buổi Z2` (chưa có phút), `…: thêm buổi hiệp ngắn Z5; …` (thiếu nhóm cao),
  `Tuần sau (mục tiêu Biohacking): thêm buổi hiệp ngắn Z5, tuần này chưa có buổi VO2max` (`vo2max_due`),
  `Tuần sau (mục tiêu Tăng cường): tăng dần thời lượng buổi Z2 để kéo tải lên` (`build_load`). Biohacking có bảng kiểm
  nói theo liều tập: `…: thêm buổi Z2 dài liên tục` (`base_deficit`), `…: giữ liều tập như tuần này` (`balanced`).
- **Biohacking có bảng kiểm** (`zoneGuidance.goal = biohack` và `checklist.goal = biohack`): bỏ bảng tỷ lệ, chỉ còn câu;
  liều tập ở mục 3b thay cho tỷ lệ. Biohacking chưa có `checklist` (tổng kết cũ) vẫn có bảng. Duy trì và Tăng cường luôn
  giữ bảng.
- Ẩn cả khối khi `zoneGuidance` vắng hoặc `null` (tổng kết lưu trước khi có trường này).

## 3b. Liều tập tuần này

`section data-part="checklist" aria-labelledby="tk-lieu-tap"`, giữa `Phút theo vùng tim` và `Tuần sau nên tập`. `h3`
`Liều tập tuần này`; dưới là `ul`, mỗi mục của `checklist.items` một `li` (`flex items-start gap-2 py-1.5 text-body`,
`border-t border-border` trừ hàng đầu), đúng thứ tự backend trả, rồi một hàng VO2max:

| Biểu tượng (`aria-hidden`) | Nhãn (`TRAINING_CHECKLIST_LABELS`) | Số (`tabular-nums`) | Trạng thái (`text-footnote`) |
|---|---|---|---|
| `CircleDashed` `text-text-subtle` | `Vùng 2` | `54/180 phút` | ` · chưa đạt` (`font-semibold text-text`) |
| `CircleDashed` | `Buổi vùng 2 dài` | `0/3` | ` · chưa đạt` |
| `CircleDashed` | `Buổi VO2max` | `0/1` | ` · chưa đạt` |
| `CircleDashed` | `Buổi sức mạnh` | `1/2` | ` · chưa đạt` |
| `CircleCheck` `text-success` | `Buổi nặng sát giờ ngủ` | `0` | ` · đạt` (`text-text-muted`) |
| `HeartPulse` `text-text-subtle` | `VO2max` | `54,5 · đang tăng` | — |

- Số: `done/target`, mục phút thêm ` phút`; mục giới hạn trên (`target = 0`, chỉ `hard_late_sessions`) chỉ ghi `done`.
- `đạt` / `chưa đạt` theo `item.met` của backend, nằm trong chữ; màu và hình biểu tượng chỉ nhắc lại.
- VO2max: `formatNumber(value, { fractionDigits: 1 })` kèm ` · ` và `VO2_TREND_LABELS` (`đang tăng`, `ổn định`, `đang
  giảm`); `trend = unknown` chỉ ghi số; `value = null` (chưa đo trong 28 ngày) ghi `—`.
- Mục theo mục tiêu: Duy trì và Tăng cường chỉ hiện `Buổi sức mạnh` (mục `intensity_minutes` bị bỏ vì dòng Phút cường
  độ ở mục 3 đã có cùng số, như tin Telegram); Biohacking có năm mục ở bảng trên.
- Ẩn cả khối khi `checklist` vắng hoặc `null` (tổng kết lưu trước khi có trường này).

Ảnh (render từ dữ liệu tuần 07–13/12 với mục tiêu Biohacking và Duy trì, vì tổng kết đã lưu chưa có `checklist`):
`checklist-weekly-biohack.png`, `checklist-weekly-maintain.png` ở
[`plans/261216-1942-hr-zone-goals-and-guidance/evidence/`](../../plans/261216-1942-hr-zone-goals-and-guidance/evidence/).

## 4. Thói quen và cảnh báo

- **Thói quen** (`habits`, tối đa 2, đều có chỉ số `clear`): mỗi thói quen một `p text-body` dạng có số lần, ví dụ `Trong
  21 lần uống cà phê, HRV sáng hôm sau thấp hơn trung bình 6 ms (21 lần có, 34 lần không).` Rỗng: `Chưa có thói quen nào
  liên quan rõ.`
- **Cảnh báo trong tuần** (`alerts`): mỗi mã một dòng `text-body` có biểu tượng theo mức ([`advice-card.md`](advice-card.md)
  mục 8.1, màu biểu tượng như khối cảnh báo, chữ `text`): `Lưu ý: HRV thấp 3 ngày liền · 09/12, 10/12, 11/12`;
  `Nên kiểm tra với bác sĩ: SpO2 khi ngủ thấp · 12/12, 13/12`. Rỗng: `Không có cảnh báo nào.`

## 5. Trạng thái

| Trạng thái | Thể hiện |
|---|---|
| Đang tải | `Skeleton shape="block"` cao 420 trong `LoadingState` `Đang tải tổng kết tuần…` |
| Lỗi | `ErrorState layout="section" headingLevel={2}` `Không tải được tổng kết tuần`, `Thử lại`; dòng Thói quen vẫn hiện |
| Chưa có tuần nào | Không hiện thẻ |
| Tuần đầu (không có tuần trước) | Mọi `lastWeek = null`: không có dòng so sánh |

## 6. Mẫu tin Telegram (`WeeklySummary.messageText`)

Chữ thường, không Markdown, không emoji; số và định dạng giống hệt thẻ. Tuần 07/12–13/12/2026:

```text
Tổng kết tuần 07/12–13/12/2026

Hồi phục trung bình 69% (tuần trước 57%, +12)
Giấc ngủ trung bình 84 điểm (tuần trước 87, −3)
HRV trung bình 55 ms (tuần trước 53 ms, +2 ms)
Tổng Strain 44,1
Phút cường độ: tuần này chưa có số
Ngày đã ghi nhật ký: 0/7
Thói quen: chưa có thói quen nào liên quan rõ
Cảnh báo: không có

Xem trong Kinetiq, mục Nhật ký.
```

Khi có đủ dữ liệu, các dòng đổi thành `Phút cường độ 122/150 (còn 28)`, ngay sau đó `Theo vùng tim: Z1 80 · Z2 54 ·
Z3 36 · Z4 25 · Z5 7 phút` (khi có `zones`), khối bảng kiểm khi có `checklist` (`Liều tập tuần này (Biohacking):`, mỗi
mục một dòng `Z2 54/180 phút: chưa đạt`, `VO2max 54,5 (đang tăng)`; tin viết `Z2` và chữ `đạt` / `chưa đạt`, không lặp
`Phút cường độ`) và `Tuần sau (mục tiêu Duy trì): thêm buổi Z2; Z1–Z2 tuần này 66%, cần 75%` (khi có `zoneGuidance`), `Thói quen: trong 21 lần uống cà phê, HRV sáng hôm
sau thấp hơn trung bình 6 ms (21 lần có, 34 lần không)`, `Cảnh báo: Lưu ý HRV thấp 3 ngày liền (09/12, 10/12, 11/12)`.
Tuần đầu bỏ phần `(tuần trước …)`. Tin không có xét nghiệm, ghi chú tự do hay mục riêng tư. Dấu trừ U+2212.

## 7. Trình đọc, màu, vùng chạm

- `dl` đọc theo cặp: "Hồi phục trung bình, 69%, Cao hơn 12 so với tuần trước, 57%".
- Cặp màu: `text`/`surface`, `text-muted`/`surface`, `text-subtle`/`surface` (số `—`), `strain`/`surface` 7,23. Không cặp mới.
- Vùng chạm: hai nút tuần 44×44. Không cuộn ngang ở 402 và 430 (đo Playwright).

## 8. Checklist duyệt thiết kế

- [x] Thẻ trong app có đủ nội dung §10.10: ba trung bình so tuần trước, tổng Strain, phút cường độ, ngày nhật ký, thói quen
      `clear`, cảnh báo trong tuần.
- [x] Tin Telegram cùng số với thẻ: 69%/57%, 84/87, 55/53 ms, 44,1, 0/7 (kiểm từng số).
- [x] Mỗi trường `null` có chữ thay thế.
- [x] Thói quen chỉ dùng câu "liên quan", không nhân quả.
