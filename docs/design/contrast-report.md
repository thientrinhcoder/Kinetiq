# Báo cáo tương phản màu

Tệp này do `node docs/design/contrast-check.mjs --write` sinh ra; không sửa tay.
Màu đọc từ `apps/web/src/styles/tokens.css`, tỉ lệ tính theo công thức độ chói tương đối
của WCAG 2.x, làm tròn xuống hai chữ số.

Ngưỡng:

- Chữ thường: tối thiểu 4,50:1
- Chữ lớn (≥ 24px, hoặc ≥ 18,66px đậm): tối thiểu 3,00:1
- Nét biểu đồ, vòng điểm, viền, vòng tiêu điểm: tối thiểu 3,00:1

Chỉ những cặp dưới đây được phép dùng. Cặp mới phải thêm vào `allowedPairs()` trong script và
chạy lại trước khi đưa vào giao diện. `--color-border` và `--color-ring-track` chỉ trang trí,
không mang thông tin, nên không nằm trong bảng với vai trò nét chính.

## Trạng thái hồi phục không chỉ dựa vào màu

| Điểm | Token | Chữ đi kèm | Biểu tượng |
|---|---|---|---|
| 67–100 | `--color-recovery-good` | Hồi phục tốt | dấu tích trong vòng tròn |
| 34–66 | `--color-recovery-fair` | Hồi phục vừa | gạch ngang trong vòng tròn |
| 0–33 | `--color-recovery-low` | Cần nghỉ ngơi | chấm than trong tam giác |

## Dải Giấc ngủ và mức Strain không chỉ dựa vào màu

Giấc ngủ giữ màu `--color-sleep`, Strain giữ màu `--color-strain` ở mọi dải; dải phân biệt bằng
chữ và biểu tượng. Quy tắc đầy đủ: [`score-bands.md`](score-bands.md).

| Điểm | Token | Chữ đi kèm | Biểu tượng |
|---|---|---|---|
| Giấc ngủ 85–100 | `--color-sleep` | Tối ưu | dấu tích trong vòng tròn |
| Giấc ngủ 70–84 | `--color-sleep` | Đủ | gạch ngang trong vòng tròn |
| Giấc ngủ 0–69 | `--color-sleep` | Thiếu | chấm than trong tam giác |
| Strain 18,0–21,0 | `--color-strain` | Rất cao | bốn vạch sóng |
| Strain 14,0–17,9 | `--color-strain` | Cao | ba vạch sóng |
| Strain 10,0–13,9 | `--color-strain` | Vừa | hai vạch sóng |
| Strain 6,0–9,9 | `--color-strain` | Nhẹ | một vạch sóng |
| Strain 0,0–5,9 | `--color-strain` | Ít vận động | vòng tròn nét đứt |

## Dải Năng lượng không chỉ dựa vào màu

Mỗi dải có token riêng (`--color-energy-*`), nhãn chữ và biểu tượng pin. Quy tắc đầy đủ:
[`energy-ring.md`](energy-ring.md).

| Số hiển thị | Token | Chữ đi kèm | Biểu tượng |
|---|---|---|---|
| 76–100 | `--color-energy-full` | Dồi dào | pin đầy |
| 51–75 | `--color-energy-ok` | Ổn | pin nửa |
| 26–50 | `--color-energy-low` | Đang cạn | pin yếu |
| 0–25 | `--color-energy-drained` | Cần nghỉ | pin kèm dấu cảnh báo |

## Dải Căng thẳng không chỉ dựa vào màu

Mỗi dải có token riêng (`--color-stress-*`) và luôn kèm nhãn chữ. Quy tắc đầy đủ:
[`stress-screen.md`](stress-screen.md).

| Điểm hiển thị | Token | Chữ đi kèm |
|---|---|---|
| 0–25 | `--color-stress-rest` | Nghỉ |
| 26–50 | `--color-stress-low` | Thấp |
| 51–75 | `--color-stress-medium` | Vừa |
| 76–100 | `--color-stress-high` | Cao |

## Bảng cặp màu

| Chữ / nét | Nền | Loại | Tỉ lệ | Ngưỡng | Kết quả | Dùng cho |
|---|---|---|---|---|---|---|
| `text` #f3f5f8 | `bg` #0a0c0f | Chữ thường | 17,92:1 | 4,50:1 | Đạt | Chữ chính |
| `text` #f3f5f8 | `surface` #13161b | Chữ thường | 16,59:1 | 4,50:1 | Đạt | Chữ chính |
| `text` #f3f5f8 | `surface-raised` #1b1f26 | Chữ thường | 15,13:1 | 4,50:1 | Đạt | Chữ chính |
| `text` #f3f5f8 | `surface-pressed` #232831 | Chữ thường | 13,54:1 | 4,50:1 | Đạt | Chữ chính |
| `text-muted` #a7b0be | `bg` #0a0c0f | Chữ thường | 8,94:1 | 4,50:1 | Đạt | Chữ phụ, nhãn trục |
| `text-muted` #a7b0be | `surface` #13161b | Chữ thường | 8,28:1 | 4,50:1 | Đạt | Chữ phụ, nhãn trục |
| `text-muted` #a7b0be | `surface-raised` #1b1f26 | Chữ thường | 7,55:1 | 4,50:1 | Đạt | Chữ phụ, nhãn trục |
| `text-muted` #a7b0be | `surface-pressed` #232831 | Chữ thường | 6,76:1 | 4,50:1 | Đạt | Chữ phụ, nhãn trục |
| `text-subtle` #8f99a8 | `bg` #0a0c0f | Chữ thường | 6,79:1 | 4,50:1 | Đạt | Chú thích, mốc thời gian |
| `text-subtle` #8f99a8 | `surface` #13161b | Chữ thường | 6,29:1 | 4,50:1 | Đạt | Chú thích, mốc thời gian |
| `text-subtle` #8f99a8 | `surface-raised` #1b1f26 | Chữ thường | 5,73:1 | 4,50:1 | Đạt | Chú thích, mốc thời gian |
| `text-subtle` #8f99a8 | `surface-pressed` #232831 | Chữ thường | 5,13:1 | 4,50:1 | Đạt | Chú thích, mốc thời gian |
| `recovery-good` #3ee08f | `bg` #0a0c0f | Chữ thường | 11,43:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-good` #3ee08f | `surface` #13161b | Chữ thường | 10,58:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-good` #3ee08f | `surface-raised` #1b1f26 | Chữ thường | 9,65:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-good` #3ee08f | `surface-pressed` #232831 | Chữ thường | 8,64:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-fair` #f4c24d | `bg` #0a0c0f | Chữ thường | 11,81:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-fair` #f4c24d | `surface` #13161b | Chữ thường | 10,93:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-fair` #f4c24d | `surface-raised` #1b1f26 | Chữ thường | 9,97:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-fair` #f4c24d | `surface-pressed` #232831 | Chữ thường | 8,92:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-low` #ff6b66 | `bg` #0a0c0f | Chữ thường | 7,03:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-low` #ff6b66 | `surface` #13161b | Chữ thường | 6,51:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-low` #ff6b66 | `surface-raised` #1b1f26 | Chữ thường | 5,93:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-low` #ff6b66 | `surface-pressed` #232831 | Chữ thường | 5,31:1 | 4,50:1 | Đạt | Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng |
| `recovery-good` #3ee08f | `recovery-good-soft` #10281c | Chữ thường | 9,13:1 | 4,50:1 | Đạt | Chip trạng thái: chữ màu trên nền nhạt cùng tông |
| `text` #f3f5f8 | `recovery-good-soft` #10281c | Chữ thường | 14,32:1 | 4,50:1 | Đạt | Chữ chính trong thẻ cảnh báo cùng tông |
| `recovery-fair` #f4c24d | `recovery-fair-soft` #2b2413 | Chữ thường | 9,28:1 | 4,50:1 | Đạt | Chip trạng thái: chữ màu trên nền nhạt cùng tông |
| `text` #f3f5f8 | `recovery-fair-soft` #2b2413 | Chữ thường | 14,09:1 | 4,50:1 | Đạt | Chữ chính trong thẻ cảnh báo cùng tông |
| `recovery-low` #ff6b66 | `recovery-low-soft` #2f1716 | Chữ thường | 6,01:1 | 4,50:1 | Đạt | Chip trạng thái: chữ màu trên nền nhạt cùng tông |
| `text` #f3f5f8 | `recovery-low-soft` #2f1716 | Chữ thường | 15,32:1 | 4,50:1 | Đạt | Chữ chính trong thẻ cảnh báo cùng tông |
| `on-status` #0a0c0f | `recovery-good` #3ee08f | Chữ thường | 11,43:1 | 4,50:1 | Đạt | Chữ tối trên khối màu trạng thái đặc |
| `on-status` #0a0c0f | `recovery-fair` #f4c24d | Chữ thường | 11,81:1 | 4,50:1 | Đạt | Chữ tối trên khối màu trạng thái đặc |
| `on-status` #0a0c0f | `recovery-low` #ff6b66 | Chữ thường | 7,03:1 | 4,50:1 | Đạt | Chữ tối trên khối màu trạng thái đặc |
| `strain` #4fa8ff | `bg` #0a0c0f | Chữ thường | 7,81:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `strain` #4fa8ff | `surface` #13161b | Chữ thường | 7,23:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `strain` #4fa8ff | `surface-raised` #1b1f26 | Chữ thường | 6,59:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `strain` #4fa8ff | `surface-pressed` #232831 | Chữ thường | 5,90:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `sleep` #a68cff | `bg` #0a0c0f | Chữ thường | 7,28:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `sleep` #a68cff | `surface` #13161b | Chữ thường | 6,74:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `sleep` #a68cff | `surface-raised` #1b1f26 | Chữ thường | 6,15:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `sleep` #a68cff | `surface-pressed` #232831 | Chữ thường | 5,50:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `stress` #ff9f5a | `bg` #0a0c0f | Chữ thường | 9,65:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `stress` #ff9f5a | `surface` #13161b | Chữ thường | 8,94:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `stress` #ff9f5a | `surface-raised` #1b1f26 | Chữ thường | 8,15:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `stress` #ff9f5a | `surface-pressed` #232831 | Chữ thường | 7,29:1 | 4,50:1 | Đạt | Nhãn và số của chỉ số |
| `energy-full` #2fa84f | `bg` #0a0c0f | Chữ thường | 6,37:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-full` #2fa84f | `surface` #13161b | Chữ thường | 5,90:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-full` #2fa84f | `surface-raised` #1b1f26 | Chữ thường | 5,37:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-full` #2fa84f | `surface-pressed` #232831 | Chữ thường | 4,81:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-ok` #22c7bd | `bg` #0a0c0f | Chữ thường | 9,29:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-ok` #22c7bd | `surface` #13161b | Chữ thường | 8,60:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-ok` #22c7bd | `surface-raised` #1b1f26 | Chữ thường | 7,84:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-ok` #22c7bd | `surface-pressed` #232831 | Chữ thường | 7,02:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-low` #ff8a2b | `bg` #0a0c0f | Chữ thường | 8,31:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-low` #ff8a2b | `surface` #13161b | Chữ thường | 7,70:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-low` #ff8a2b | `surface-raised` #1b1f26 | Chữ thường | 7,02:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-low` #ff8a2b | `surface-pressed` #232831 | Chữ thường | 6,28:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-drained` #ff5a5a | `bg` #0a0c0f | Chữ thường | 6,39:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-drained` #ff5a5a | `surface` #13161b | Chữ thường | 5,92:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-drained` #ff5a5a | `surface-raised` #1b1f26 | Chữ thường | 5,40:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `energy-drained` #ff5a5a | `surface-pressed` #232831 | Chữ thường | 4,83:1 | 4,50:1 | Đạt | Nhãn dải Năng lượng, luôn kèm biểu tượng pin |
| `stress-rest` #5ab0ff | `bg` #0a0c0f | Chữ thường | 8,47:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-rest` #5ab0ff | `surface` #13161b | Chữ thường | 7,84:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-rest` #5ab0ff | `surface-raised` #1b1f26 | Chữ thường | 7,15:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-rest` #5ab0ff | `surface-pressed` #232831 | Chữ thường | 6,40:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-low` #f1d96b | `bg` #0a0c0f | Chữ thường | 13,87:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-low` #f1d96b | `surface` #13161b | Chữ thường | 12,84:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-low` #f1d96b | `surface-raised` #1b1f26 | Chữ thường | 11,70:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-low` #f1d96b | `surface-pressed` #232831 | Chữ thường | 10,48:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-medium` #ff9f5a | `bg` #0a0c0f | Chữ thường | 9,65:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-medium` #ff9f5a | `surface` #13161b | Chữ thường | 8,94:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-medium` #ff9f5a | `surface-raised` #1b1f26 | Chữ thường | 8,15:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-medium` #ff9f5a | `surface-pressed` #232831 | Chữ thường | 7,29:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-high` #ff6a4d | `bg` #0a0c0f | Chữ thường | 6,91:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-high` #ff6a4d | `surface` #13161b | Chữ thường | 6,40:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-high` #ff6a4d | `surface-raised` #1b1f26 | Chữ thường | 5,84:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `stress-high` #ff6a4d | `surface-pressed` #232831 | Chữ thường | 5,22:1 | 4,50:1 | Đạt | Nhãn dải Căng thẳng, luôn kèm chữ dải |
| `danger` #ff6b66 | `bg` #0a0c0f | Chữ thường | 7,03:1 | 4,50:1 | Đạt | Thông báo lỗi biểu mẫu |
| `danger` #ff6b66 | `surface` #13161b | Chữ thường | 6,51:1 | 4,50:1 | Đạt | Thông báo lỗi biểu mẫu |
| `danger` #ff6b66 | `surface-raised` #1b1f26 | Chữ thường | 5,93:1 | 4,50:1 | Đạt | Thông báo lỗi biểu mẫu |
| `danger` #ff6b66 | `surface-pressed` #232831 | Chữ thường | 5,31:1 | 4,50:1 | Đạt | Thông báo lỗi biểu mẫu |
| `success` #3ee08f | `bg` #0a0c0f | Chữ thường | 11,43:1 | 4,50:1 | Đạt | Thông báo thành công |
| `success` #3ee08f | `surface` #13161b | Chữ thường | 10,58:1 | 4,50:1 | Đạt | Thông báo thành công |
| `success` #3ee08f | `surface-raised` #1b1f26 | Chữ thường | 9,65:1 | 4,50:1 | Đạt | Thông báo thành công |
| `success` #3ee08f | `surface-pressed` #232831 | Chữ thường | 8,64:1 | 4,50:1 | Đạt | Thông báo thành công |
| `on-action` #0a0c0f | `action` #f3f5f8 | Chữ thường | 17,92:1 | 4,50:1 | Đạt | Nút hành động chính |
| `recovery-good` #3ee08f | `ring-track` #262b33 | Phi văn bản | 8,31:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `recovery-fair` #f4c24d | `ring-track` #262b33 | Phi văn bản | 8,58:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `recovery-low` #ff6b66 | `ring-track` #262b33 | Phi văn bản | 5,11:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `strain` #4fa8ff | `ring-track` #262b33 | Phi văn bản | 5,67:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `sleep` #a68cff | `ring-track` #262b33 | Phi văn bản | 5,29:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `stress` #ff9f5a | `ring-track` #262b33 | Phi văn bản | 7,01:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `energy-full` #2fa84f | `ring-track` #262b33 | Phi văn bản | 4,63:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `energy-ok` #22c7bd | `ring-track` #262b33 | Phi văn bản | 6,75:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `energy-low` #ff8a2b | `ring-track` #262b33 | Phi văn bản | 6,04:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `energy-drained` #ff5a5a | `ring-track` #262b33 | Phi văn bản | 4,64:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `stress-rest` #5ab0ff | `ring-track` #262b33 | Phi văn bản | 6,15:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `stress-low` #f1d96b | `ring-track` #262b33 | Phi văn bản | 10,08:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `stress-medium` #ff9f5a | `ring-track` #262b33 | Phi văn bản | 7,01:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `stress-high` #ff6a4d | `ring-track` #262b33 | Phi văn bản | 5,02:1 | 3,00:1 | Đạt | Cung vòng điểm trên đường nền |
| `text-subtle` #8f99a8 | `ring-track` #262b33 | Phi văn bản | 4,93:1 | 3,00:1 | Đạt | Cung và thanh tiến độ khi đang học nền (chưa có điểm) |
| `border-strong` #6b7584 | `bg` #0a0c0f | Phi văn bản | 4,19:1 | 3,00:1 | Đạt | Viền ô nhập, công tắc, ô chọn |
| `border-strong` #6b7584 | `surface` #13161b | Phi văn bản | 3,88:1 | 3,00:1 | Đạt | Viền ô nhập, công tắc, ô chọn |
| `border-strong` #6b7584 | `surface-raised` #1b1f26 | Phi văn bản | 3,54:1 | 3,00:1 | Đạt | Viền ô nhập, công tắc, ô chọn |
| `border-strong` #6b7584 | `surface-pressed` #232831 | Phi văn bản | 3,17:1 | 3,00:1 | Đạt | Viền ô nhập, công tắc, ô chọn |
| `focus` #8ec5ff | `bg` #0a0c0f | Phi văn bản | 10,79:1 | 3,00:1 | Đạt | Vòng tiêu điểm bàn phím, outline-offset 2px |
| `focus` #8ec5ff | `surface` #13161b | Phi văn bản | 9,99:1 | 3,00:1 | Đạt | Vòng tiêu điểm bàn phím, outline-offset 2px |
| `focus` #8ec5ff | `surface-raised` #1b1f26 | Phi văn bản | 9,11:1 | 3,00:1 | Đạt | Vòng tiêu điểm bàn phím, outline-offset 2px |
| `focus` #8ec5ff | `surface-pressed` #232831 | Phi văn bản | 8,15:1 | 3,00:1 | Đạt | Vòng tiêu điểm bàn phím, outline-offset 2px |

Tổng: 109 cặp, 109 đạt, 0 không đạt. Tỉ lệ thấp nhất 3,17:1.
