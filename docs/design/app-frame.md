# Khung ứng dụng

Nguồn token: biến `:root` và `--spacing-*` trong `apps/web/src/styles/tokens.css`.
Khung đích: iPhone 402×874 pt (iPhone 16 Pro / 17 Pro) và 430×932 pt (Pro Max), PWA chạy độc lập,
chỉ nền tối.

## Điều kiện bắt buộc

- Thẻ meta: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
  Thiếu `viewport-fit=cover` thì `env(safe-area-inset-*)` luôn bằng 0.
- `<meta name="theme-color" content="#0a0c0f">` (trùng `--color-bg`) và
  `apple-mobile-web-app-status-bar-style` = `black-translucent` để nền chạy dưới thanh trạng thái.
- `html, body` dùng `bg-bg text-text`, `overflow-x: clip` trên khung để chặn cuộn ngang.
- Chiều cao khung dùng `min-h-dvh`, không dùng `100vh` (sai trên Safari khi thanh địa chỉ co giãn).

## Biến khung

| Biến | Giá trị | Vai trò |
|---|---|---|
| `--safe-top` | `env(safe-area-inset-top)` | Đẩy đầu trang xuống dưới Dynamic Island (khoảng 62 pt trên 402×874) |
| `--safe-bottom` | `env(safe-area-inset-bottom)` | Chừa thanh home (khoảng 34 pt) |
| `--safe-left`, `--safe-right` | `env(...)` | Khi xoay ngang |
| `--header-height` | 52px | Đầu trang, chưa gồm safe-area |
| `--header-total` | `--header-height + --safe-top` | Chiều cao thật của đầu trang |
| `--tabbar-height` | 64px | Thanh đáy, chưa gồm safe-area |
| `--tabbar-total` | `--tabbar-height + --safe-bottom` | Chiều cao thật của thanh đáy, cũng là phần đệm đáy của vùng nội dung |
| `--touch-min` | 44px | Vùng chạm tối thiểu |
| `--gutter` | 16px | Lề trái phải |
| `--frame-max` | 480px | Cột ứng dụng tối đa, căn giữa trên màn rộng |

Tương ứng trong Tailwind: `min-h-touch`, `min-w-touch`, `px-gutter`, `h-header`, `h-tabbar`,
`max-w-frame`. Biến safe-area dùng cú pháp v4 `pt-(--safe-top)`, `pb-(--tabbar-total)`.

## Cấu trúc

1. **Đầu trang** cố định (`sticky top-0`), `padding-top: var(--safe-top)`, cao
   `--header-total`, nền `bg` hơi đục khi nội dung cuộn dưới. Chứa: chọn ngày ở giữa, chọn thành
   viên bên trái (ảnh đại diện 32px trong vùng chạm 44px; bộ chọn chỉ hiện cho chủ gia đình có ít nhất
   một thành viên, làm ở E9, E4 chưa dựng; `member`, người chưa có gia đình và Admin hệ thống không thấy,
   xem [báo cáo PO](../../plans/261211-2118-70-e4-today/reports/po-member-picker.md)). Nút "Đồng bộ ngay" không nằm ở đầu trang
   mà dưới tiêu đề màn Hôm nay ([`sync-button.md`](sync-button.md)).
2. **Vùng nội dung** cuộn dọc duy nhất, `padding-inline: var(--gutter)`,
   `padding-bottom: calc(var(--tabbar-total) + 16px)` để thẻ cuối không bị thanh đáy che.
3. **Thanh điều hướng đáy** cố định (`fixed bottom-0`), cao `--tabbar-total`,
   `padding-bottom: var(--safe-bottom)`, nền `surface`, viền trên `border`. Năm mục chia đều
   (mỗi mục 402 ÷ 5 ≈ 80 pt rộng, 64 pt cao, vượt 44×44):
   **Hôm nay · Chỉ số · Trợ lý · Nhật ký · Tôi**. Mỗi mục gồm biểu tượng 24px và nhãn
   `text-footnote`; mục đang chọn dùng màu `text` và `aria-current="page"`, mục khác dùng
   `text-muted`. Nhãn luôn hiện, không chỉ dựa vào màu hay biểu tượng.

4. **Lời nhắc nhật ký** (`JournalPromptHost`, gắn trong `layout.tsx` sau `AuthGate`): tấm trượt đáy `z-50` phủ
   lên cả thanh đáy, mở trên màn đang xem khi tới giờ nhắc (mặc định 22:00) hoặc buổi sáng khi hôm qua chưa ghi.
   Không mở trên `/nhat-ky`. Mục **Nhật ký** của thanh đáy dẫn tới `/nhat-ky`; danh mục mục ghi nằm ở
   `/toi/nhat-ky`, vào từ dòng **Danh mục nhật ký** ở màn Tôi. Chi tiết ở [`journal-screen.md`](journal-screen.md).

## Lưới và khoảng cách

- Thang 4px (`--spacing: 0.25rem`). Khoảng giữa các thẻ 12px (`gap-3`), đệm trong thẻ 16px (`p-4`).
- Lưới nội dung 4 cột, rãnh 12px, trong bề rộng 370 pt (402 − 2×16). Bốn vòng chiếm 4 ô
  bằng nhau (mỗi ô khoảng 86 pt), thẻ "Chỉ số chính" chia hai cột, bảy ô, ô cuối trải hai cột.
- Thẻ: `bg-surface rounded-lg`, phần tử nổi trong thẻ: `bg-surface-raised`.
- Mọi thành phần co theo chiều rộng (`min-w-0`, không đặt chiều rộng cố định lớn hơn 370 pt),
  nên 402 và 430 đều không cuộn ngang.

## Sơ đồ ở 402×874

```text
 0 ┌──────────────────────────────────────────┐
   │ ░░░░░░░░░░░ [ Dynamic Island ] ░░░░░░░░░ │  --safe-top ≈ 62
62 ├──────────────────────────────────────────┤
   │ (TA)      ‹  Hôm nay, 01/12  ›           │  đầu trang 52, mỗi nút 44×44
114├──────────────────────────────────────────┤
   │16│                                     │16│  --gutter
   │  │  Cập nhật lúc 14:02 [⟳ Đồng bộ ngay]│  │  nút đồng bộ, cao 44 (sync-button.md)
   │  │  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐│  │
   │  │  │  86  │ │  72  │ │  68  │ │ 11,4 ││  │  bốn vòng
   │  │  │Giấc  │ │Hồi   │ │Năng  │ │Strain││  │
   │  │  │ngủ   │ │phục  │ │lượng │ │      ││  │  trạng thái có chữ + biểu tượng
   │  │  └──────┘ └──────┘ └──────┘ └──────┘│  │
   │  │  ┌───────────────────────────────────┐  │
   │  │  │ Khuyến nghị hôm nay               │  │
   │  │  │ Chạy nhẹ 45 phút, strain 12–14    │  │  vùng nội dung cuộn
   │  │  └───────────────────────────────────┘  │
   │  │  ┌────────────────┐┌────────────────┐   │
   │  │  │ HRV     58 ms  ││ Nhịp nghỉ  52  │   │  Chỉ số chính, 2 cột
   │  │  └────────────────┘└────────────────┘   │
   │  │           … cuộn tiếp …                 │
776├──────────────────────────────────────────┤
   │ Hôm nay  Chỉ số  Trợ lý  Nhật ký   Tôi   │  thanh đáy 64, mỗi mục ≈ 80×64
840├──────────────────────────────────────────┤
   │               ▬▬▬▬▬▬▬▬▬                  │  --safe-bottom ≈ 34 (thanh home)
874└──────────────────────────────────────────┘
```

Vùng nội dung nhìn thấy: 874 − 114 − 98 = 662 pt. Ở 430×932 bố cục giữ nguyên, các ô giãn theo
chiều rộng 398 pt.

## Màn rộng

Trên iPad hoặc máy tính, cột ứng dụng giữ `max-w-frame` (480px) căn giữa, thanh đáy cũng giới hạn
trong cột đó; phần nền hai bên dùng `bg`.
