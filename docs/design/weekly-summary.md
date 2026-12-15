# Tổng kết tuần: thẻ trong app và mẫu tin Telegram

Đặc tả thẻ **Tổng kết tuần** trong `/nhat-ky` và chữ tin Telegram dựng từ cùng số (#160, #162). Dữ liệu là
`WeeklySummary` ([`packages/contracts/src/weekly-summary.ts`](../../packages/contracts/src/weekly-summary.ts)), route
`GET /api/me/weekly-summaries?limit=4`; luật ở [Spec công thức](../health-metrics-formula-spec.md) §10.10. Tin Telegram
chưa gửi thật (E7); `messageText` do BE dựng, thẻ và tin phải cùng số, cùng định dạng.

Ảnh `weekly-summary-402.png`, `-430.png`, `-402-full.png` ở
[`plans/261215-1908-151-157-e8-recommendations-habit-impact/design/`](../../plans/261215-1908-151-157-e8-recommendations-habit-impact/design/):
tuần Thứ Hai 07/12 – Chủ Nhật 13/12/2026, **số thật** của admin.

| Trường | Tính từ DB `kinetiq` | Hiển thị |
|---|---|---|
| `averages.recovery` | `scores.recovery` 1.8.0: tuần này 5 ngày có điểm, TB 68,63; tuần trước 7 ngày, TB 57,40 | `69%`, `Cao hơn 12 so với tuần trước (57%)` |
| `averages.sleep` | `scores.sleep` (điểm Kinetiq): 84,09; tuần trước 87,06 | `84 điểm`, `Thấp hơn 3 so với tuần trước (87)` |
| `averages.hrv` | `daily_metrics.hrv_night_avg_ms`: 55,4; tuần trước 52,86 | `55 ms`, `Cao hơn 2 ms so với tuần trước (53 ms)` |
| `strainTotal` | Σ `scores.strain` 6 ngày = 44,15 | `44,1` |
| `intensityWeek` | `null`: 13/12 không có phút vừa, mạnh (Spec §10.5 không cộng 0) | `—`, `Chưa đủ số ngày để tính tổng tuần.` |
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
| Phút cường độ | `175/300 phút` | `còn 125 phút` hoặc `đã đạt mục tiêu tuần` | `—`, `Chưa đủ số ngày để tính tổng tuần.` |
| Ngày đã ghi nhật ký | `0/7` | — | — |

Chênh lệch tính trên hai số **đã làm tròn** hiển thị (69 − 57 = 12), để người đọc tự trừ ra đúng số. Không tô màu tăng,
giảm; mũi tên và chữ mang nghĩa.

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
Phút cường độ: chưa đủ số ngày để tính
Ngày đã ghi nhật ký: 0/7
Thói quen: chưa có thói quen nào liên quan rõ
Cảnh báo: không có

Xem trong Kinetiq, mục Nhật ký.
```

Khi có đủ dữ liệu, các dòng đổi thành `Phút cường độ 175/300 (còn 125)`, `Thói quen: trong 21 lần uống cà phê, HRV sáng hôm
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
