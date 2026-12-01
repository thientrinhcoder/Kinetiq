# Chuyển động

Nguồn token: `apps/web/src/styles/motion.css`. Import sau `tokens.css` trong `globals.css`.

Nguyên tắc:

- Chuyển động chỉ để phản hồi thao tác hoặc chỉ hướng di chuyển; không trang trí lặp vô hạn ngoài
  trạng thái đang tải.
- Nội dung luôn hiện đủ ở trạng thái cuối khi chuyển động tắt hoặc JavaScript lỗi: keyframe chỉ
  khai báo điểm đầu (`from`), trạng thái cuối nằm trong style thường của thành phần.
- Không ghi số cứng; dùng `--duration-*`, `--ease-*`, `animate-*`.
- Khi `prefers-reduced-motion: reduce`, không dịch chuyển, phóng to, xoay hay nhấp nháy; chỉ còn
  mờ dần ngắn 160ms.

## Thời lượng và đường cong

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--duration-instant` | 100ms | Nhấn nút, công tắc |
| `--duration-fast` | 160ms | Mờ dần, hiện nhãn, đổi tab |
| `--duration-base` | 240ms | Chuyển trang, mở thẻ |
| `--duration-slow` | 360ms | Tấm trượt đáy |
| `--duration-ring` | 1100ms | Vòng điểm chạy tới giá trị |
| `--duration-skeleton` | 1400ms | Một nhịp khung xương |
| `--duration-spin` | 900ms | Một vòng biểu tượng đồng bộ |
| `--stagger-ring` | 120ms | Trễ giữa ba vòng điểm |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | Đổi trạng thái tại chỗ |
| `--ease-enter` | `cubic-bezier(0.05, 0.7, 0.1, 1)` | Phần tử đi vào |
| `--ease-exit` | `cubic-bezier(0.3, 0, 0.8, 0.15)` | Phần tử rời đi (ngắn hơn lúc vào) |
| `--ease-ring` | `cubic-bezier(0.22, 1, 0.36, 1)` | Vòng điểm: nhanh đầu, chậm dần về giá trị |

`--ease-*` nằm trong `@theme` nên có lớp `ease-standard`, `ease-enter`…

## Bảng chuyển động và bản giảm chuyển động

| Chuyển động | Lớp / keyframe | Bình thường | Bản `prefers-reduced-motion: reduce` |
|---|---|---|---|
| Vòng điểm chạy | `animate-ring-fill` / `ring-fill` | Cung chạy từ 0 tới điểm trong 1100ms, ba vòng lệch nhau 120ms | Tắt (`none`), vòng hiện ngay giá trị cuối |
| Số giữa vòng | (JS, luồng FE) | Đếm từ 0 lên cùng nhịp vòng | Hiện ngay số cuối |
| Khung xương đang tải | `animate-skeleton` / `skeleton-pulse` | Độ đục 1 → 0,55 → 1, lặp 1400ms | Tắt, khối tĩnh màu `surface-raised` |
| Chuyển trang | `animate-page-enter` / `page-enter` | Mờ dần và trượt lên 8px, 240ms | Chỉ mờ dần 160ms |
| Tấm trượt đáy | `animate-sheet-up` / `sheet-up` | Trượt từ đáy lên, 360ms | Chỉ mờ dần 160ms |
| Hiện phần tử | `animate-fade-in` / `fade-in` | Mờ dần 160ms | Giữ nguyên (mờ dần không gây chóng mặt) |
| Đồng bộ | `animate-sync-spin` / `sync-spin` | Biểu tượng xoay 900ms mỗi vòng | Đứng yên; chữ "Đang đồng bộ…" mang trạng thái |
| Nhấn nút, mục điều hướng | `scale-(--press-scale)` khi `:active` | Thu 0,97 trong 100ms | `--press-scale` = 1, chỉ đổi nền sang `surface-pressed` |
| Cuộn tới mục | `scroll-behavior: smooth` | Cuộn mượt | `auto`, nhảy thẳng |

## Cách dùng cho luồng FE

- Vòng điểm SVG: đặt `stroke-dasharray` và `--ring-circumference` bằng chu vi, đặt
  `stroke-dashoffset: var(--ring-offset)` là giá trị cuối, rồi thêm `animate-ring-fill`. Vòng thứ
  hai, thứ ba thêm `animation-delay: calc(var(--stagger-ring) * n)`.
- Bản giảm chuyển động hoạt động bằng cách ghi đè biến `--animate-*` trong khối media, nên lớp
  `animate-*` tự đổi theo mà không cần biến thể `motion-safe:`. Chuyển động viết riêng ngoài các
  lớp này phải bọc `motion-safe:` hoặc tự thêm bản thay thế.
- Không tự động phát lại vòng điểm khi quay lại tab trong cùng phiên; chỉ chạy lần đầu mở màn
  hình hoặc khi giá trị đổi sau đồng bộ.
