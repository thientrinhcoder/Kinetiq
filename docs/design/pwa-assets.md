# Biểu tượng và màn chờ PWA

Nguồn: `apps/web/public/icons/icon.svg`, `apps/web/public/icons/icon-maskable.svg`.
Mọi PNG được sinh từ hai tệp này, không sửa PNG bằng tay.

## Ý tưởng biểu tượng

Vòng điểm sức khoẻ của Kinetiq thu gọn thành biểu tượng: một vòng dày chia ba cung bo tròn đầu,
mỗi cung là một chỉ số chính trên màn Hôm nay, quanh chữ **K** nét tròn màu chữ chính.

| Phần | Màu | Token | Ý nghĩa |
|---|---|---|---|
| Nền | `#0a0c0f` | `--color-bg` | Nền đặc, trùng nền app nên màn chờ chuyển sang app không chớp |
| Đường nền vòng | `#262b33` | `--color-ring-track` | Giống vòng điểm thật trong app |
| Cung phải, dài nhất (130°) | `#3ee08f` | `--color-recovery-good` | Hồi phục |
| Cung dưới trái (80°) | `#4fa8ff` | `--color-strain` | Strain |
| Cung trên trái (60°) | `#a68cff` | `--color-sleep` | Giấc ngủ |
| Chữ K | `#f3f5f8` | `--color-text` | Kinetiq |

Ba cung dài khác nhau và có khe hở giữa chúng nên vòng trông như đang "chạy", gợi chữ *kinetic*.
Không gradient, không chữ nhỏ, không emoji. Nét vòng dày 96/1024 và nét K dày 80/1024, nên ở 60px
vòng vẫn dày khoảng 5–6px và chữ K khoảng 5px, đọc được trên màn hình chính iPhone. Ở favicon 16px
còn nhận ra vòng màu và nét K trắng.

**Maskable:** cùng hình, thu nhỏ 0,84 quanh tâm. Mép ngoài vòng cách tâm khoảng 318/1024, nằm
trong vùng an toàn 80% (hình tròn bán kính 409,6/1024), nên Android cắt tròn, vuông bo hay giọt
nước đều không mất nét nào.

## Bảng tệp

Mọi tệp nằm trong `apps/web/public/`, phục vụ ở gốc web (`/icons/…`, `/splash/…`).
Kích thước đo bằng `sips -g pixelWidth -g pixelHeight -g hasAlpha` sau khi chạy script.

| Tệp | Rộng × cao (px) | Alpha | Mục đích |
|---|---|---|---|
| `icons/icon.svg` | 1024 × 1024 (vector) | nền đặc | Nguồn; cũng dùng làm favicon SVG |
| `icons/icon-maskable.svg` | 1024 × 1024 (vector) | nền đặc | Nguồn bản maskable |
| `icons/apple-touch-icon-180.png` | 180 × 180 | không | iPhone @3x (mặc định cho `apple-touch-icon`) |
| `icons/apple-touch-icon-167.png` | 167 × 167 | không | iPad Pro |
| `icons/apple-touch-icon-152.png` | 152 × 152 | không | iPad, iPad mini |
| `icons/apple-touch-icon-120.png` | 120 × 120 | không | iPhone @2x đời cũ |
| `icons/icon-192.png` | 192 × 192 | không | Manifest, `purpose: any` |
| `icons/icon-512.png` | 512 × 512 | không | Manifest, `purpose: any` |
| `icons/icon-maskable-192.png` | 192 × 192 | không | Manifest, `purpose: maskable` |
| `icons/icon-maskable-512.png` | 512 × 512 | không | Manifest, `purpose: maskable` |
| `icons/favicon-32.png` | 32 × 32 | không | Favicon tab trình duyệt |
| `icons/favicon-16.png` | 16 × 16 | không | Favicon cỡ nhỏ |
| `icons/favicon.ico` | 16 + 32 | không | Favicon cho trình duyệt cũ (gói hai PNG trên) |
| `splash/splash-1206x2622.png` | 1206 × 2622 | không | Màn chờ iPhone 16 Pro (402×874 pt @3x), chiều dọc |
| `splash/splash-1290x2796.png` | 1290 × 2796 | không | Màn chờ iPhone 15 Pro Max (430×932 pt @3x), chiều dọc |

Màn chờ: nền `#0a0c0f`, biểu tượng (không có ô nền riêng) rộng 32% chiều ngang màn, đặt chính
giữa: 386 px trên 1206, 413 px trên 1290 (khoảng 129 pt và 138 pt).

## Sinh lại

Chạy từ gốc repo trên macOS, không cần cài gói nào:

```sh
node docs/design/generate-pwa-assets.mjs
```

Script dùng `sips` có sẵn của macOS để vẽ SVG ra PNG đúng kích thước, rồi dùng Node (chỉ
`node:zlib`, `node:fs`, `node:child_process`) để:

- kiểm mọi điểm ảnh đục hoàn toàn và góc trên trái có màu `#0a0c0f`, sai thì dừng với lỗi;
- ghi lại PNG dạng RGB 8 bit không kênh alpha (iOS không hỗ trợ nền trong suốt cho
  `apple-touch-icon`, và PNG có kênh alpha dễ bị iOS phủ nền đen hoặc trắng);
- dựng SVG màn chờ từ nhóm `<g id="mark">` trong `icon.svg`, nên đổi biểu tượng thì màn chờ đổi
  theo;
- đóng gói `favicon.ico` từ `favicon-16.png` và `favicon-32.png`.

Cuối cùng script in bảng kích thước đo lại bằng `sips`. Kết quả lần chạy gần nhất:

| Tệp | Rộng | Cao | Alpha |
|---|---|---|---|
| `apps/web/public/icons/apple-touch-icon-180.png` | 180 | 180 | no |
| `apps/web/public/icons/apple-touch-icon-167.png` | 167 | 167 | no |
| `apps/web/public/icons/apple-touch-icon-152.png` | 152 | 152 | no |
| `apps/web/public/icons/apple-touch-icon-120.png` | 120 | 120 | no |
| `apps/web/public/icons/icon-192.png` | 192 | 192 | no |
| `apps/web/public/icons/icon-512.png` | 512 | 512 | no |
| `apps/web/public/icons/icon-maskable-192.png` | 192 | 192 | no |
| `apps/web/public/icons/icon-maskable-512.png` | 512 | 512 | no |
| `apps/web/public/icons/favicon-32.png` | 32 | 32 | no |
| `apps/web/public/icons/favicon-16.png` | 16 | 16 | no |
| `apps/web/public/splash/splash-1206x2622.png` | 1206 | 2622 | no |
| `apps/web/public/splash/splash-1290x2796.png` | 1290 | 2796 | no |
| `apps/web/public/icons/favicon.ico` | 16 + 32 | 16 + 32 | không |

Sau khi sửa SVG, chạy lại script và commit cả SVG lẫn PNG.

## Màu

| Khoá | Giá trị | Ghi chú |
|---|---|---|
| `theme_color` | `#0a0c0f` | Trùng `--color-bg` và `<meta name="theme-color">` |
| `background_color` | `#0a0c0f` | Nền màn chờ Android tự dựng, trùng màn chờ iOS |

## Cho FE chép

### Mục `icons` của manifest

```json
{
  "name": "Kinetiq",
  "short_name": "Kinetiq",
  "display": "standalone",
  "theme_color": "#0a0c0f",
  "background_color": "#0a0c0f",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-maskable-192.png", "sizes": "192x192", "type": "image/png", "purpose": "maskable" },
    { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Không gộp `"purpose": "any maskable"`: bản `any` có vòng to hơn, bản maskable có lề an toàn; gộp
sẽ làm một trong hai sai.

### Thẻ `<link>` trong `<head>`

```html
<link rel="icon" href="/icons/favicon.ico" sizes="any">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-32.png" type="image/png" sizes="32x32">
<link rel="icon" href="/icons/favicon-16.png" type="image/png" sizes="16x16">

<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon-180.png">
<link rel="apple-touch-icon" sizes="167x167" href="/icons/apple-touch-icon-167.png">
<link rel="apple-touch-icon" sizes="152x152" href="/icons/apple-touch-icon-152.png">
<link rel="apple-touch-icon" sizes="120x120" href="/icons/apple-touch-icon-120.png">

<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Kinetiq">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#0a0c0f">

<!-- iPhone 16 Pro (và 17 Pro), 402×874 pt @3x, chiều dọc -->
<link rel="apple-touch-startup-image"
      href="/splash/splash-1206x2622.png"
      media="screen and (device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)">
<!-- iPhone 15 Pro Max (và 16 Plus, 15 Plus), 430×932 pt @3x, chiều dọc -->
<link rel="apple-touch-startup-image"
      href="/splash/splash-1290x2796.png"
      media="screen and (device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)">
```

Ghi chú cho FE:

- Với Next.js App Router, biểu tượng có thể khai trong `metadata.icons` và `metadata.appleWebApp`;
  riêng `apple-touch-startup-image` cần `media` nên dùng `appleWebApp.startupImage` dạng
  `{ url, media }` với đúng chuỗi `media` ở trên.
- Safari chỉ dùng ảnh màn chờ khi `media` khớp chính xác và app đã thêm vào màn hình chính. Máy
  khác (ví dụ iPhone 16 Pro Max 440×956) sẽ hiện nền `background_color` trơn, chấp nhận được vì
  cùng màu nền.
- iOS tự bo góc biểu tượng; không bo góc trong SVG.
