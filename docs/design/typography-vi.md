# Kiểu chữ tiếng Việt

Nguồn token: `apps/web/src/styles/tokens.css` (`--font-*`, `--text-*`).

## Phông đã chọn

| Vai trò | Token | Lớp Tailwind | Ngăn xếp phông |
|---|---|---|---|
| Chữ giao diện | `--font-sans` | `font-sans` | `-apple-system`, `SF Pro Text`, `system-ui`, `Segoe UI`, `Roboto`, `Noto Sans`… |
| Con số chỉ số | `--font-numeric` | `font-numeric` | `ui-rounded` (SF Pro Rounded), rồi quay về ngăn xếp hệ thống |

**Lựa chọn: phông hệ thống iOS, không nạp phông qua `next/font`.**

Lý do:

1. Người dùng chính mở PWA trên iPhone. SF Pro có đủ dấu tiếng Việt, kể cả dấu chồng `ễ`, `ặ`,
   `Ỗ`, `ẫ`, `ỹ`, và được Apple tinh chỉnh vị trí dấu cho mọi độ đậm.
2. Không tải phông: không có chớp chữ khi mở app, không tốn dung lượng trong bộ đệm PWA.
3. SF Pro và SF Pro Rounded có sẵn tính năng `tnum` (số cùng chiều rộng), cần cho điểm số và chỉ số
   cập nhật liên tục.
4. `ui-rounded` cho con số dáng tròn mềm, tạo cá tính riêng cho vòng điểm mà không cần phông thứ
   hai. Trình duyệt không hỗ trợ `ui-rounded` sẽ rơi về phông hệ thống thường, vẫn đủ dấu.
5. Phông quay về trên Android và Windows (`Roboto`, `Segoe UI`, `Noto Sans`) đều có đủ dấu tiếng
   Việt.

Đã cân nhắc **Be Vietnam Pro** qua `next/font/google` (subset `vietnamese`): đẹp và thiết kế riêng
cho tiếng Việt, nhưng tốn thêm khoảng 4 tệp phông cho 4 độ đậm và không cần thiết khi người dùng
đều dùng iPhone. Có thể đổi sau chỉ bằng cách sửa `--font-sans`.

## Thang cỡ chữ

Mỗi bậc mang sẵn chiều cao dòng (và độ đậm nếu có) nên chỉ cần một lớp, ví dụ `text-title-2`.

| Token | Lớp | Cỡ | Dòng | Tỉ lệ | Độ đậm | Dùng cho |
|---|---|---|---|---|---|---|
| `--text-caption` | `text-caption` | 12px | 16px | 1,33 | 400 | Mốc thời gian "Cập nhật lúc 14:02", chú thích trục |
| `--text-footnote` | `text-footnote` | 13px | 18px | 1,38 | 400 | Nhãn mục điều hướng, chú thích thẻ |
| `--text-body` | `text-body` | 16px | 24px | 1,50 | 400 | Chữ thường, ô nhập liệu |
| `--text-headline` | `text-headline` | 17px | 24px | 1,41 | 600 | Tiêu đề thẻ "Chỉ số chính" |
| `--text-title-3` | `text-title-3` | 20px | 28px | 1,40 | 600 | Tiêu đề nhóm |
| `--text-title-2` | `text-title-2` | 24px | 32px | 1,33 | 700 | Tiêu đề màn hình |
| `--text-title-1` | `text-title-1` | 28px | 36px | 1,29 | 700 | Tiêu đề lớn khi cuộn lên đầu |
| `--text-metric` | `text-metric` | 36px | 40px | 1,11 | 700 | Số chỉ số, ví dụ `58 ms` |
| `--text-metric-xl` | `text-metric-xl` | 48px | 48px | 1,00 | 700 | Điểm giữa vòng, ví dụ `72` |

Bảng màu và cỡ chữ mặc định của Tailwind đã bị xoá (`--text-*: initial`), nên `text-sm`,
`text-lg`… không còn; dùng các tên trên.

## Chiều cao dòng cho dấu chồng

- Chữ có dấu dùng tỉ lệ dòng **tối thiểu 1,25**. Dấu chồng như `Ỗ`, `Ễ`, `Ặ` vượt lên trên chữ hoa
  khoảng 0,25 em; dòng thấp hơn sẽ làm dấu chạm hoặc bị cắt bởi `overflow: hidden` của dòng trên.
- `text-metric` và `text-metric-xl` có dòng sát (1,0–1,11) và **chỉ dùng cho chữ số**. Đơn vị đi
  kèm (`ms`, `nhịp/phút`, `%`) đặt ở phần tử riêng cỡ `text-footnote`.
- Không đặt `overflow: hidden` lên một dòng chữ có dấu nếu chưa có `padding-block` tối thiểu
  `0.125em`; khi cần cắt chữ dài, dùng `line-clamp-*` trên khối nhiều dòng.
- Chuỗi kiểm tra mắt thường cho mọi bậc: `CHỖ NGỒI · MẶT TRỜI · NGHỄNH NGÃNG · Giấc ngủ sâu, dễ ngủ, nghỉ ngơi`, đặt hai dòng sát nhau
  để xem dấu dòng dưới có chạm chân chữ dòng trên không.

## Số dạng bảng

- Mọi con số chỉ số, điểm, thời lượng và giờ dùng `font-numeric` kèm lớp `tabular-nums`
  (`font-variant-numeric: tabular-nums`) để chữ số không nhảy khi giá trị đổi.
- Định dạng Việt Nam: `7g12p`, `58 ms`, `14/11/2026`, `72%`, dấu thập phân là dấu phẩy (`4,5`).

## iOS Safari

- Ô nhập liệu dùng `text-body` (16px) trở lên; nhỏ hơn thì Safari tự phóng to khi chạm.
- Đặt `-webkit-text-size-adjust: 100%` trên `html` để chữ không tự giãn khi xoay ngang.
- Không khoá phóng to bằng `user-scalable=no`.
