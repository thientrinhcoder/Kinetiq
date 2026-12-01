# Hướng dẫn "Thêm vào MH chính"

Màn hướng dẫn cài Kinetiq lên màn hình chính iPhone qua Safari. Safari iOS không có lời nhắc cài
tự động (không có sự kiện `beforeinstallprompt`), nên app tự hiện một tấm trượt đáy chỉ cách làm.
Token: `apps/web/src/styles/tokens.css`, `apps/web/src/styles/motion.css`. Khung: `docs/design/app-frame.md`.

## Khi nào hiện

Hiện khi **tất cả** điều kiện sau đúng:

1. Thiết bị là iPhone hoặc iPad và trình duyệt là Safari: user agent có `iPhone|iPad|iPod`
   (hoặc `Macintosh` kèm `navigator.maxTouchPoints > 1` cho iPad), có `Safari`, và **không** có
   `CriOS`, `FxiOS`, `EdgiOS`, `OPiOS` (các trình duyệt khác trên iOS không có mục thêm vào màn
   hình chính đầy đủ).
2. App **chưa** chạy ở chế độ standalone: `navigator.standalone !== true` và
   `matchMedia("(display-mode: standalone)").matches === false`.
3. Người dùng chưa từng đóng hướng dẫn: không có khoá `kinetiq.a2hs.dismissed` trong
   `localStorage` (đọc trong `try/catch`; lỗi thì coi như chưa đóng nhưng chỉ hiện một lần trong
   phiên, ghi nhớ bằng biến trong bộ nhớ).
4. Người dùng đã đăng nhập và đang ở màn **Hôm nay**, sau khi dữ liệu đầu tiên hiện ra khoảng
   2 giây. Không chen vào màn đăng nhập hay đang nhập liệu.

Không hiện trên Android, máy tính, hoặc khi đã mở từ biểu tượng ở màn hình chính.

## Cách đóng và không hiện lại

- Bấm **Đã hiểu**, bấm nút đóng (×), chạm nền mờ phía trên, vuốt tấm trượt xuống, hoặc nhấn
  `Esc` (bàn phím ngoài) đều đóng tấm trượt.
- Mọi cách đóng đều ghi `localStorage["kinetiq.a2hs.dismissed"] = "1"`; hướng dẫn không tự hiện lại.
- Muốn xem lại: mục **Tôi → Cài Kinetiq lên màn hình chính** mở lại đúng tấm trượt này. Mục này
  chỉ có khi điều kiện 1 và 2 đúng.
- Khi đóng, tiêu điểm trả về phần tử đã có tiêu điểm trước khi tấm trượt mở.

## Lời văn

Tiêu đề: **Cài Kinetiq lên màn hình chính**

Mô tả: Mở Kinetiq như một ứng dụng: toàn màn hình, mở nhanh từ màn hình chính, không có thanh địa
chỉ.

Các bước:

1. **Bấm nút Chia sẻ** ở thanh công cụ Safari (hình vuông có mũi tên chỉ lên).
   Chú thích nhỏ dưới bước: Nếu không thấy, bấm nút ••• cạnh thanh địa chỉ rồi chọn **Chia sẻ**.
2. **Kéo xuống và chọn "Thêm vào MH chính"** trong bảng chia sẻ.
   Chú thích: Nếu chưa thấy, bấm **Sửa tác vụ** ở cuối danh sách để thêm mục này.
3. **Bấm "Thêm"** ở góc trên bên phải. Biểu tượng Kinetiq sẽ xuất hiện trên màn hình chính.

Dòng cuối (chữ nhỏ): Từ lần sau, hãy mở Kinetiq bằng biểu tượng trên màn hình chính.

Nút chính: **Đã hiểu**. Nút đóng (×) có nhãn trình đọc màn hình **Đóng hướng dẫn cài đặt**.

Ghi chú: tên mục "Thêm vào MH chính" và "Thêm" khớp nhãn Safari khi iPhone đặt ngôn ngữ tiếng Việt.
Lời văn không gắn số phiên bản iOS; chú thích bước 1 phủ trường hợp Safari gom nút Chia sẻ vào
menu •••.

## Bố cục ở 402×874

Tấm trượt đáy nằm trong cột `max-w-frame`, cao theo nội dung (khoảng 460 pt), phía trên là nền mờ.

```text
 0 ┌──────────────────────────────────────────┐
   │ ░░░░░░░░░░░ [ Dynamic Island ] ░░░░░░░░░ │
   │                                          │
   │        (màn Hôm nay phía sau,            │  nền mờ: bg 70% đục,
   │         phủ nền mờ, chạm để đóng)        │  aria-hidden phía sau
   │                                          │
380├──────────────────────────────────────────┤  bo góc trên --radius-xl (28)
   │                 ▬▬▬▬▬                    │  tay nắm 36×5, border-strong
   │16                                    (×) │  nút đóng 44×44
   │  ┌────┐                                  │
   │  │ ◎K │  Cài Kinetiq lên                 │  biểu tượng 56 (icon.svg),
   │  └────┘  màn hình chính                  │  tiêu đề text-title-3
   │  Mở Kinetiq như một ứng dụng: toàn màn   │  mô tả text-body, text-muted
   │  hình, mở nhanh, không có thanh địa chỉ. │
   │  ┌──────────────────────────────────────┐│
   │  │ ① [⇪]  Bấm nút Chia sẻ ở thanh công  ││  mỗi bước: surface-raised,
   │  │        cụ Safari                     ││  radius-md, p-3, min-h 56
   │  │        Không thấy? Bấm ••• → Chia sẻ ││  chú thích text-footnote
   │  ├──────────────────────────────────────┤│
   │  │ ② [⊞]  Chọn "Thêm vào MH chính"      ││
   │  ├──────────────────────────────────────┤│
   │  │ ③ [✓]  Bấm "Thêm" ở góc trên phải    ││
   │  └──────────────────────────────────────┘│
   │  Từ lần sau, mở Kinetiq từ màn hình chính│  text-caption, text-subtle
   │  ┌──────────────────────────────────────┐│
   │  │              Đã hiểu                 ││  nút chính cao 52, radius-md
   │  └──────────────────────────────────────┘│
840├──────────────────────────────────────────┤
   │               ▬▬▬▬▬▬▬▬▬                  │  padding-bottom: --safe-bottom + 16
874└──────────────────────────────────────────┘
```

Chi tiết:

- Số bước ①②③: vòng tròn 24 pt, nền `surface-pressed`, chữ `text`, `font-numeric`.
- Biểu tượng minh hoạ mỗi bước 24 pt, nét `text-muted`, vẽ lại hình nút Chia sẻ, dấu cộng trong ô
  vuông, và dấu tích; chỉ để minh hoạ, chữ của bước tự đủ nghĩa.
- Không có mũi tên chỉ xuống thanh công cụ Safari: vị trí thanh công cụ thay đổi theo bố cục tab
  của Safari, mũi tên dễ chỉ sai.
- Ở 430×932 bố cục giữ nguyên, khối bước giãn theo chiều rộng 398 pt.

## Token dùng

| Phần | Token |
|---|---|
| Nền mờ | `--color-bg` độ đục 70% (lớp `bg-bg/70`; chỉ trang trí, không chứa chữ) |
| Tấm trượt | `bg-surface`, `rounded-t-xl` (`--radius-xl`), viền trên `--color-border` |
| Tay nắm | `--color-border-strong`, 36×5, bo tròn |
| Tiêu đề | `text-title-3`, `--color-text` |
| Mô tả | `text-body`, `--color-text-muted` |
| Ô bước | `bg-surface-raised`, `rounded-md`, `p-3`, khoảng cách `gap-2` |
| Chữ bước | `text-body`, `--color-text`; chú thích `text-footnote`, `--color-text-muted` |
| Dòng cuối | `text-caption`, `--color-text-subtle` |
| Nút chính | `bg-action`, chữ `--color-on-action`, `text-headline`, cao 52, `rounded-md` |
| Viền tiêu điểm | `--color-focus`, 2px, cách 2px |
| Lề, an toàn | `px-gutter`, `pb-[calc(var(--safe-bottom)+16px)]` |
| Chuyển động | `--animate-sheet-up` cho tấm trượt, `--animate-fade-in` cho nền mờ |

## Trợ năng

- Tấm trượt là `role="dialog"`, `aria-modal="true"`, `aria-labelledby` trỏ tới tiêu đề,
  `aria-describedby` trỏ tới mô tả. Nội dung phía sau đặt `inert`.
- Các bước là danh sách có thứ tự (`<ol>`), trình đọc màn hình đọc "1 trên 3…".
- Mọi điều khiển có vùng chạm tối thiểu 44×44 pt (`min-h-touch min-w-touch`): nút đóng 44×44,
  nút **Đã hiểu** cao 52 và rộng hết cột.
- Nút đóng chỉ có biểu tượng nên có `aria-label="Đóng hướng dẫn cài đặt"`.
- Biểu tượng minh hoạ, tay nắm và số trong vòng tròn trang trí đặt `aria-hidden="true"`.
- Khi mở: tiêu điểm đặt vào tiêu đề (`tabIndex={-1}`); tiêu điểm bị giữ trong tấm trượt; khi đóng
  trả tiêu điểm về chỗ cũ.
- `prefers-reduced-motion: reduce`: `--animate-sheet-up` tự đổi thành mờ dần 160ms (đã có trong
  `motion.css`), không trượt lên; vuốt xuống để đóng vẫn dùng được nhưng không có quán tính.
- Chữ co theo cỡ chữ hệ thống; ở cỡ lớn, tấm trượt cuộn trong (`max-h-[85dvh] overflow-y-auto`),
  nút **Đã hiểu** vẫn chạm được.
- Tỉ lệ tương phản dùng cặp đã đo trong `docs/design/contrast-report.md` (chữ `text`,
  `text-muted`, `text-subtle` trên `surface` và `surface-raised`).
