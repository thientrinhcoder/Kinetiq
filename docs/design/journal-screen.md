# Màn Nhật ký: danh mục, form cuối ngày, điền bù, lịch sử

Đặc tả dựng được ngay cho E6 (#112, #279). Luồng FE dùng tệp này làm nguồn duy nhất; quy tắc nghiệp vụ
(bộ mục có sẵn, kiểu mục, đơn vị, khung giờ nhắc, ba nút điền bù, riêng tư) lấy từ mục "Quyết định PO đã chốt"
trong [`plans/261214-1806-109-e6-daily-journal/plan.md`](../../plans/261214-1806-109-e6-daily-journal/plan.md)
và hợp đồng `packages/contracts/src/journal.ts` (phase 1). Token, thành phần và lời văn theo
[`design-guidelines.md`](../design-guidelines.md); khung và safe-area theo [`app-frame.md`](app-frame.md).

Mockup HTML tĩnh và ảnh 402×874 @2x: `plans/261214-1806-109-e6-daily-journal/design/`.

| Ảnh | Bề mặt | Mục |
|---|---|---|
| `journal-catalog.png` | `/toi/nhat-ky`, nhóm đầu | 3 |
| `journal-dose-sheet.png` | Tấm sửa mục Kẽm, liều mặc định 15 → 25 mg | 3.3 |
| `journal-form-evening.png` | Form tự hiện lúc 22:10, 8 mục bật | 4 |
| `journal-backfill-card.png` | Lời nhắc điền bù lúc 07:40 cho ngày 13/12 | 5 |
| `journal-history.png` | `/nhat-ky` cuộn tới "14 ngày gần nhất" | 6 |

Dữ liệu mẫu trong ảnh: hôm nay Thứ Hai 14/12/2026, giờ nhắc 22:00, tám mục bật (Kẽm 15 mg, Magie 400 mg,
Cà phê 1 tách, Rượu bia, Giãn cơ, Ốm / mệt, Năng lượng, Nước).

## 1. Lối vào và luồng

| Lối vào | Đi tới | Ghi chú |
|---|---|---|
| Thanh đáy, mục **Nhật ký** | `/nhat-ky` | Form của ngày nhật ký hiện tại + lịch sử |
| Nút **Ghi nhật ký** cuối màn Hôm nay | `/nhat-ky` | Có sẵn ([`today-screen.md`](today-screen.md) mục 6.3), không đổi |
| Lịch sử, chạm một ngày | `/nhat-ky?ngay=2026-12-12` | Form của ngày đó |
| Màn Tôi, dòng **Danh mục nhật ký** | `/toi/nhat-ky` | Lối vào mới, mục 3.6 |
| `/nhat-ky`, dòng **Thói quen và sức khoẻ** | `/nhat-ky/thoi-quen` | E8, mục 12 và [`habit-impact.md`](habit-impact.md) |
| Thẻ khuyến nghị, phần Thói quen | `/nhat-ky/thoi-quen` | E8, [`advice-card.md`](advice-card.md) mục 4.1 |
| Thẻ khuyến nghị khung tối, nút **Ghi ngay** | `/nhat-ky` | E8, [`evening-summary.md`](evening-summary.md) mục 4 |
| `/nhat-ky`, nút **Danh mục** cạnh `h1` | `/toi/nhat-ky` | |
| Tự hiện (`JournalPromptHost`) | Tấm trượt trên màn đang mở | Form tối (mục 4) hoặc điền bù (mục 5) |

**Ngày nhật ký** là ngày lịch giờ Việt Nam; từ 00:00 tới 03:59 vẫn là hôm qua. Lời nhắc do
`GET /me/journal/prompt` quyết định, FE chỉ hiển thị:

| Giờ mở app (giờ nhắc 22:00) | Điều kiện | Hiện |
|---|---|---|
| 22:00–23:59 | Hôm nay `empty`, `autoPrompt` bật | Tấm form "Nhật ký tối nay · 14/12/2026" |
| 00:00–03:59 | Hôm qua `empty`, `autoPrompt` bật | Tấm form "Nhật ký tối qua · 13/12/2026" |
| 04:00–21:59 | Hôm qua `empty` (chưa điền, chưa bỏ qua) | Tấm điền bù "Bạn chưa ghi nhật ký ngày 13/12" |
| Bất kỳ | Khoá `kinetiq:journal-prompt:<userId>:<kind>:<date>` đã có trong `localStorage` | Không hiện |

- Host **không** mở tấm khi đường dẫn bắt đầu bằng `/nhat-ky` (trang đã có form và thẻ điền bù trong trang),
  hoặc khi danh mục không có mục nào bật.
- Đóng tấm bằng ×, chạm nền mờ, `Esc` hay vuốt xuống, hoặc đi theo liên kết trong tấm: ghi khoá
  `localStorage`, không hỏi lại ngày đó trên máy đó với người đó (khoá gắn id người dùng, máy dùng chung không ảnh
  hưởng nhau). Ngày vẫn `empty`, nên sáng hôm sau vẫn có điền bù. Khi host gắn, khoá cũ hơn 7 ngày bị xoá.
- Host dựng lại toàn bộ state khi người dùng đổi, phiên hết hạn hay đăng xuất: không bao giờ hiện danh mục hay ngày
  của phiên trước.
- **Bỏ qua** gọi `POST /me/journal/days/:date/skip`: ngày thành `skipped`, không hỏi lại ở mọi máy.

```text
22:10 mở app ─► tấm form tối ─┬─ Lưu nhật ký ──► PUT ngày ─► đóng tấm, thông báo "Đã lưu nhật ký 14/12/2026"
                              ├─ Bỏ qua ───────► POST skip ─► đóng tấm
                              └─ × / vuốt ─────► khoá localStorage ─► sáng mai có thẻ điền bù
07:40 mở app ─► tấm điền bù ─┬─ Điền ngay ───────────────────────► tấm đổi sang form ngày 13/12 (trống)
                             ├─ Dùng lại như ngày 12/12 (6 mục) ► GET suggestion ─► form ngày 13/12 điền sẵn, chưa lưu
                             ├─ Bỏ qua ngày này ─────────────────► POST skip ─► đóng tấm
                             └─ × / vuốt ────────────────────────► khoá localStorage
```

## 2. Thành phần

### 2.1 Dùng lại từ bộ cơ bản

| Nhu cầu | Thành phần |
|---|---|
| Tấm trượt (form tối, điền bù, sửa mục, sửa liều, thêm mục) | `BottomSheet` (`@/components/ui/bottom-sheet`) |
| Hỏi lại trước khi lưu trữ | `ConfirmSheet` |
| Nút | `Button` (`primary`, `secondary`, `ghost`; `size="sm"` cho nút trong hàng) |
| Mũi tên sắp xếp | `IconButton` `variant="ghost"` (44×44, `label` bắt buộc) |
| Dòng lịch sử, dòng Tôi, dòng cài đặt nhắc | `ListGroup` + `ListRow` |
| Ô liều, tên mục | `TextField` |
| Đơn vị | `SelectField` với chín `<option>` |
| Nhóm và cách ghi khi thêm mục | `ChoiceGroup` (dùng `details` để hiện ô liều dưới "Có, kèm liều") |
| Trạng thái huy hiệu "Đã bỏ qua" | `Badge tone="neutral" size="sm" icon={<CircleMinus />}` |
| Tải, lỗi, trống, ngoại tuyến | `LoadingState`, `ErrorState`, `EmptyState`, `OfflineState` |
| Quay lại Tôi | `BackLink` (`@/components/navigation/back-link`) |

### 2.2 Thành phần mới trong `apps/web/src/components/journal/`

Bộ cơ bản chưa có công tắc, ô tích, thang 1–5 hay ô số gọn trong hàng. Dựng từ token và `interaction.ts`,
không chép lớp shadcn. Mọi tên tệp kebab-case.

**`journal-switch.tsx` — `JournalSwitch`.** `<button type="button" role="switch" aria-checked>`.

| Phần | Lớp | Số đo |
|---|---|---|
| Vùng chạm | `inline-flex h-touch w-13 shrink-0 items-center justify-center rounded-full` + `focusRing` | 52×44 |
| Rãnh tắt | `h-7 w-12 rounded-full border-2 border-border-strong bg-surface-raised` | 48×28 |
| Núm tắt | `size-4.5 rounded-full bg-text-muted`, cách trái 3px | 18 |
| Rãnh bật | `border-action bg-action` | |
| Núm bật | `bg-on-action`, `translate-x-5` | |
| Chuyển động | `transition-[translate,background-color] duration-(--duration-fast) ease-standard motion-reduce:transition-none` | |
| Vô hiệu | Rãnh `border-border bg-surface-raised`, núm `bg-text-subtle` | |

Props: `checked`, `onCheckedChange`, `label` (thành `aria-label`) hoặc `labelledBy`, `disabled`, `busy` (đặt
`aria-busy`, chặn bấm, giữ trạng thái cũ cho tới khi API trả).

**`journal-check-row.tsx` — dòng `check` và `dose` trong form.** `<li>` chứa `flex min-h-13 items-center gap-2 pr-1.5`:

- Bên trái là `<label>` `flex min-h-13 min-w-0 flex-1 items-center gap-3 pl-3.5` bọc
  `<input type="checkbox">` thật vẽ bằng `appearance-none size-6 rounded-xs border-2 border-border-strong
  checked:border-action checked:bg-action` và biểu tượng `Check` 16px `text-on-action` đè lên khi chọn
  (`peer-checked:block`). Tên `text-body`. Cả nhãn là vùng chạm (cao 52, rộng ≥ 200).
- Mục riêng tư: sau tên, `Lock` 16px + chữ `Riêng tư` `text-caption text-text-subtle` (không chỉ biểu tượng).
- Dòng `dose`: thêm **chip liều** ngoài `label`: `<button>` `inline-flex h-touch min-w-18 items-center gap-1
  rounded-sm border border-border-strong bg-surface px-3` (trong trang dùng `bg-surface-raised`) + `focusRing`
  + `pressFeedback`. Số `font-numeric text-body font-semibold tabular-nums`, đơn vị `text-footnote text-text-muted`.
  Bấm mở tấm sửa liều của ngày (mục 4.4).
- Mục `sick` khi được tích: thêm dòng `text-footnote text-text-muted` dưới tên:
  "Ngày ốm không tính vào nền 28 ngày; Hồi phục tối đa 50, Strain mục tiêu tối đa 8." Dòng cao thêm 18.

**`journal-scale-input.tsx` — thang 1–5.** `<fieldset>` trong `<li>`, `px-3.5 pt-2 pb-2.5 flex flex-col gap-1.5`:

- Hàng trên: `legend` là tên mục `text-body`; bên phải chú thích hai đầu `text-caption text-text-subtle`
  (ví dụ `1 Rất mệt · 5 Rất khoẻ`).
- Năm lựa chọn `grid grid-cols-5 gap-1.5`, mỗi ô là `<label>` bọc `<input type="radio" class="sr-only">`:
  `h-touch rounded-sm border border-border-strong bg-surface font-numeric text-headline` (khoảng 62×44 ở 402).
  Chọn: `border-action bg-action text-on-action`. Focus: `has-[input:focus-visible]:outline-2 outline-focus`.
- Chạm lại ô đang chọn thì bỏ chọn (giá trị `null`, mục không được ghi).
- Tổng cao 88.

| Mục | 1 | 5 |
|---|---|---|
| `energy` Năng lượng | Rất mệt | Rất khoẻ |
| `mood` Tâm trạng | Rất tệ | Rất tốt |
| `soreness` Đau cơ | Không đau | Đau nhiều |
| Mục riêng kiểu thang | Thấp nhất | Cao nhất |

**`journal-amount-input.tsx` — dòng `quantity`.** `flex min-h-13 items-center gap-2 pl-3.5 pr-1`: tên là
`<label htmlFor>` `flex-1 text-body`; ô `h-11 w-33 rounded-sm border border-border-strong bg-surface px-3`
(cùng trạng thái focus, lỗi với `TextField`), `<input inputMode="decimal">` `text-body text-right
font-numeric tabular-nums`, đơn vị `text-footnote text-text-muted` cuối ô. Để trống là không ghi.

**`journal-note-input.tsx` — dòng `note`.** `px-3.5 py-2 flex flex-col gap-1.5`: `<label>` tên mục `text-body`;
`<textarea rows={2} maxLength={500}>` `min-h-18 rounded-sm border border-border-strong bg-surface px-3 py-2
text-body` tự cao tới 5 dòng rồi cuộn; bộ đếm `text-caption text-text-subtle text-right` dạng `120/500`, chỉ
`aria-live="polite"` khi từ 450 ký tự.

**`journal-saved-notice.tsx` — thông báo sau khi lưu từ tấm.** `role="status"`, đặt
`fixed inset-x-0 bottom-[calc(var(--tabbar-total)+12px)] z-30 mx-auto max-w-frame px-gutter`; khối bên trong
giống thông báo của `/toi/so-do-co-the` (`rounded-md bg-surface-raised`, `CircleCheck` `text-success`, chữ
`text-footnote text-text`, `IconButton label="Đóng thông báo"`). Tự ẩn sau 6 giây; `animate-fade-in`.

### 2.3 Định dạng số và đơn vị

- Số hiển thị qua `formatNumber`/`formatWithUnit`: `1.000 mg`, `2,5 g`, `1.800 ml`. Đơn vị qua
  `JOURNAL_UNIT_LABELS`: `mg`, `g`, `mcg`, `IU`, `ml`, `viên`, `gói`, `tách`, `kcal`.
- Khi ô số đang focus thì hiện số thô (`1800`); rời ô thì hiện đã định dạng (`1.800`). Nhận cả `,` và `.` làm
  dấu thập phân, tối đa hai chữ số sau dấu (cột `numeric(10,2)`).
- Ngày: `formatDate` cho `14/12/2026`; ngày ngắn `dd/mm` trong tiêu đề điền bù và lịch sử; thứ qua `formatWeekday`.

## 3. `/toi/nhat-ky` Danh mục nhật ký

Ảnh: `journal-catalog.png`, `journal-dose-sheet.png`.

### 3.1 Bố cục

`page.tsx` (server, `metadata.title = "Danh mục nhật ký"`) theo mẫu `/toi/so-do-co-the`:
`flex min-w-0 flex-col gap-4`, rồi panel `"use client"` `journal-catalog-panel.tsx`.

1. `BackLink href="/toi"` chữ `Tôi`.
2. `h1` `text-title-2` **Danh mục nhật ký**; dưới là `text-footnote text-text-muted`:
   "Chọn mục bạn muốn ghi mỗi tối. Mục tắt không hiện trong form, các ngày đã ghi vẫn giữ nguyên."
3. Ba `<section aria-labelledby>` theo thứ tự **Thực phẩm chức năng**, **Hành động**, **Theo dõi thêm**. Đầu mục:
   `h2` `text-headline` bên trái, bên phải `text-footnote text-text-muted` `3/7 đang bật`. Dưới là `ListGroup`
   (gap 8 từ đầu mục). Mục đã lưu trữ không hiện.
4. `Button variant="secondary" className="w-full" icon={<Plus />}` **Thêm mục**; dưới là gợi ý
   `text-footnote text-text-subtle` "Bạn đang có 21/60 mục." Đủ 60 thì nút vô hiệu và gợi ý thành
   "Đã đủ 60 mục. Lưu trữ mục không dùng để thêm mục mới."
5. Mục **Nhắc nhật ký** (mục 3.5).
6. Câu riêng tư `text-footnote text-text-muted` có `Lock` 16px: "Nhật ký chỉ mình bạn xem được. Mục có khoá còn
   được giữ kín cả khi sau này bạn chia sẻ dữ liệu với người nhà."

### 3.2 Dòng danh mục `journal-catalog-row.tsx`

```text
┌──────────────────────────────────────────────────────────┐
│ [●━━]  Kẽm                        ›    [↑]   [↓]          │  min-h 64
│        15 mg · 🔒 Riêng tư                                │
└──────────────────────────────────────────────────────────┘
  52×44   nút tên (flex-1, min-h 56)      44×44 44×44
```

- Hàng `flex min-h-16 min-w-0 items-center gap-2 py-1 pr-1 pl-2.5`.
- `JournalSwitch label={tên}`: bật, tắt mục (lưu ngay, mục 3.7).
- **Nút tên** `<button>` `flex min-h-14 min-w-0 flex-1 items-center gap-1 rounded-sm px-1.5 text-left`
  + `focusRingInset`, nền nhấn `surface-pressed`. Dòng 1 tên `text-body`; dòng 2 `text-footnote text-text-muted`:
  - `dose`: liều mặc định `15 mg` (`font-numeric tabular-nums`);
  - `quantity`: `Số lượng · kcal`; `check`: `Có / không`; `scale`: `Thang 1–5`; `note`: `Ghi chú chữ`;
  - mục riêng thêm tiền tố `Mục của bạn · `;
  - riêng tư thêm ` · ` + `Lock` 14px + `Riêng tư`.
  Cuối nút `ChevronRight` 18px `text-text-subtle`. Bấm mở tấm sửa mục (mục 3.3). `aria-label` = `Sửa {tên}`.
- Hai `IconButton` `ArrowUp`, `ArrowDown`: `label` `Đưa {tên} lên`, `Đưa {tên} xuống`. Dòng đầu nhóm vô hiệu nút lên,
  dòng cuối vô hiệu nút xuống (vẫn chiếm chỗ để cột thẳng). Sắp xếp chỉ trong nhóm.
- Bề rộng ở 402: 370 − 10 − 52 − 8 − 8 − 88 − 4 ≈ 200 cho nút tên, đủ cho "Quan hệ tình dục" một dòng; tên mục riêng
  40 ký tự xuống dòng, không cắt.

### 3.3 Tấm sửa mục (gồm sửa liều mặc định)

`BottomSheet title={tên}` `description="{Nhóm} · {cách ghi}"` (ví dụ "Thực phẩm chức năng · có kèm liều"),
`closeLabel="Đóng, không lưu"`. Nội dung `<form noValidate>` `mt-5 flex flex-col gap-4`:

| Kiểu | Trường |
|---|---|
| Mục riêng (mọi kiểu) | `TextField label="Tên mục" maxLength={40} required` đứng đầu |
| `dose` | Lưới `grid grid-cols-[minmax(0,1fr)_132px] gap-3`: `TextField label="Liều mặc định" inputMode="decimal"` + `SelectField label="Đơn vị"`; gợi ý dưới lưới: "Áp dụng cho các ngày ghi từ nay. Ngày đã ghi giữ nguyên liều cũ." |
| `quantity` | `SelectField label="Đơn vị"` |
| `check`, `scale`, `note` | Không có trường số |
| Mọi mục | Hàng kẻ trên `border-t border-border pt-3`: chữ "Riêng tư" `text-body` + mô tả `text-footnote text-text-muted` "Giữ kín khi sau này chia sẻ dữ liệu với người nhà." + `JournalSwitch` |
| `sick` | Thêm gợi ý `text-footnote text-text-subtle`: "Mục này giới hạn Hồi phục và Strain mục tiêu của ngày ốm. Nên giữ bật." |

Nút: `Button type="submit" className="w-full"` **Lưu thay đổi**, `Button variant="ghost"` **Huỷ**; mục riêng thêm
`Button variant="ghost" icon={<Archive />}` **Lưu trữ mục** (mục 3.4). Nhóm và cách ghi không đổi ở tấm này.

Kiểm tra trước khi gửi: liều > 0 và ≤ 100.000 ("Liều phải lớn hơn 0 và không quá 100.000."), tên không trống
("Nhập tên mục."). Lỗi API 400 gắn vào ô theo `details`; lỗi khác hiện dòng `role="alert"` trên nút.
Đang lưu: `loading` trên nút, ô `readOnly`, × và nền mờ không đóng.

Ảnh `journal-dose-sheet.png` vẽ tấm của Kẽm khi ô liều đang focus với giá trị `25`: tiêu chí "đổi Kẽm 15 → 25 mg
thì form tối nay hiện 25 mg" đi qua tấm này.

### 3.4 Thêm mục và lưu trữ

**Thêm mục** mở `BottomSheet title="Thêm mục nhật ký" closeLabel="Đóng, không thêm"`:

1. `TextField label="Tên mục" required maxLength={40}` gợi ý "Tối đa 40 ký tự. Ví dụ: Vitamin C, Đi bộ sau ăn."
2. `ChoiceGroup legend="Nhóm"`: Thực phẩm chức năng (mặc định), Hành động, Theo dõi thêm.
3. `ChoiceGroup legend="Cách ghi"`: `Có / không`, `Có, kèm liều`, `Số lượng`, `Thang 1–5`, `Ghi chú chữ`.
   `details` của "Có, kèm liều": lưới Liều mặc định + Đơn vị như mục 3.3; của "Số lượng": `SelectField` Đơn vị.
   Khi người dùng chưa tự chọn cách ghi, đổi nhóm thì cách ghi theo: Thực phẩm chức năng → Có, kèm liều;
   Hành động → Có / không; Theo dõi thêm → Thang 1–5.
4. Hàng Riêng tư như mục 3.3.
5. **Thêm mục** (`primary`, `w-full`) và **Huỷ** (`ghost`). Lỗi 409 quá 60 mục: "Đã đủ 60 mục. Lưu trữ mục không
   dùng để thêm mục mới." Thêm xong mục mới nằm cuối nhóm, đang bật, focus về nút tên của nó.

**Lưu trữ** (chỉ mục riêng) mở `ConfirmSheet`: title "Lưu trữ mục Vitamin C?", description "Mục không còn trong danh
mục và form nhật ký. Các ngày đã ghi vẫn giữ trong lịch sử.", `confirmLabel="Lưu trữ mục"` (`primary`),
`cancelLabel="Giữ lại"`. Mục có sẵn không có nút này (API trả 409).

### 3.5 Nhắc nhật ký

`<section aria-labelledby>` `h2` `text-headline` **Nhắc nhật ký**, `ListGroup` hai hàng tĩnh (`ListRow` không
`onClick`, điều khiển đặt ở `trailing`):

| Hàng | Tiêu đề | Mô tả | Điều khiển |
|---|---|---|---|
| 1 | `<label for>` Giờ nhắc nhật ký | "Từ giờ này tới 03:59 sáng hôm sau, mở Kinetiq sẽ thấy form nếu chưa ghi." | `<select>` các mốc 15 phút từ 18:00 tới 23:30, chính ô chọn mang `h-11 w-24 rounded-sm border border-border-strong bg-surface` (không bọc viền ngoài, để cả 44 px nhận chạm), chữ `font-numeric text-headline` `22:00`; iOS mở bánh xe chọn |
| 2 | Tự hiện nhật ký buổi tối | "Tắt thì chỉ ghi khi bạn bấm Ghi nhật ký." | `JournalSwitch labelledBy` tiêu đề |

Giờ nhắc chỉ quyết định lúc form tự hiện trong app; nhắc qua Telegram thuộc E7. Không viết chữ "thông báo".

### 3.6 Lối vào ở màn Tôi

Thêm sau khối "Hồ sơ và gia đình" một khối cùng kiểu (`section overflow-hidden rounded-lg bg-surface`, `h2`
`text-headline` **Nhật ký**, mô tả `text-footnote text-text-muted` "Chọn mục ghi mỗi tối, liều mặc định và giờ
form tự hiện.") với một `ListRow icon={<ListChecks />} title="Danh mục nhật ký" href="/toi/nhat-ky"`.
Không dùng `NotebookPen` (đã là biểu tượng tab Nhật ký).

### 3.7 Lưu và trạng thái

| Thao tác | Gọi | Giao diện |
|---|---|---|
| Bật, tắt | `PATCH /me/journal/items/:id` `{ enabled }` | Đổi ngay; công tắc `busy` tới khi xong; lỗi thì trả lại và hiện lỗi chung |
| Lên, xuống | `PUT /me/journal/items/order` cả danh sách | Đổi chỗ ngay; focus đi theo nút vừa bấm (nút đó vô hiệu thì sang nút còn lại); vùng `aria-live="polite"` đọc "Đã đưa Kẽm lên vị trí 1 trong Thực phẩm chức năng." |
| Giờ nhắc | `PUT /me/journal/settings` khi rời ô | |
| Tự hiện | như trên | |

- Lỗi chung đặt trên đầu nhóm đầu tiên, `role="alert"`, `text-footnote text-danger` có `CircleAlert`:
  "Chưa lưu được thay đổi. Danh mục đã trở lại như trước, hãy thử lại." Mất mạng: "Không kết nối được máy chủ
  Kinetiq. Hãy kiểm tra mạng rồi thử lại."
- Đang tải lần đầu: `LoadingState title="Đang tải danh mục nhật ký…"` với sáu `Skeleton shape="block" className="h-16"`.
- Lỗi tải: `ErrorState title="Không tải được danh mục nhật ký"` có `onRetry`.
- Ngoại tuyến: `OfflineState layout="banner"`, mọi công tắc và nút sắp xếp vô hiệu.

## 4. Form nhật ký

Ảnh: `journal-form-evening.png` (tấm), phần trên của `journal-history.html` (trang).

### 4.1 Hai cách mở, một thân form

`JournalForm` nhận `date`, `items` (mục đang bật theo `sortOrder`), `day` (entry đã có), `prefill?`, `variant:
"sheet" | "page"`. Thân giống nhau; khác ở khung:

| | Tấm (tự hiện, điền bù) | Trang `/nhat-ky` |
|---|---|---|
| Khung | `BottomSheet` (`max-h-[85dvh]`, cuộn trong tấm) | Mục `<section aria-labelledby>` trong trang |
| Tiêu đề | `title` của tấm, `text-title-3` | `h2` `text-title-3` |
| Nền nhóm dòng | `bg-surface-raised` (tấm là `surface`) | `bg-surface` (trang là `bg`) |
| Thanh nút | Dính đáy tấm: **Bỏ qua** (`ghost`, `px-4`) + **Lưu nhật ký** (`primary`, `flex-1`) | Dính trên thanh đáy: **Lưu nhật ký** (`primary`, `w-full`); **Bỏ qua ngày này** (`ghost`, `w-full`) nằm cuối form, không dính |
| × | `closeLabel="Để sau"` | Không có |

Tiêu đề theo ngày và giờ:

| Trường hợp | Tiêu đề |
|---|---|
| Ngày nhật ký là hôm nay, đã qua giờ nhắc | Nhật ký tối nay · 14/12/2026 |
| Ngày nhật ký là hôm nay, trước giờ nhắc | Nhật ký hôm nay · 14/12/2026 |
| 00:00–03:59, ngày nhật ký là hôm qua | Nhật ký tối qua · 13/12/2026 |
| Điền bù hoặc mở từ lịch sử | Nhật ký ngày 10/12/2026 |

Dưới tiêu đề trang, khi ngày đã có dữ liệu: `text-footnote text-text-muted` "Đã ghi 6 mục. Sửa rồi bấm Lưu thay đổi."
(nút thành **Lưu thay đổi**); khi `skipped`: "Bạn đã bỏ qua ngày này. Ghi vào thì ngày được tính là đã điền."

### 4.2 Thân form

`<form noValidate>`; ba `<fieldset>` theo thứ tự **Thực phẩm chức năng**, **Hành động**, **Theo dõi thêm**, cách
nhau `gap-3`. `legend` `text-footnote font-semibold text-text-muted mb-1.5`. Nhóm không có mục bật thì ẩn cả
`fieldset`. Mỗi nhóm là `<ul>` `overflow-hidden rounded-lg divide-y divide-border`, mỗi mục một `<li>`:

| Kiểu | Thành phần | Cao | Giá trị gửi |
|---|---|---|---|
| `check` | `JournalCheckRow` | 52 | Có dòng khi được tích |
| `dose` | `JournalCheckRow` + chip liều | 52 | `amount`, `unit` của chip (mặc định từ danh mục) |
| `quantity` | `JournalAmountInput` | 52 | `amount` khi ô có số |
| `scale` | `JournalScaleInput` | 88 | `value` 1–5 khi có chọn |
| `note` | `JournalNoteInput` | 140 (ô 2 dòng + bộ đếm) | `text` khi không trống, đã cắt khoảng trắng |

Gửi cả ngày một lần `PUT /me/journal/days/:date`. Lưu khi không tích gì cũng hợp lệ (ngày "không có gì") và
ngày thành `filled`.

**Gợi ý danh mục** (`EmptyState` nhẹ thay cho thông báo trống). Khi người dùng chưa có mục riêng và tập mục bật
đúng bằng bộ mặc định (Cà phê, Rượu bia, Giãn cơ, Ốm / mệt), sau nhóm cuối có một `ListGroup` một dòng:
`ListRow icon={<ListPlus />} title="Chọn thêm mục cần theo dõi" description="Kẽm, Magie, Thiền, Nước… đang tắt."
href="/toi/nhat-ky"`. Trong tấm, bấm dòng này coi như đóng tấm (ghi khoá `localStorage`).

**Không có mục nào bật:** thay thân form bằng `EmptyState layout="section"` title "Chưa có mục nào đang bật",
description "Bật ít nhất một mục trong Danh mục nhật ký để ghi.", `action` là `Link` tô `buttonVariants({ variant:
"secondary", size: "sm" })` **Mở danh mục**. Ẩn thanh nút.

**Điền sẵn từ "Dùng lại":** trên nhóm đầu một khối `role="status"` `rounded-md bg-surface-raised p-3 text-footnote`:
"Đã điền sẵn từ ngày 12/12. Sửa nếu cần rồi bấm Lưu nhật ký." Chưa có gì được lưu cho tới khi bấm Lưu.

### 4.3 Thanh nút dính

- Tấm: `<div class="sticky bottom-[calc(-1*(var(--safe-bottom)+16px))] -mx-gutter -mb-[calc(var(--safe-bottom)+16px)]
  flex gap-2 border-t border-border bg-surface px-gutter pt-3 pb-[calc(var(--safe-bottom)+12px)]">`. Khung cuộn của
  `BottomSheet` có đệm đáy `safe-bottom + 16px` và mốc dính tính trừ phần đệm đó, nên `bottom` âm bằng đúng đệm giữ
  thanh sát mép khi đang cuộn; lề âm dưới lo phần cuối nội dung. Thanh tự chừa thanh home. Không sửa
  `bottom-sheet.tsx`. Kiểm với form dài hơn tấm (từ 11 mục) ở 402×874 và 430×932.
- Trang: `sticky bottom-(--tabbar-total) z-10 -mx-gutter bg-bg px-gutter py-3`, đặt cuối `<form>` nên chỉ dính khi
  form còn trong màn; cuộn xuống lịch sử thì thanh đi theo form ra khỏi màn.

### 4.4 Tấm sửa liều của một ngày

Chip liều mở `BottomSheet` chồng lên tấm form (bộ khung tự làm tấm dưới `inert`, đóng thì trả focus về chip):
`title="Liều Kẽm"`, `description="Chỉ áp dụng cho nhật ký ngày 14/12/2026. Liều mặc định vẫn là 15 mg."`,
`closeLabel="Đóng, giữ liều cũ"`. Trường giống mục 3.3 (Liều + Đơn vị, giá trị hiện tại của chip). Nút
**Dùng liều này** (`primary`) và **Huỷ** (`ghost`). Xác nhận thì chip đổi giá trị và mục tự được tích; vùng
`aria-live` đọc "Đã chọn Kẽm, liều 25 mg." Không gọi API cho tới khi Lưu form; không đổi liều mặc định.

### 4.5 Trạng thái

| Trạng thái | Giao diện |
|---|---|
| Đang tải (trang) | `LoadingState title="Đang tải nhật ký…"`: `Skeleton shape="title"` + ba `Skeleton shape="block" className="h-13"` mỗi nhóm |
| Đang tải (tấm) | Host chỉ mở tấm khi đã có danh mục và ngày; không có khung xương trong tấm |
| Đang lưu | Nút Lưu `loading loadingText="Đang lưu…"`; form `aria-busy`, mọi điều khiển `readOnly` (không xám); × , nền mờ, vuốt và **Bỏ qua** bị chặn như `ConfirmSheet busy` |
| Lưu xong (tấm) | Đóng tấm, `JournalSavedNotice` "Đã lưu nhật ký 14/12/2026", `router.refresh()` |
| Lưu xong (trang) | Khối thông báo của trang (mẫu `/toi/so-do-co-the`) "Đã lưu nhật ký 14/12/2026"; dòng lịch sử cập nhật |
| Lỗi ô (400) | Dòng lỗi `text-footnote text-danger` có `CircleAlert` ngay dưới mục, ô `aria-invalid`, focus về ô lỗi đầu tiên. "Liều phải lớn hơn 0 và không quá 100.000.", "Nhập số lớn hơn 0.", "Ghi chú tối đa 500 ký tự." |
| Lỗi lưu | Trong thanh nút, trên hai nút, `role="alert"`: "Chưa lưu được nhật ký. Lựa chọn của bạn vẫn còn trên form, hãy thử lại." Mất mạng: "Không kết nối được máy chủ Kinetiq. Hãy kiểm tra mạng rồi thử lại." 503: câu của máy chủ |
| Ngoại tuyến | `OfflineState layout="banner"` trên nhóm đầu, `title="Bạn đang ngoại tuyến"`, `description="Nhật ký chưa lưu được khi không có mạng. Lựa chọn của bạn vẫn còn trên form; có mạng lại thì bấm Lưu nhật ký."`; nút Lưu và Bỏ qua vô hiệu, tự bật lại khi sự kiện `online` |
| Lỗi tải | `ErrorState title="Không tải được nhật ký"` có `onRetry` |
| Ngày ngoài khoảng (`?ngay=` tương lai, quá 60 ngày, sai dạng) | Bỏ qua tham số, mở ngày nhật ký hiện tại |

## 5. Điền bù buổi sáng

Ảnh: `journal-backfill-card.png`.

### 5.1 Tấm điền bù (host, mọi màn trừ `/nhat-ky`)

`BottomSheet` `title="Bạn chưa ghi nhật ký ngày 13/12"`, `description="Ghi bù bây giờ để Kinetiq đọc Hồi phục sáng
nay chính xác hơn. Mất chưa tới 30 giây."`, `closeLabel="Để sau"`.

1. Khối ngày gần nhất `mt-4 rounded-md bg-surface-raised p-3 flex flex-col gap-0.5`:
   `text-footnote font-semibold` "Ngày gần nhất đã ghi: Thứ Bảy, 12/12"; `text-footnote text-text-muted` tóm tắt
   tối đa ba mục rồi "và N mục khác": "Kẽm 15 mg, Magie 400 mg, Cà phê 2 tách, Giãn cơ và 2 mục khác". Nguồn:
   `GET /me/journal/days/2026-12-13/suggestion` (404 thì không có ngày đã điền).
2. Ba nút `mt-5 flex flex-col gap-2`, mỗi nút `w-full`:
   - **Điền ngay** `primary` — thân tấm đổi sang form ngày 13/12 (tiêu đề "Nhật ký ngày 13/12/2026"), focus vào tiêu đề;
   - **Dùng lại như ngày 12/12 (6 mục)** `secondary` — form ngày 13/12 điền sẵn từ `suggestion` (gồm liều), khối báo
     mục 4.2. `suggestion` không chép mục Ốm / mệt (ốm không phải thói quen lặp lại). Số trong ngoặc là số entry `suggestion` trả về, tức đúng số mục sẽ được chép; số này có thể nhỏ hơn số
     mục ở lịch sử vì API bỏ entry của mục đã tắt, đã lưu trữ hay không chép lại (như Ốm / mệt);
   - **Bỏ qua ngày này** `ghost` — `POST skip`, đóng tấm.
3. Không có ngày đã điền (404): ẩn khối 1 và nút giữa; còn hai nút.

Ngày trong nút giữa là ngày gần nhất đã điền, không nhất thiết là hôm kia: "Dùng lại như ngày 09/12 (5 mục)".

### 5.2 Thẻ điền bù trong `/nhat-ky`

Cùng nội dung, dạng `Card` đặt ngay dưới hàng `h1`, trên form hôm nay (xem `journal-history.html`): `h2`
`text-headline` "Bạn chưa ghi nhật ký ngày 13/12", mô tả `text-footnote text-text-muted` "Ngày gần nhất đã ghi:
Thứ Bảy, 12/12." (số mục nằm ở nút Dùng lại, không lặp ở đây để khỏi lệch với số ở lịch sử). Vì form hôm nay đã có
nút `primary`, ba nút ở thẻ là **Điền ngay** `secondary`, **Dùng lại như ngày 12/12 (6 mục)** `secondary`, **Bỏ qua ngày này** `ghost` (một màn một nút chính). Điền ngay và Dùng lại
chuyển trang sang `?ngay=2026-12-13` (Dùng lại thêm `&dung-lai=1`), thẻ biến mất.

## 6. Lịch sử 14 ngày

Ảnh: `journal-history.png`.

`<section aria-labelledby>` cuối `/nhat-ky`: `h2` `text-title-3` **14 ngày gần nhất**, bên phải
`text-footnote text-text-muted` "Chạm để xem, sửa". Nguồn `GET /me/journal/days?from=2026-12-01&to=2026-12-14`.
`ListGroup` 14 `ListRow` mới nhất trước, mỗi dòng `href="/nhat-ky?ngay=YYYY-MM-DD"`:

| Trạng thái | `title` | `description` | `value` / `trailing` |
|---|---|---|---|
| `filled` | Thứ Bảy, 12/12 | Tóm tắt ba mục đầu theo thứ tự danh mục + "và N mục khác"; `Ốm / mệt` luôn đứng đầu khi có | `value` "6 mục" |
| `skipped` | Thứ Năm, 10/12 | — | `trailing` `Badge tone="neutral" size="sm" icon={<CircleMinus />}` "Đã bỏ qua" |
| `empty` | Chủ Nhật, 13/12 | — | `trailing` `text-footnote text-text-subtle` "Chưa ghi" |

Dòng hôm nay thêm " · Hôm nay" sau ngày. Tóm tắt xuống dòng, không cắt. Mục `quantity` ghi `Nước 1.800 ml`,
`scale` ghi `Năng lượng 4/5`, `note` ghi `Ghi chú`. Ngày đang mở trong form có `aria-current="page"`.
Đang tải: ba `Skeleton shape="block" className="h-16"`; lỗi: `ErrorState headingLevel={3}
title="Không tải được lịch sử nhật ký"`.

## 7. Trình đọc màn hình

| Phần tử | Tên đọc được |
|---|---|
| Tấm form | `role="dialog"`, tên = tiêu đề "Nhật ký tối nay · 14/12/2026"; focus vào tiêu đề khi mở |
| Nhóm | `fieldset` + `legend` "Thực phẩm chức năng" |
| Ô tích | "Kẽm, ô đánh dấu, đã chọn" (nhãn thật, không `aria-label`) |
| Chip liều | `aria-label="Sửa liều Kẽm, đang là 15 mg"` |
| Mục riêng tư | Chữ "Riêng tư" nằm trong nhãn: "Rượu bia Riêng tư, ô đánh dấu" |
| Thang | `fieldset` `legend` "Năng lượng"; mỗi radio `aria-label="Năng lượng 4 trên 5"`; nút đầu và cuối thêm `aria-describedby` chú thích "1 Rất mệt · 5 Rất khoẻ" |
| Ô số | `label` "Nước", đơn vị đọc qua `aria-describedby` của phần tử "ml" |
| × tấm form, tấm điền bù | "Để sau" |
| Công tắc danh mục | `role="switch"` "Kẽm, bật" |
| Nút tên | "Sửa Kẽm" |
| Mũi tên | "Đưa Kẽm lên", "Đưa Kẽm xuống" |
| Sau khi sắp xếp, đổi liều, lưu | Vùng `aria-live="polite"` đọc câu đã ghi ở mục 3.7, 4.4, 4.5 |

Thứ tự Tab trong tấm form: tiêu đề → × → từng mục theo thứ tự hiển thị (ô tích rồi chip) → Bỏ qua → Lưu nhật ký.
`Enter` trong ô số gửi form.

## 8. Màu, tương phản, vùng chạm

Chỉ dùng cặp đã đo trong [`contrast-report.md`](contrast-report.md); không có cặp mới.

| Phần tử | Cặp | Tỉ lệ |
|---|---|---|
| Tên mục trên nhóm trong tấm | `text` / `surface-raised` | 15,13:1 |
| Tên mục trên nhóm trong trang | `text` / `surface` | 16,59:1 |
| Legend, mô tả, đơn vị | `text-muted` / `surface` | 8,28:1 (7,55:1 trên `surface-raised`) |
| "Riêng tư", chú thích thang, "Chưa ghi" | `text-subtle` / `surface-raised` | 5,73:1 |
| Viền ô tích, rãnh công tắc tắt, ô thang, chip | `border-strong` / `surface-raised` | 3,54:1 (3,88:1 trên `surface`) |
| Ô tích đã chọn, ô thang đã chọn, công tắc bật | `on-action` / `action` | 17,92:1; khối `action` trên `surface` bằng `text` / `surface` 16,59:1 |
| Núm công tắc tắt | `text-muted` / `surface-raised` | 7,55:1 |
| Lỗi | `danger` / `surface` | 6,51:1 |
| Vòng focus | `focus` / `surface-raised` | 9,11:1 |

Trạng thái chọn không chỉ dựa vào màu: ô tích có dấu ✓, công tắc có vị trí núm, ô thang đổi cả nền lẫn chữ và có
`aria-checked`. Không dùng xanh, đỏ cho mục Ốm / mệt (đỏ dành cho hồi phục thấp và lỗi).

Vùng chạm đã đo trên mockup (Playwright, 402×874): không phần tử bấm được nào dưới 44×44. Nhỏ nhất: chip liều
72×44, ô thang 62×44, mũi tên 44×44, công tắc 52×44, ô số 132×44.

## 9. Chiều cao ở 402×874

Đo trên mockup bằng Playwright (`deviceScaleFactor: 2`):

| Phần | Số đo |
|---|---|
| Tấm form tối, tám mục mẫu (3 `dose`, 3 `check`, 1 `scale`, 1 `quantity`) | Cao 737 (`85dvh` = 743), `scrollHeight` = `clientHeight`: **không cần cuộn**; đáy mục cuối 767 = đỉnh thanh nút |
| Đầu tấm 24 + tiêu đề 36 + khoảng 12 | 72 |
| Ba nhóm (3 legend 24, 7 dòng 52, 1 thang 88, 2 khoảng 12) | 558 |
| Thanh nút dính | 12 + 48 + 34 + 12 = 106 |
| Tấm điền bù có nút giữa | 447 |
| Trang `/nhat-ky` khi có thẻ điền bù | Form bắt đầu ở 456, đáy mục thứ tám 1.049: cần một lần cuộn; thanh Lưu dính luôn thấy |

Tám mục có hai thang hoặc một ghi chú thì tấm cao hơn 743 và cuộn trong tấm (thêm 36 hoặc 88), thanh nút vẫn luôn
thấy, nên vẫn lưu được không cần cuộn.

## 10. Lời văn

| Chỗ | Chữ |
|---|---|
| Tôi, dòng mới | Danh mục nhật ký |
| `/nhat-ky` nút cạnh `h1` | Danh mục |
| Nút form | Lưu nhật ký · Lưu thay đổi · Đang lưu… · Bỏ qua · Bỏ qua ngày này |
| Thông báo lưu | Đã lưu nhật ký 14/12/2026 |
| Điền bù | Bạn chưa ghi nhật ký ngày 13/12 · Điền ngay · Dùng lại như ngày 12/12 (6 mục) · Bỏ qua ngày này |
| Lịch sử | 14 ngày gần nhất · 6 mục · Đã bỏ qua · Chưa ghi · Hôm nay |
| Danh mục | 3/7 đang bật · Thêm mục · Bạn đang có 21/60 mục. · Nhắc nhật ký · Giờ nhắc nhật ký · Tự hiện nhật ký buổi tối |
| Tấm sửa | Liều mặc định · Đơn vị · Riêng tư · Lưu thay đổi · Huỷ · Lưu trữ mục |

## 11. Checklist nghiệm thu thiết kế

- [ ] Tám mục bật (ba `dose`, ba `check`, một `scale`, một `quantity`) vừa tấm form ở 402×874, không cuộn; trang
      `/nhat-ky` cần nhiều nhất một lần cuộn, nút Lưu nhật ký luôn thấy.
- [ ] Ghi đủ một ngày tám mục trong dưới 30 giây: mở tấm, tích ba mục, chọn thang, nhập số nước, bấm Lưu
      (khoảng 6 lần chạm, không cuộn); phase 6 đo bằng Playwright.
- [ ] Đổi liều mặc định Kẽm 15 → 25 mg ở `/toi/nhat-ky` thì chip form tối nay hiện `25 mg`; đổi chip trong form
      không đổi liều mặc định.
- [ ] 22:10 hôm nay chưa ghi: tấm form tự hiện; × rồi mở lại: không hiện; 07:00 sáng sau: tấm điền bù ba nút.
- [ ] Không có ngày nào đã điền: tấm điền bù chỉ có Điền ngay và Bỏ qua ngày này.
- [ ] Dùng lại điền sẵn mục và liều của ngày gần nhất đã điền, chưa lưu tới khi bấm Lưu; Bỏ qua không hỏi lại.
- [ ] Mọi phần tử bấm được ≥ 44×44; không cuộn ngang ở 402×874 và 430×932.
- [ ] Mọi chữ là tiếng Việt thật; số `1.000 mg`, `1.800 ml`, ngày `14/12/2026`, giờ `22:00`.
- [ ] Chỉ dùng cặp màu đã đo; trạng thái chọn có dấu hoặc vị trí, không chỉ màu.
- [ ] Mỗi màn một `h1`, một nút `primary` nhìn thấy; tấm có `role="dialog"` và tên.
- [ ] Đang lưu, lỗi lưu, ngoại tuyến, danh mục trống, gợi ý danh mục mặc định đều có giao diện như mục 4.5, 4.2.
- [ ] Giảm chuyển động: công tắc và tấm không trượt, nội dung đủ.

## 12. Tổng kết tuần và tác động thói quen (E8, 15/12/2026)

Thứ tự khối của `/nhat-ky` sau E8:

| # | Khối | Đặc tả |
|---|---|---|
| 1 | `h1` **Nhật ký** + nút **Danh mục** | Mục 1 |
| 2 | Thẻ điền bù (khi có) | Mục 5.2 |
| 3 | Form nhật ký hôm nay + thanh Lưu dính | Mục 4 |
| 4 | Thẻ **Tổng kết tuần** `#tong-ket-tuan` (khi có ít nhất một tuần) | [`weekly-summary.md`](weekly-summary.md) |
| 5 | `ListGroup` một dòng **Thói quen và sức khoẻ** → `/nhat-ky/thoi-quen` | [`habit-impact.md`](habit-impact.md) mục 1 |
| 6 | Lịch sử 14 ngày | Mục 6 |

- Tổng kết tuần và dòng Thói quen nằm **sau** form để form vẫn là việc chính của trang (thanh Lưu dính không đổi), và
  **trước** lịch sử vì chúng là kết quả của các ngày đã ghi. Thanh Lưu dính che đáy vùng nhìn thấy, nên khối 4–6 cần cuộn
  qua form như lịch sử hiện nay.
- Màn mới `/nhat-ky/thoi-quen`: `BackLink` `‹ Nhật ký`, `h1` **Thói quen và sức khoẻ**; không tự hiện tấm form tối (host
  đã bỏ qua mọi đường dẫn bắt đầu bằng `/nhat-ky`, mục 1).
- Thanh đáy giữ mục **Nhật ký** sáng ở cả `/nhat-ky/thoi-quen`.
- Mục riêng tư không bao giờ xuất hiện ở màn tác động thói quen, tổng kết tuần hay tin Telegram.
