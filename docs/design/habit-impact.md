# Tác động thói quen

Đặc tả màn `/nhat-ky/thoi-quen` **Thói quen và sức khoẻ** (#160) và dòng lối vào trong `/nhat-ky`. Dữ liệu là
`HabitImpactListResponse` ([`packages/contracts/src/habit-impact.ts`](../../packages/contracts/src/habit-impact.ts)),
route `GET /api/me/journal/habit-impacts`; luật ở [Spec công thức](../health-metrics-formula-spec.md) §10.7. Khung, nút
quay lại, thẻ và trạng thái theo [`journal-screen.md`](journal-screen.md) và [`design-guidelines.md`](../design-guidelines.md).

Ảnh ở [`plans/261215-1908-151-157-e8-recommendations-habit-impact/design/`](../../plans/261215-1908-151-157-e8-recommendations-habit-impact/design/):

| Ảnh | Ca |
|---|---|
| `habit-impact-402.png`, `-430.png`, `-402-full.png` | Danh sách năm thói quen: hai `clear`, một `unclear`, hai `insufficient` |
| `habit-impact-insufficient-402.png`, `-430.png` | Cuộn tới trạng thái `3/5 lần` và `0/5 lần` |
| `habit-impact-empty-402.png`, `-430.png` | Trạng thái thật của admin 15/12/2026: chưa có mục nhật ký nào |

Số lần trong ảnh danh sách là **ca dựng**: `journal_items` của admin rỗng ngày 15/12/2026, nên không có số thật nào cho
thói quen. Ca dựng giữ đúng ràng buộc hợp đồng (55 ngày đã ghi trong cửa sổ, số mẫu từng chỉ số không vượt số ngày
nhóm, `clear` có |Δ| ≥ ngưỡng và khoảng tin cậy không chứa 0).

## 1. Lối vào

- `/nhat-ky`: một `ListGroup` một dòng, đặt ngay dưới thẻ Tổng kết tuần ([`journal-screen.md`](journal-screen.md) mục 12):
  `ListRow icon={<ListChecks />} title="Thói quen và sức khoẻ" href="/nhat-ky/thoi-quen"`, `description` theo dữ liệu:
  `2 thói quen có liên quan rõ` · `Chưa thấy thói quen nào liên quan rõ` · `Chưa có thói quen nào đủ dữ liệu`.
- Thẻ khuyến nghị, phần Thói quen: liên kết `Xem tác động thói quen` ([`advice-card.md`](advice-card.md) mục 4.1).

## 2. Bố cục màn

```text
‹ Nhật ký
Thói quen và sức khoẻ                                    h1 text-title-2
So Hồi phục, HRV và Giấc ngủ sáng hôm sau giữa ngày có  mô tả text-footnote text-text-muted
và ngày không có thói quen, trong 90 ngày
(16/09–14/12/2026). Đây là liên quan, không phải nguyên
nhân. Mục riêng tư không được phân tích.
┌ Giãn cơ                          Có 12 lần · Không 43 lần ┐   thẻ thói quen (mục 3)
│ [✓ Có liên quan rõ]                                       │
│ Những ngày giãn cơ đi kèm Hồi phục sáng hôm sau cao hơn   │   sentence
│ trung bình 7 điểm.                                        │
│ Hồi phục   ↗ Cao hơn 7 điểm                                │
│            Khoảng tin cậy 95%: 3 đến 11 điểm · 12 lần có, │
│            41 lần không                                   │
│ HRV        Chưa thấy liên quan rõ                         │
│ Giấc ngủ   Chưa thấy liên quan rõ                         │
└───────────────────────────────────────────────────────────┘
┌ Kẽm                                Có 3 lần · Không 52 lần ┐
│ [⏲ Đang thu thập]                                         │
│ Cần ít nhất 5 lần có Kẽm để so                  3/5 lần   │
│ ███████████████░░░░░░░░░░                                 │
└───────────────────────────────────────────────────────────┘
Tính lúc 07:40, 15/12/2026. Kết quả đổi khi bạn ghi thêm nhật ký.
```

`main` `flex flex-col gap-3`. Mô tả lấy `from`, `to` của phản hồi (`formatDate`, gộp năm khi trùng: `16/09–14/12/2026`).

**Thứ tự thẻ:** `clear` trước (xếp theo |Δ| chia ngưỡng của chỉ số rõ nhất, lớn trước), rồi `unclear`, rồi `insufficient`
(xếp theo số lần còn thiếu, ít trước); cùng hạng thì theo thứ tự danh mục. Trạng thái của thẻ: `clear` khi có ít nhất một
chỉ số `clear`; `unclear` khi không có `clear` và có ít nhất một `unclear`; còn lại `insufficient`.

## 3. Thẻ một thói quen

`section aria-labelledby data-status` `rounded-lg bg-surface p-4 flex flex-col gap-2.5`.

| Phần | Lớp | Nội dung |
|---|---|---|
| Hàng đầu | `flex items-start justify-between gap-3`; `h2 text-headline` = `name`; phải `text-footnote text-text-muted tabular-nums whitespace-nowrap` | `Có 12 lần · Không 43 lần` (`withCount`, `withoutCount` của thói quen) |
| Huy hiệu trạng thái | `Badge tone="neutral" size="sm"` + biểu tượng, `self-start` | `clear`: `CircleCheck` `Có liên quan rõ` · `unclear`: `CircleMinus` `Chưa thấy liên quan rõ` · `insufficient`: `CalendarClock` `Đang thu thập` |
| Câu (`clear`) | `p text-body` = `sentence` | Mục 4 |
| Ba chỉ số (`clear`) | `dl border-t border-border`; mỗi chỉ số `div grid grid-cols-[76px_1fr] gap-x-3 py-2.5 border-b border-border last:border-0` | Bảng dưới |
| Mô tả (`unclear`) | `p text-footnote text-text-muted` | `Đã đủ số lần để so, nhưng chênh lệch của cả ba chỉ số còn nằm trong mức dao động thường ngày.` (không hiện ba dòng chỉ số vì cả ba đều không có số) |
| Tiến độ (`insufficient`) | Hàng `flex justify-between`: trái `text-footnote text-text-muted`, phải `text-footnote font-semibold tabular-nums`; dưới là thanh `h-1.5 rounded-full bg-ring-track`, phần đã có `bg-text-subtle` | Mục 3.1 |

Một dòng chỉ số (`dt text-footnote text-text-muted pt-0.5` là `Hồi phục`, `HRV`, `Giấc ngủ`):

| Trạng thái chỉ số | `dd` |
|---|---|
| `clear`, `delta > 0` | `TrendingUp` 16px + `text-body font-semibold` `Cao hơn 7 điểm`; dưới `text-footnote text-text-subtle` `Khoảng tin cậy 95%: 3 đến 11 điểm · 12 lần có, 41 lần không` |
| `clear`, `delta < 0` | `TrendingDown` + `Thấp hơn 6 ms`; `Khoảng tin cậy 95%: −9 đến −3 ms · 20 lần có, 33 lần không` |
| `unclear` | `text-body text-text-muted` `Chưa thấy liên quan rõ` |
| `insufficient` | `text-body text-text-muted` `3/5 lần` (số nhỏ hơn trong `withCount`, `withoutCount` của chỉ số đó, trên 5) |

- Δ làm tròn tới số nguyên (`formatNumber`), đơn vị `điểm` cho Hồi phục và Giấc ngủ, `ms` cho HRV; dấu trừ U+2212.
- Số lần ở dòng khoảng tin cậy là số mẫu **của chỉ số** (`metrics.<chỉ số>.withCount`), có thể nhỏ hơn số ngày ở hàng đầu
  khi sáng hôm sau thiếu số đo (ví dụ Giãn cơ: 43 ngày không, 41 sáng có Hồi phục).
- **Không tô xanh, đỏ** cho cao hơn, thấp hơn: chiều mũi tên và chữ "Cao hơn"/"Thấp hơn" mang nghĩa. Màu Hồi phục chỉ
  dành cho điểm Hồi phục; một thói quen đi kèm HRV thấp hơn không phải "đỏ".

### 3.1 Trạng thái `insufficient` (`3/5 lần`)

| Nhóm thiếu | Chữ trái | Chữ phải | Thanh |
|---|---|---|---|
| Nhóm Có dưới 5 | `Cần ít nhất 5 lần có Kẽm để so` | `3/5 lần` | 3/5 |
| Nhóm Không dưới 5 | `Cần ít nhất 5 ngày không ghi Nước để so` | `0/5 lần` | 0/5 |
| Cả hai dưới 5 | Câu của nhóm Có | số của nhóm Có | |

Thanh: `role="progressbar" aria-valuemin={0} aria-valuemax={5} aria-valuenow={3} aria-label="Kẽm: 3 trên 5 lần có"`.
Không có số Δ nào ở trạng thái này (hợp đồng cấm).

## 4. Câu chữ

Mẫu `sentence` (BE dựng, FE hiện nguyên văn) và mọi câu trên màn:

- `Những ngày {tên thói quen viết thường} liên quan tới {chỉ số} sáng hôm sau {cao hơn|thấp hơn} trung bình {|Δ|} {đơn vị}.`
- `Những ngày {…} đi kèm {chỉ số} sáng hôm sau {cao hơn|thấp hơn} trung bình {|Δ|} {đơn vị}.`
- Dạng có số lần (dùng trong thẻ khuyến nghị và tổng kết tuần): `Trong 21 lần uống cà phê, HRV sáng hôm sau thấp hơn trung
  bình 6 ms (21 lần có, 34 lần không).`

**Chuỗi cấm** (luồng BE có test quét, luồng FE kiểm lại chữ tĩnh của màn): `gây ra`, `làm cho`, `do`, `vì`, `khiến`. Chữ
"Vì sao" chỉ xuất hiện ở thẻ khuyến nghị, không ở màn này.

## 5. Trạng thái màn

| Trạng thái | Thể hiện |
|---|---|
| Đang tải | `LoadingState` `Đang tính tác động thói quen…`; ba `Skeleton shape="block"` cao 168 |
| Trống: chưa có mục đủ điều kiện hoặc `items = []` | Thẻ giữa màn (ảnh `habit-impact-empty`): ô biểu tượng `ListChecks` 48, `h2 text-headline` `Chưa có nhật ký để so sánh`, mô tả `Ghi nhật ký mỗi tối. Khi một thói quen có ít nhất 5 lần có và 5 lần không, Kinetiq bắt đầu so với sáng hôm sau.`, nút `primary` `Ghi nhật ký hôm nay` (`/nhat-ky`), nút `ghost sm` `Chọn mục để theo dõi` (`/toi/nhat-ky`) |
| Mọi mục đều riêng tư | Như trống, mô tả thay bằng `Các mục bạn đang ghi đều là riêng tư nên không được phân tích.` |
| Lỗi | `ErrorState layout="section"` `Không tính được tác động thói quen`, `Thử lại` |
| Ngoại tuyến | Banner chung, hiện bản lưu nếu có |

Chân màn: `p text-caption text-text-subtle` `Tính lúc 07:40, 15/12/2026. Kết quả đổi khi bạn ghi thêm nhật ký.` (giờ lúc
nhận phản hồi; tính khi đọc nên không có `generatedAt`).

## 6. Trình đọc, màu, vùng chạm

- Mỗi thẻ là `section` có `h2`; huy hiệu là chữ thường (không `role`). `dl` đọc theo cặp: "Hồi phục, Cao hơn 7 điểm,
  khoảng tin cậy 95% từ 3 đến 11 điểm, 12 lần có, 41 lần không". Biểu tượng mũi tên `aria-hidden`.
- Cặp màu: `text`/`surface` 16,59; `text-muted`/`surface` 8,28; `text-subtle`/`surface` 6,29; `text`/`surface-raised`
  15,13 (huy hiệu); `text-subtle`/`ring-track` 4,93 (thanh tiến độ). Không có cặp mới.
- Thẻ không bấm được; phần tử bấm được duy nhất là `‹ Nhật ký` (44 cao) và các nút trạng thái trống (48, 44).
- Không cuộn ngang ở 402 và 430 (đo Playwright); hàng đầu `whitespace-nowrap` cho số lần, tên thói quen xuống dòng.
- Không có chuyển động riêng; khung xương tĩnh khi giảm chuyển động.

## 7. Checklist duyệt thiết kế

- [x] Mỗi thói quen có `Có 7 lần · Không 21 lần` (ở ảnh: `Có 12 lần · Không 43 lần`).
- [x] Có trạng thái `3/5 lần` kèm thanh tiến độ, không có số Δ (MT-E8-DS-02, ảnh `habit-impact-insufficient`).
- [x] Có trạng thái `Chưa thấy liên quan rõ`.
- [x] Trạng thái rõ có Δ, khoảng tin cậy, số mẫu và câu "liên quan tới" / "đi kèm".
- [x] Không chữ nào dùng "gây ra", "làm cho", "do", "vì", "khiến".
- [x] Trạng thái trống khi chưa có nhật ký (trạng thái thật của admin).
- [x] Cao hơn, thấp hơn không chỉ dựa vào màu.
