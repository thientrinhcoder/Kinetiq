# Điều tra ACWR đã lưu lệch ACWR tính lại từ cả lịch sử

Ngày 13/12/2026. Database `kinetiq_e3_real`, chỉ đọc. Không đổi code sản phẩm vì việc này.

## Bản sao lưu trước migration (ghi ngay khi tạo)

- Đường dẫn: `/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/db-backups/kinetiq_e3_real-261213-before-0018.dump`
- Kích thước: 1.029.241 byte (định dạng custom của `pg_dump`, `pg_restore -l` đọc được 345 mục).

## Hiện tượng

Backtest ở `evidence/training-backtest.py` tính lại ACWR từ TRIMP cả ngày đã lưu (EWMA 7/28, sàn 10, chuỗi từ ngày
đầu 19/09). Kết quả khớp `scores.components.load.acwr` trong 0,01 tới 20/10/2026, sau đó lệch tới 0,144 ở 43 trong
83 ngày.

## Nguyên nhân

Không phải lỗi dữ liệu và không phải lỗi làm tròn. `scoreDay` (`packages/scoring/src/score-day.ts`) chỉ đọc cửa sổ
`[D − 31, D + 1]` (`SCORE_DAY_LOOKBACK_DAYS = 31`) và dựng chuỗi TRIMP của ACWR **chỉ từ cửa sổ đó**, nên:

1. EWMA 28 ngày được khởi tạo lại ở đầu cửa sổ mỗi ngày D. Với cửa sổ 32 ngày, 28 ngày đầu là "trung bình cộng dồn"
   và chỉ có 4 bước truy hồi; không phải EWMA 28 ngày trên cả lịch sử như mục 2.3 của đặc tả mô tả ("chuỗi bắt đầu
   từ ngày có dữ liệu đầu tiên của người dùng").
2. TRIMP của từng ngày trong cửa sổ được tính lại với nền nhịp nghỉ chỉ thấy dữ liệu từ `D − 31`, nên các ngày đầu
   cửa sổ dùng nền ngắn hơn nền thật mà chính ngày đó đã dùng khi được tính ở ngày của nó.

Chuỗi bắt đầu ở 19/09 nên cho tới D = 19/09 + 31 = 20/10/2026 cửa sổ chạm đầu dữ liệu và trùng với "cả lịch sử"; từ
21/10 cửa sổ bắt đầu trượt và hai cách tính tách ra. Đây chính là điểm gãy mà backtest thấy.

## Kiểm chứng (script tạm, đã xoá)

Dựng lại ACWR đúng như `scoreDay`: với mỗi D, cắt dữ liệu về `≥ D − 31`, tính TRIMP từng ngày bằng `scoreDay`, rồi
`computeLoad` trên chuỗi đó.

| Cách dựng | Lệch lớn nhất so với số đã lưu (84 ngày) |
|---|---|
| Cả lịch sử, TRIMP đã lưu từng ngày (cách của backtest) | 0,1438 |
| Cửa sổ 32 ngày, TRIMP đã lưu từng ngày | 0,1538 |
| Cửa sổ 32 ngày, TRIMP tính lại trong cửa sổ (đúng như code) | **0** (0/84 ngày lệch quá 0,005) |

Ví dụ: 21/10 đã lưu 1,079; cả lịch sử 1,003. 22/10 đã lưu 1,005; cả lịch sử 0,946.

## Kết luận

- Có một chỗ lệch giữa code và đặc tả mục 2.3 (chuỗi tải phải liền từ ngày dữ liệu đầu tiên), không phải lỗi tính
  sai trong phạm vi cửa sổ. Hệ quả: ACWR trong Strain (`components.load`, khoảng lệch ±0,15 sau 31 ngày) và `Strain mục
  tiêu` (ngưỡng ACWR > 1,3 và > 1,5) phụ thuộc vào độ dài cửa sổ đọc.
- **Không sửa ở đây.** Sửa đúng cần kéo dài cửa sổ đọc (hoặc lưu EWMA đang chạy), làm đổi `strain.components.load`
  và khoảng Strain mục tiêu của mọi ngày sau 20/10. Đó là đổi đầu ra của công thức Strain, nên dừng và chờ chủ dự án
  duyệt, theo yêu cầu của nhiệm vụ.
- **Trạng thái tập luyện không bị ảnh hưởng.** Nó dựng chuỗi tải riêng (tải buổi), đọc đủ để chuỗi bắt đầu từ ngày dữ
  liệu đầu tiên hoặc tối đa 112 ngày trước D (dư xa quá 4 chu kỳ của EWMA 28: phần dư khởi tạo còn dưới 0,3%), và
  kết quả không đổi khi tính lại một ngày hay cả lịch sử. Với 84 ngày thật hiện có, 112 ngày phủ trọn lịch sử nên số
  trùng backtest.
- Việc cần chủ dự án quyết (không chặn phase này): có nâng cửa sổ của Strain/ACWR lên cùng 112 ngày không, và nếu có thì
  đó là MINOR (đổi đầu ra Strain mục tiêu) kèm tính lại lịch sử.
