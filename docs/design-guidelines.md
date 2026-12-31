# Hướng dẫn thiết kế Kinetiq

Tài liệu này đủ để dựng một màn mới trong `apps/web` mà không cần hỏi lại. Nó tóm tắt quy tắc và
trỏ tới nguồn chi tiết thay vì chép lại:

| Chủ đề | Nguồn chi tiết |
|---|---|
| Token màu, cỡ chữ, bo góc, khoảng cách | `apps/web/src/styles/tokens.css` |
| Cặp màu được phép và tỉ lệ tương phản | [`docs/design/contrast-report.md`](design/contrast-report.md) |
| Khung ứng dụng, safe-area, lưới | [`docs/design/app-frame.md`](design/app-frame.md) |
| Kiểu chữ tiếng Việt | [`docs/design/typography-vi.md`](design/typography-vi.md) |
| Chuyển động | [`docs/design/motion.md`](design/motion.md), `apps/web/src/styles/motion.css` |
| Biểu tượng app, màn chờ | [`docs/design/pwa-assets.md`](design/pwa-assets.md) |
| Hướng dẫn "Thêm vào MH chính" | [`docs/design/add-to-home-screen-guide.md`](design/add-to-home-screen-guide.md) |
| Dải điểm Hồi phục, Giấc ngủ, Strain: màu, nhãn, làm tròn | [`docs/design/score-bands.md`](design/score-bands.md), trang thử `/thu-diem-dai` |
| Nút "Đồng bộ ngay" | [`docs/design/sync-button.md`](design/sync-button.md), trang thử `/thu-dong-bo` |
| Nhật ký: danh mục, form cuối ngày, điền bù, lịch sử | [`docs/design/journal-screen.md`](design/journal-screen.md) |
| Trợ lý: màn trò chuyện, lỗi AI, câu trả lời khẩn cấp | [`docs/design/assistant-chat.md`](design/assistant-chat.md) |
| Trợ lý: đồng ý dữ liệu, khoá AI, ghi nhớ | [`docs/design/assistant-settings.md`](design/assistant-settings.md) |
| Nhận định AI trong thẻ khuyến nghị ở Hôm nay | [`docs/design/advice-insight.md`](design/advice-insight.md) |
| Bộ định dạng số, ngày, thời lượng | `apps/web/src/lib/format/` (import `@/lib/format`) |
| Thành phần cơ bản | `apps/web/src/components/ui/` |
| Bốn trạng thái dữ liệu | `apps/web/src/components/states/` |
| Trang trưng bày sống | `/thu-thanh-phan` (chạy `pnpm --filter @kinetiq/web dev`) |

## 1. Nguyên tắc

1. **Chỉ nền tối.** Không có chế độ sáng, không viết lớp `dark:`.
2. **Con số là nhân vật chính.** Điểm và chỉ số dùng `font-numeric tabular-nums`, cỡ `text-metric`
   hoặc `text-metric-xl`; nhãn và đơn vị nhỏ, màu phụ.
3. **Màu có nghĩa, không trang trí.** Xanh, vàng, đỏ chỉ cho trạng thái hồi phục; xanh dương cho
   strain, tím cho giấc ngủ, cam cho căng thẳng; vòng Năng lượng có bốn token riêng `energy-*`
   (xanh lá đậm, xanh ngọc, cam, đỏ). Không gradient, không emoji.
4. **Màu không bao giờ là tín hiệu duy nhất.** Trạng thái luôn kèm chữ hoặc biểu tượng.
5. **Một màn, một hành động chính.** Tối đa một nút `primary` nhìn thấy cùng lúc.
6. **Nói tiếng Việt như người thật.** Câu ngắn, cụ thể, nói người dùng làm gì được tiếp.
7. **Chuyển động để phản hồi, không để khoe.** Nội dung hiện đủ khi chuyển động tắt.
8. **Chỉ dùng token.** Bảng màu, cỡ chữ và bo góc mặc định của Tailwind đã bị xoá; lớp lạ như
   `text-sm`, `bg-gray-800`, `rounded-2xl` sẽ không sinh CSS. Tên trùng như `rounded-md` vẫn có
   nhưng mang giá trị token Kinetiq (14px), không phải giá trị Tailwind gốc.

## 2. Token

### 2.1 Màu

Lớp Tailwind có dạng `bg-*`, `text-*`, `border-*`, `stroke-*`, `fill-*`, `outline-*` với tên dưới đây.

| Token | Hex | Mục đích |
|---|---|---|
| `bg` | `#0a0c0f` | Nền trang, nền `html` |
| `surface` | `#13161b` | Thẻ, thanh điều hướng đáy |
| `surface-raised` | `#1b1f26` | Khối nổi trong thẻ, nút phụ, huy hiệu trung tính, khung xương |
| `surface-pressed` | `#232831` | Nền khi nhấn |
| `text` | `#f3f5f8` | Chữ chính |
| `text-muted` | `#a7b0be` | Chữ phụ, mô tả, nhãn trục |
| `text-subtle` | `#8f99a8` | Chú thích, mốc thời gian, chữ của điều khiển vô hiệu |
| `border` | `#2b313b` | Đường kẻ trang trí (không mang thông tin) |
| `border-strong` | `#6b7584` | Viền ô nhập, nút phụ (đạt 3:1) |
| `action` / `on-action` | `#f3f5f8` / `#0a0c0f` | Nút chính: khối sáng chữ tối |
| `focus` | `#8ec5ff` | Vòng focus bàn phím |
| `recovery-good` / `-soft` | `#3ee08f` / `#10281c` | Hồi phục 67–100 |
| `recovery-fair` / `-soft` | `#f4c24d` / `#2b2413` | Hồi phục 34–66 |
| `recovery-low` / `-soft` | `#ff6b66` / `#2f1716` | Hồi phục 0–33 |
| `attention` / `-soft` | `#f4c24d` / `#2b2413` | Cần chú ý hoặc cần soát (cờ ngoài khoảng tham chiếu, dòng xét nghiệm cần soát); không dùng cho hồi phục |
| `on-status` | `#0a0c0f` | Chữ trên khối màu trạng thái đặc |
| `strain` | `#4fa8ff` | Strain |
| `sleep` | `#a68cff` | Giấc ngủ |
| `stress` | `#ff9f5a` | Căng thẳng |
| `energy-full` | `#2fa84f` | Năng lượng 76–100 (Dồi dào) |
| `energy-ok` | `#22c7bd` | Năng lượng 51–75 (Ổn) |
| `energy-low` | `#ff8a2b` | Năng lượng 26–50 (Đang cạn) |
| `energy-drained` | `#ff5a5a` | Năng lượng 0–25 (Cần nghỉ) |
| `danger` | `#ff6b66` | Lỗi biểu mẫu, hành động nguy hiểm |
| `success` | `#3ee08f` | Thành công, chênh lệch tốt |
| `ring-track` | `#262b33` | Đường nền vòng điểm, thanh tiến độ (trang trí) |

**Cặp được phép.** Chỉ dùng cặp chữ–nền có trong
[`contrast-report.md`](design/contrast-report.md). Tóm tắt:

- `text`, `text-muted`, `text-subtle` trên `bg`, `surface`, `surface-raised`, `surface-pressed`.
- Màu trạng thái và màu chỉ số (`recovery-*`, `strain`, `sleep`, `stress`, `energy-*`, `danger`, `success`)
  làm chữ trên bốn nền trên.
- `recovery-*` trên `recovery-*-soft` cùng tông; `text` trên mọi `recovery-*-soft`.
- `attention` trên bốn nền trung tính và trên `attention-soft`; `text`, `text-muted` trên `attention-soft`.
- `on-status` trên `recovery-*` đặc; `on-action` trên `action`.
- Nét phi văn bản: `recovery-*`, `strain`, `sleep`, `stress`, `energy-*` trên `ring-track`; `border-strong` và
  `focus` trên bốn nền.

Cặp mới phải thêm vào `allowedPairs()` trong `docs/design/contrast-check.mjs`, chạy
`node docs/design/contrast-check.mjs --write` và đạt ngưỡng trước khi dùng.

Thêm từ ngoài: `on-action` trên `text-muted` (nền nút chính khi nhấn) là 8,94:1, đối xứng với cặp
`text-muted` trên `bg` đã đo.

**Không** dùng độ đục để làm nhạt chữ (`text-text/60`, `opacity-50`): tỉ lệ sẽ trượt khỏi bảng đã đo.

### 2.2 Kiểu chữ

Mỗi lớp mang sẵn cỡ, chiều cao dòng và độ đậm. Chi tiết và lý do ở
[`typography-vi.md`](design/typography-vi.md).

| Lớp | Cỡ / dòng | Dùng cho |
|---|---|---|
| `text-caption` | 12/16 | Mốc "Cập nhật lúc 14:02", chú thích |
| `text-footnote` | 13/18 | Mô tả thẻ, nhãn ô nhập, nút cỡ nhỏ, nhãn điều hướng |
| `text-body` | 16/24 | Chữ thường, ô nhập (bắt buộc ≥ 16px trên iOS) |
| `text-headline` | 17/24, 600 | Tiêu đề thẻ, tiêu đề trạng thái |
| `text-title-3` | 20/28, 600 | Tiêu đề mục (`SectionHeader`) |
| `text-title-2` | 24/32, 700 | Tiêu đề màn, số trong ô chỉ số nhỏ |
| `text-title-1` | 28/36, 700 | Tiêu đề lớn |
| `text-metric` | 36/40, 700 | Số chỉ số. Chỉ chữ số |
| `text-metric-xl` | 48/48, 700 | Điểm giữa vòng. Chỉ chữ số |

- Con số: `font-numeric tabular-nums`. Đơn vị (`ms`, `nhịp/phút`, `%`) đặt ở phần tử riêng
  `text-footnote text-text-muted`.
- Không `overflow-hidden`/`truncate` trên một dòng chữ có dấu nếu chưa có đệm dọc ≥ 0,125em
  (`Badge` đã có `py-0.5`). Ưu tiên cho chữ xuống dòng.
- `cn()` trong `@/lib/utils` đã biết thang cỡ chữ token, nên `cn("text-footnote", "text-text")` giữ
  cả hai lớp.

### 2.3 Bo góc

| Lớp | Giá trị | Dùng cho |
|---|---|---|
| `rounded-xs` | 6px | Chip nhỏ, khung xương dòng chữ |
| `rounded-sm` | 10px | Ô nhập, nút cỡ nhỏ, huy hiệu `md` |
| `rounded-md` | 14px | Nút cỡ thường |
| `rounded-lg` | 20px | Thẻ, nhóm danh sách, trạng thái |
| `rounded-xl` | 28px | Tấm trượt đáy |
| `rounded-full` | tròn | Nút biểu tượng, ảnh đại diện |

### 2.4 Khoảng cách và lưới

- Thang 4px mặc định của Tailwind (`p-4` = 16px) vẫn dùng được.
- Tên riêng: `min-h-touch`, `min-w-touch`, `size-touch`, `h-touch` (44px), `px-gutter` (16px),
  `h-header` (52px), `h-tabbar` (64px), `max-w-frame` (480px).
- Giữa các thẻ: `gap-3` (12px). Giữa các mục trong màn: `gap-6` tới `gap-8`. Đệm trong thẻ: `p-4`.
- Lưới 4 cột rãnh 12px trong bề rộng 370 pt; ô chỉ số chia `grid grid-cols-2 gap-3`.
- Mọi khối co theo chiều rộng: thêm `min-w-0` cho con của flex/grid, không đặt bề rộng cố định
  lớn hơn 370px.

## 3. Khung ứng dụng và safe-area

`apps/web/src/app/layout.tsx` đã dựng sẵn đầu trang dính (`pt-(--safe-top)`), vùng nội dung
(`px-gutter`, đệm đáy `calc(var(--tabbar-total)+1rem)`) và `BottomNav` (cộng `--safe-bottom`).
Màn mới **chỉ** trả nội dung của `<main>`; không tự thêm lề trái phải, không tự chừa thanh đáy.

- Không đặt phần tử `fixed` ở đáy mà không cộng `var(--tabbar-total)`.
- Phần tử dính dưới đầu trang dùng `top-(--header-total)`; neo cuộn dùng `scroll-mt-(--header-total)`.
- Dùng `min-h-dvh`, không `100vh`.
- Kích thước đích 402×874 và 430×932, không cuộn ngang. Sơ đồ và số đo ở
  [`app-frame.md`](design/app-frame.md).

## 4. Danh mục thành phần

Mọi thành phần nhận `className` và gộp bằng `cn`. Đường dẫn import dưới đây là chính xác; không có
tệp gom `@/components/ui` (trừ `@/components/states` có `index.ts`).

### 4.1 Trạng thái tương tác chung

Mọi thành phần bấm được có bốn trạng thái:

| Trạng thái | Cách thể hiện | Số đo |
|---|---|---|
| Mặc định | Nền theo biến thể | Xem từng thành phần |
| Nhấn (`:active`) | Thu `scale-(--press-scale)` (0,97) trong 100ms và đổi nền | Nền nhấn `surface-pressed`: `text` 13,54:1 |
| Focus (`:focus-visible`) | Outline 2px `focus`, cách mép 2px (`focusRing`) hoặc vẽ vào trong (`focusRingInset`) | `focus` ≥ 8,15:1 trên mọi nền |
| Vô hiệu (`disabled`) | Nền `surface-raised`, chữ `text-subtle`, viền `border`, không thu khi nhấn | `text-subtle` trên `surface-raised` 5,73:1 |

Không dùng `opacity` cho trạng thái vô hiệu. Lớp chung nằm ở
`@/components/ui/interaction` (`focusRing`, `focusRingInset`, `pressFeedback`); dùng chúng khi tự
viết phần tử bấm được mới.

Prop `demoState?: "pressed" | "focus"` (đặt `data-demo-state`) **chỉ** dùng ở `/thu-thanh-phan` để
vẽ tĩnh trạng thái; màn thật không truyền.

### 4.2 Button

```tsx
import { Button } from "@/components/ui/button"; // "use client"
import { buttonVariants } from "@/components/ui/button-variants"; // dùng được ở server
```

| Prop | Giá trị | Ghi chú |
|---|---|---|
| `variant` | `primary` (mặc định), `secondary`, `ghost`, `danger` | |
| `size` | `default` (cao 48px), `sm` (cao 44px) | Cả hai đủ vùng chạm 44 |
| `icon` | `ReactNode` | Biểu tượng lucide trước chữ, tự cỡ 20/16px |
| `loading` | `boolean` | Vòng xoay, `aria-busy`, `aria-disabled`, chặn `onClick`, vẫn giữ focus |
| `loadingText` | `ReactNode` | Ví dụ `"Đang đồng bộ…"` |
| `type` | mặc định `"button"` | Đặt `"submit"` trong biểu mẫu |

| Biến thể | Mặc định | Nhấn | Dùng khi |
|---|---|---|---|
| `primary` | `on-action` trên `action` 17,92:1 | trên `text-muted` 8,94:1 | Hành động chính duy nhất của màn: "Đồng bộ ngay", "Lưu nhật ký" |
| `secondary` | `text` trên `surface-raised` 15,13:1, viền `border-strong` | trên `surface-pressed` 13,54:1 | Hành động phụ: "Kết nối Garmin", "Thử lại" |
| `ghost` | `text` trên nền cha | trên `surface-pressed` 13,54:1 | Hành động nhẹ, liên kết "Xem tất cả", "Để sau" |
| `danger` | `danger` trên `recovery-low-soft` 6,01:1, viền `danger` | trên `surface-pressed` 5,31:1 | Xoá, ngắt kết nối; luôn có bước xác nhận |

```tsx
<Button icon={<RefreshCw />} loading={syncing} loadingText="Đang đồng bộ…" onClick={sync}>
  Đồng bộ ngay
</Button>

// Liên kết trông như nút (server component được):
<Link href="/chi-so" className={buttonVariants({ variant: "ghost", size: "sm" })}>Xem tất cả</Link>
```

### 4.3 IconButton

```tsx
import { IconButton } from "@/components/ui/icon-button"; // "use client"
<IconButton label="Đồng bộ ngay" icon={<RefreshCw />} variant="secondary" loading={syncing} onClick={sync} />
```

- Luôn 44×44, tròn. `label` **bắt buộc**, thành `aria-label` và `title`; kiểu không cho truyền
  `aria-label` hay `children`.
- `variant`: `ghost` (mặc định, trên đầu trang), `secondary` (nổi, có viền, trên thẻ), `primary`.
- `loading` thay biểu tượng bằng vòng xoay và chặn bấm.

### 4.4 Card

```tsx
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, cardVariants } from "@/components/ui/card";
```

- `Card` (`div`): `variant` = `default` (`bg-surface`), `raised` (`bg-surface-raised`, thẻ lồng),
  `outline` (viền `border` trên `bg`). Sẵn `rounded-lg p-4 gap-3 flex-col`.
- `CardHeader`: hàng tiêu đề trái, phần phụ phải. `CardTitle`: `text-headline`, mặc định `h3`, đổi
  bằng `as="h2" | "h3" | "h4" | "p"`. `CardDescription`: `text-footnote text-text-muted`.
  `CardFooter`: `text-caption text-text-subtle`, dùng cho "Cập nhật lúc 14:02".
- Cả thẻ bấm được: đặt `cardVariants({ interactive: true })` lên chính `Link` hoặc `button`
  (không lồng nút trong thẻ bấm được). Có đủ nhấn, focus, vô hiệu (`disabled` hoặc `aria-disabled`).

```tsx
<Link href="/chi-so" className={cn(cardVariants({ interactive: true }), "gap-1 p-3")}>
  <span className="text-footnote text-text-muted">Giấc ngủ</span>
  <span className="font-numeric text-title-2 text-sleep tabular-nums">{formatDuration(432)}</span>
</Link>
```

### 4.5 TextField

```tsx
import { TextField } from "@/components/ui/text-field"; // "use client"
<TextField label="Nhu cầu ngủ" name="nhu-cau-ngu" suffix="phút" hint="Từ 240 tới 720 phút." error={loi} required />
```

| Prop | Ghi chú |
|---|---|
| `label` | Bắt buộc, luôn hiện trên ô; không thay bằng placeholder |
| `hint` | Gợi ý dưới ô, `text-subtle` |
| `error` | Có giá trị thì `aria-invalid`, viền `danger`, dòng lỗi có biểu tượng; nối `aria-describedby` (lỗi trước gợi ý) |
| `suffix` | Đơn vị cuối ô: `kg`, `phút` |
| `required` | Thêm chữ "(bắt buộc)" vào nhãn |
| còn lại | Mọi thuộc tính `input` (`inputMode`, `defaultValue`, `onChange`…) trừ `size` |

Trạng thái: mặc định viền `border-strong` 3,88:1; focus viền và outline `focus`; lỗi viền `danger`
6,51:1; vô hiệu nền `bg`, chữ `text-subtle` 6,79:1. Ô nhập không có trạng thái nhấn riêng (chạm là
focus). Ô cao 48px, chữ 16px.

### 4.6 Badge và RecoveryBadge

```tsx
import { Badge, RecoveryBadge, getRecoveryLevel, RECOVERY_LEVELS } from "@/components/ui/badge";
<RecoveryBadge level={getRecoveryLevel(72)} />           // ✓ Hồi phục tốt
<RecoveryBadge level="low" appearance="solid" size="sm" /> // khối đỏ, chữ on-status
<Badge tone="sleep" size="sm">Ngủ {formatDuration(432)}</Badge>
```

- Chỉ hiển thị, không bấm được. Cần bấm thì dùng `Button`.
- `Badge` `tone`: `neutral`, `strain`, `sleep`, `stress`, `good`, `fair`, `low`, `good-solid`,
  `fair-solid`, `low-solid`. `size`: `sm` (24px, `text-caption`), `md` (28px, mặc định).
- `RecoveryBadge` luôn có biểu tượng và chữ cố định: `good` "Hồi phục tốt" (dấu tích),
  `fair` "Hồi phục vừa" (gạch ngang), `low` "Cần nghỉ ngơi" (tam giác chấm than).
  `appearance`: `soft` (mặc định) hoặc `solid`. `children` chỉ đổi chữ, giữ biểu tượng.
- `getRecoveryLevel(score)`: ≥ 67 `good`, 34–66 `fair`, còn lại `low`.

### 4.7 Skeleton

```tsx
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
<Skeleton shape="title" /> <Skeleton shape="metric" /> <Skeleton shape="circle" className="size-12" />
<SkeletonText lines={3} />
```

`shape`: `text` (mặc định, cao 16px), `title`, `metric`, `circle`, `block`. Luôn `aria-hidden`;
đặt trong `LoadingState` để có `role="status"` và chữ cho trình đọc màn hình.

### 4.8 SectionHeader

```tsx
import { SectionHeader } from "@/components/ui/section-header";
<SectionHeader
  titleId="chi-so-chinh"
  title="Chỉ số chính"
  description="So với nền 28 ngày"
  action={<Link href="/chi-so" className={buttonVariants({ variant: "ghost", size: "sm" })}>Xem tất cả</Link>}
/>
```

`level`: `2` (mặc định, `h2` `text-title-3`) hoặc `3` (`h3` `text-headline`). `titleId` để
`<section aria-labelledby>` trỏ vào.

### 4.9 ListRow và ListGroup

```tsx
import { ListGroup, ListRow } from "@/components/ui/list-row";
<ListGroup label="Chỉ số chính">
  <li><ListRow icon={<HeartPulse />} title="HRV" description="+4 ms so với nền" value="58 ms" href="/chi-so" /></li>
  <li><ListRow title="Kiểm tra kết nối Garmin" onClick={check} disabled={!isAdmin} /></li>
  <li><ListRow icon={<Watch />} title="Nhịp tim nghỉ" value="52 nhịp/phút" trailing={<RecoveryBadge level="fair" size="sm" />} /></li>
</ListGroup>
```

- Có `href` → `Link`; có `onClick` → `button` (có thể `disabled`); không có → dòng tĩnh `div`.
  Không truyền cả hai (kiểu chặn). Dòng bấm được tự có mũi tên.
- Cao tối thiểu 56px. Nhấn chỉ đổi nền (không thu nhỏ vì dòng nằm sát nhau); focus vẽ vào trong.
- `value` tự dùng `font-numeric tabular-nums`; có cả `value` và `trailing` thì xếp chồng bên phải.
- `ListGroup` là `ul` nền `surface`, kẻ `border` giữa dòng; mỗi `ListRow` bọc trong `li`.

### 4.10 Spinner

`import { Spinner } from "@/components/ui/spinner";` Biểu tượng xoay trang trí (`aria-hidden`).
`Button` và `IconButton` đã dùng sẵn qua `loading`; chỉ dùng trực tiếp khi tự dựng điều khiển mới,
và luôn kèm chữ hoặc `aria-busy`.

### 4.11 Thành phần miền (chưa có trong bộ cơ bản)

Vòng điểm, thẻ khuyến nghị, ô chỉ số là thành phần miền, dựng trong
`apps/web/src/components/<miền>/` từ bộ cơ bản: ô chỉ số = `cardVariants({ interactive: true })` +
`font-numeric`; thẻ khuyến nghị = `Card` + `RecoveryBadge`. Nút đồng bộ đã có: `SyncButton` trong
`apps/web/src/components/sync/`, đặt dưới tiêu đề màn Hôm nay ([`sync-button.md`](design/sync-button.md)).
Vòng điểm theo hướng dẫn SVG ở [`motion.md`](design/motion.md) và màu nét trên `ring-track`.

## 5. Bốn trạng thái dữ liệu

```tsx
import { EmptyState, LoadingState, ErrorState, OfflineState } from "@/components/states";
```

| Trạng thái | Khi nào | Vai trò ARIA | Lời văn mặc định |
|---|---|---|---|
| `LoadingState` | Đang chờ dữ liệu lần đầu, chưa có gì để hiện | `role="status"`, `aria-busy="true"` | "Đang tải dữ liệu hôm nay…" |
| `EmptyState` | Tải xong nhưng không có dữ liệu (chưa đeo đồng hồ, chưa ghi nhật ký) | `role="status"` | "Chưa có dữ liệu đêm qua" + hướng dẫn đồng bộ Garmin |
| `ErrorState` | Gọi API thất bại, người dùng làm lại được | `role="alert"` | "Không tải được dữ liệu" + nút "Thử lại" |
| `OfflineState` | `navigator.onLine` là false hoặc service worker trả bản lưu | `role="status"` | "Bạn đang ngoại tuyến" + "Đang xem dữ liệu đã lưu lúc 22:45, 14/11/2026…" |

Props chung: `title`, `description`, `icon` (ghi đè mặc định), `action` (thường
`Button variant="secondary" size="sm"` hoặc `Link` tô `buttonVariants`), `layout`, `headingLevel`
(`2` mặc định hoặc `3`).

- `layout="section"` (mặc định): khối `surface` bo tròn, thay chỗ một thẻ hay một mục.
- `layout="page"`: căn giữa cả vùng nội dung, khi cả màn không có gì.
- `layout="banner"`: dải ngang phía trên nội dung vẫn hiện (chỉ `EmptyState`, `ErrorState`,
  `OfflineState`). Ngoại tuyến mà có bản lưu thì **luôn** dùng banner và vẫn hiện dữ liệu.

Riêng từng cái:

- `LoadingState` có `children` thì chỉ hiện khung xương bạn truyền (mô phỏng bố cục thật), `title`
  thành chữ ẩn cho trình đọc màn hình. Ưu tiên cách này trên màn có bố cục biết trước.
- `ErrorState` (`"use client"`): `onRetry`, `retrying` (nút thành "Đang thử lại…"), `retryLabel`.
- `OfflineState`: `savedAt?: Date | number | null`. Không có thì mô tả "Máy này chưa lưu dữ liệu
  nào…". Hàm `describeOffline(savedAt)` trả cùng câu nếu cần dùng ở nơi khác.

Chọn trạng thái theo thứ tự: ngoại tuyến (banner, vẫn hiện bản lưu) → đang tải lần đầu → lỗi →
trống → dữ liệu. Khi tải lại mà đã có dữ liệu cũ, giữ dữ liệu cũ và báo bằng `loading` trên nút,
không thay bằng `LoadingState`.

## 6. Chuyển động

Bảng đầy đủ ở [`motion.md`](design/motion.md). Lớp có sẵn: `animate-fade-in`, `animate-page-enter`
(đã gắn ở `<main>`), `animate-sheet-up`, `animate-skeleton`, `animate-sync-spin`,
`animate-ring-fill`; thời lượng `duration-(--duration-fast)`…; đường cong `ease-standard`,
`ease-enter`, `ease-exit`, `ease-ring`.

- Các lớp `animate-*` tự có bản giảm chuyển động (biến bị ghi đè trong `motion.css`); không cần
  `motion-safe:`.
- Chuyển động tự viết (transition, transform) phải thêm `motion-reduce:transition-none` hoặc bọc
  `motion-safe:`. `--press-scale` tự bằng 1 khi giảm chuyển động.
- Không viết số cứng như `duration-300`, `200ms`; dùng `--duration-*`.
- Không thêm thư viện hoạt ảnh.

## 7. Trợ năng: checklist trước khi gộp

- [ ] Không cuộn ngang ở 402×874 và 430×932: `document.documentElement.scrollWidth === clientWidth`.
- [ ] Nội dung không nằm dưới Dynamic Island; không có phần tử `fixed` đè thanh đáy.
- [ ] Mọi vùng chạm ≥ 44×44 (`offsetWidth`/`offsetHeight`, không đo khi đang thu nhỏ).
- [ ] Chữ chỉ dùng cặp trong `contrast-report.md`; không làm nhạt bằng độ đục.
- [ ] Trạng thái hồi phục có chữ hoặc biểu tượng (`RecoveryBadge`), không chỉ màu.
- [ ] Mỗi màn có đúng một `h1`; mục dùng `<section aria-labelledby>` với `SectionHeader titleId`.
- [ ] Nút chỉ có biểu tượng dùng `IconButton` (bắt buộc `label`); biểu tượng trang trí `aria-hidden`.
- [ ] Ô nhập có nhãn hiển thị; lỗi nối `aria-describedby` (dùng `TextField`).
- [ ] Đang tải có `aria-busy` và chữ; lỗi dùng `role="alert"`.
- [ ] Đi hết màn bằng phím Tab: thứ tự hợp lý, vòng focus `focus` luôn nhìn thấy.
- [ ] Bật "Giảm chuyển động" (macOS/iOS): không có gì xoay, trượt hay nhấp nháy; nội dung đủ.
- [ ] `lang="vi"` đã có ở `layout.tsx`; không chèn chữ tiếng Anh vào giao diện.

## 8. Lời văn tiếng Việt và định dạng số liệu

### 8.1 Lời văn

- Xưng "bạn", gọi app là "Kinetiq". Câu ngắn, chủ động, không chấm than.
- Nút là động từ cụ thể: "Đồng bộ ngay", "Lưu nhật ký", "Thử lại", "Kiểm tra kết nối". Không "OK",
  "Xác nhận" chung chung.
- Lỗi nói chuyện gì xảy ra và làm gì tiếp: "Máy chủ Kinetiq chưa phản hồi. Dữ liệu của bạn vẫn an
  toàn, hãy thử lại sau ít phút." Không đổ lỗi người dùng, không mã lỗi thô.
- Đang xử lý dùng dấu ba chấm một ký tự `…`: "Đang đồng bộ…".
- Viết hoa chữ đầu câu và tên riêng (Garmin, Kinetiq, HRV); tên thứ viết hoa: "Thứ Hai",
  "Chủ Nhật".
- Thuật ngữ cố định: Hồi phục, Giấc ngủ, Strain, HRV, Nhịp tim nghỉ, Căng thẳng, Nhật ký, Trợ lý.
- Không lorem ipsum, không số tròn giả; dữ liệu mẫu dùng số thực tế như `58 ms`, `8.432 bước`.

### 8.2 Định dạng: luôn qua `@/lib/format`

| Hàm | Ví dụ đầu vào | Kết quả |
|---|---|---|
| `formatDuration(phút)` | `432`, `45` | `7g12p`, `45p` |
| `formatTime(date)` | `2026-11-14T15:45:00Z` | `22:45` (giờ `Asia/Ho_Chi_Minh`) |
| `formatDate(date)` | cùng mốc | `14/11/2026` |
| `formatWeekday(date)` | cùng mốc | `Thứ Bảy` |
| `formatWithUnit(v, đơn vị)` | `58, "ms"`; `8432, "bước"` | `58 ms`; `8.432 bước` |
| `formatPercent(v)` | `72` | `72%` |
| `formatNumber(v, { fractionDigits })` | `12.4, { fractionDigits: 1 }` | `12,4` |
| `formatRange(a, b, đơn vị?)` | `12, 14` | `12–14` |
| `formatDelta(v, đơn vị?)` | `4, "ms"`; `-3, "ms"` | `+4 ms`; `−3 ms` |
| `startOfVnWeek(date)` | bất kỳ | 00:00 Thứ Hai đầu tuần, giờ VN |

Giá trị thiếu hoặc không hợp lệ hiện `—` (`EMPTY_VALUE`). Tuần bắt đầu Thứ Hai
(`WEEKDAY_LABELS`). Không gọi `toLocaleString`, `Intl` hay `date.getHours()` trực tiếp trong
thành phần.

## 9. Dựng một màn mới: từng bước

1. **Tạo route** `apps/web/src/app/<duong-dan-khong-dau>/page.tsx` (server component), xuất
   `metadata = { title: "…" }`. Nếu là mục của thanh đáy thì sửa `@/lib/navigation/nav-items`
   (ngoài phạm vi màn thường).
2. **Một `h1`** `text-title-2` và các `<section aria-labelledby>` có `SectionHeader titleId`.
   Bọc toàn màn trong `flex min-w-0 flex-col gap-6`. Không thêm lề ngang.
3. **Lấy dữ liệu và chọn trạng thái** theo mục 5. Phần cần `onClick`, state hay hook tách ra tệp
   `"use client"` cạnh `page.tsx`.
4. **Ghép từ bộ cơ bản**: `Card`, `ListRow`, `Badge`, `Button`. Thiếu thành phần thì dựng trong
   `components/<miền>/` từ lớp token và `interaction.ts`, không chép lớp shadcn gốc.
5. **Định dạng mọi số** qua `@/lib/format`; con số dùng `font-numeric tabular-nums`.
6. **Viết test trước** dạng `it.todo("…")` trong `*.test.ts` cạnh tệp: ca thường, biên, lỗi, trợ năng.
7. **Tự kiểm**: `pnpm --filter @kinetiq/web dev`, mở màn ở 402×874 và 430×932, chạy checklist mục 7,
   rồi `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.

### Ví dụ hoàn chỉnh: màn Nhật ký

Đặc tả đầy đủ (form tối, điền bù, danh mục, lịch sử) ở [`journal-screen.md`](design/journal-screen.md).
Ví dụ này chỉ cho thấy cách ghép trang theo các bước trên.

`apps/web/src/app/nhat-ky/page.tsx`: server component, một `h1`, lối sang danh mục, phần tương tác tách ra.

```tsx
import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JournalPanel } from "@/components/journal/journal-panel";
import { buttonVariants } from "@/components/ui/button-variants";

export const metadata: Metadata = { title: "Nhật ký" };

export default async function JournalPage({ searchParams }: PageProps<"/nhat-ky">) {
  const params = await searchParams;
  // `?ngay=YYYY-MM-DD` mở một ngày trong lịch sử; ngày sai dạng, tương lai hay quá 60 ngày thì panel bỏ qua.
  const requested = typeof params.ngay === "string" ? params.ngay : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-title-2 text-text">Nhật ký</h1>
        <Link href="/toi/nhat-ky" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ListChecks /> Danh mục
        </Link>
      </div>
      <JournalPanel requestedDate={requested} />
    </div>
  );
}
```

Trong `JournalPanel` (`"use client"`), chọn trạng thái theo mục 5 rồi ghép thẻ điền bù, form và lịch sử. Phần lịch sử
dùng nguyên bộ cơ bản:

```tsx
<section aria-labelledby="lich-su" className="flex min-w-0 flex-col gap-3">
  <SectionHeader titleId="lich-su" title="14 ngày gần nhất" description="Chạm để xem, sửa" />
  {historyFailed ? (
    <ErrorState headingLevel={3} title="Không tải được lịch sử nhật ký" onRetry={reloadHistory} />
  ) : (
    <ListGroup label="14 ngày gần nhất">
      {days.map((day) => (
        <li key={day.date}>
          <ListRow
            href={`/nhat-ky?ngay=${day.date}`}
            title={`${formatWeekday(day.at)}, ${formatDayMonth(day.at)}`}
            description={day.status === "filled" ? summarizeEntries(day, items) : undefined}
            value={day.status === "filled" ? `${day.entries.length} mục` : undefined}
            trailing={
              day.status === "skipped" ? (
                <Badge tone="neutral" size="sm" icon={<CircleMinus />}>Đã bỏ qua</Badge>
              ) : day.status === "empty" ? (
                <span className="text-footnote text-text-subtle">Chưa ghi</span>
              ) : undefined
            }
          />
        </li>
      ))}
    </ListGroup>
  )}
</section>
```

`formatDayMonth` (`14/12`) và `summarizeEntries` ("Kẽm 15 mg, Cà phê 2 tách và 3 mục khác") là hàm thuần của luồng
FE trong `components/journal/*-logic.ts`, có test cạnh tệp; số và đơn vị bên trong vẫn đi qua `@/lib/format`.

Đang tải: `apps/web/src/app/nhat-ky/loading.tsx` trả `LoadingState` có khung xương giống form:

```tsx
import { LoadingState } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <LoadingState title="Đang tải nhật ký…">
      <Skeleton shape="title" />
      <div className="flex flex-col gap-px overflow-hidden rounded-lg">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} shape="block" className="h-13 rounded-none" />
        ))}
      </div>
    </LoadingState>
  );
}
```

Thành phần riêng của màn (công tắc, ô tích, thang 1–5, ô số trong hàng) dựng trong `components/journal/` theo
bước 4; số đo và lớp ở [`journal-screen.md`](design/journal-screen.md) mục 2.2.

## 10. Không làm

- Không dùng lớp mặc định của Tailwind/shadcn đã bị xoá: `text-sm`, `text-lg`, `bg-gray-*`,
  `bg-primary`/`text-muted-foreground` trong code mới (chỉ còn để tương thích thành phần shadcn sinh
  ra), `rounded-2xl`.
- Không thêm màu hex, `rgb()`, `color-mix` hay `/50` độ đục vào lớp; cần màu mới thì thêm token và
  đo tương phản.
- Không làm nhạt trạng thái vô hiệu bằng `opacity`.
- Không chỉ dùng màu cho trạng thái; không dùng đỏ/xanh cho thứ không phải hồi phục, lỗi, thành công.
- Không gradient, không emoji, không ảnh minh hoạ trang trí, không bóng đổ lớn.
- Không đặt nút bấm được nhỏ hơn 44×44, kể cả nút "nhỏ".
- Không placeholder thay nhãn; không ô nhập chữ dưới 16px.
- Không `100vh`, không bề rộng cố định > 370px, không `overflow-x` cuộn ngang trong màn.
- Không `fixed` ở đáy mà quên `--tabbar-total` / `--safe-bottom`.
- Không định dạng số, ngày, giờ bằng tay; không `AM/PM`, không `12.4`, không `8,432`.
- Không viết `duration-300`, `ease-in-out` hay keyframe mới khi đã có token chuyển động; không thêm
  thư viện hoạt ảnh.
- Không lồng nút trong thẻ bấm được; không lồng `<a>` trong `<button>`.
- Không truyền `demoState` ngoài trang `/thu-thanh-phan`.
- Không chữ tiếng Anh trong giao diện, không lorem ipsum.
