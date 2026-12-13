# Sửa ACWR của Strain theo chuỗi liền (algo_version 1.6.0)

Ngày 13/12/2026. Database `kinetiq_e3_real`, người dùng `spike-owner`, 86 ngày 19/09–13/12/2026.

## Bản sao lưu trước khi tính lại (ghi ngay khi tạo)

- Đường dẫn: `/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/db-backups/kinetiq_e3_real-261213-before-acwr-fix.dump`
- Kích thước: 1.302.213 byte (định dạng custom của `pg_dump` bằng tài khoản admin, `pg_restore -l` đọc được 345 mục).

## Cách cài đặt

- `packages/scoring/src/strain-load-series.ts` dựng chuỗi TRIMP cho ACWR: từ ngày có dữ liệu đầu tiên (mẫu nhịp tim hoặc buổi
  chính, cùng điều kiện ghi điểm Strain) nhưng không quá `TRAINING_STATUS.lookbackDays` = 112 ngày trước D; ngày không có dữ
  liệu là 0. `scoreDay` đưa chuỗi này vào `computeLoad`, thay cho chuỗi dựng từ cửa sổ 32 ngày.
- `packages/scoring/src/full-baseline.ts` (tách từ `training-status-day.ts`, dùng chung cho cả hai) dựng nền nhịp nghỉ và nhịp
  cao nhất 28 ngày đầy đủ cho từng ngày của chuỗi từ dữ liệu đọc trong `[D − 140, D]`.
- Lựa chọn: tính lại TRIMP từng ngày từ dữ liệu thô với nền đầy đủ của chính ngày đó, không đọc `scores.components.trimp` đã
  lưu. Lý do: lớp đọc của worker đã đọc tới `D − 140` cho Trạng thái tập luyện nên không cần đổi truy vấn hay lớp lưu; kết quả
  tất định theo dữ liệu, không phụ thuộc thứ tự tính hay việc ngày trước đã có điểm chưa. Tính lại một ngày lẻ khi ngày trước
  chưa có điểm vì vậy không có trường hợp riêng: TRIMP ngày trước vẫn được dựng từ dữ liệu. Giá trị này trùng TRIMP đã lưu của
  ngày đó (đã kiểm ở dưới). Chi phí: 112 lần `computeDayStrain` mỗi ngày, tính lại 86 ngày mất khoảng 4,5 giây.
- Điểm Strain, Hồi phục, Giấc ngủ vẫn dùng cửa sổ 32 ngày như trước (nhu cầu ngủ, nền HRV); chỉ ACWR §7 và những gì dùng nó
  (Strain mục tiêu, luật khuyến nghị đọc `components.load`) đổi.
- `ALGO_VERSION` 1.5.0 lên 1.6.0 (MINOR theo §12.1), ghi §14, cập nhật §7, §19.1, §20.8; bỏ câu nói ACWR §7 lệch.

## Bảng trước/sau (dòng `scores` 1.5.0 so với 1.6.0, cùng dữ liệu)

| Điểm | Số ngày | Ngày đổi `value` | Lệch lớn nhất |
|---|---|---|---|
| Strain | 86 | 0 | 0 |
| Hồi phục | 79 | 0 | 0 |
| Giấc ngủ | 78 | 0 | 0 |
| Căng thẳng | 86 | 0 | 0 |
| Trạng thái tập luyện | 86 | 0 | 0 |
| Sẵn sàng tập | 71 | 0 | 0 |

`strain.components` khác nhau ngoài `load` và `target`: 0 ngày.

| ACWR của Strain | Kết quả |
|---|---|
| ACWR mới so với chuỗi liền tính độc lập (TRIMP đã lưu của từng ngày 1.6.0, EWMA 7/28, sàn 10, từ 19/09) | lệch lớn nhất 0 (0 ngày vượt 0,005) |
| ACWR cũ (1.5.0) so với cùng chuỗi độc lập | lệch lớn nhất 0,1438 |
| ACWR cũ so với mới | 50 ngày lệch hơn 0,005, lớn nhất 0,1438 |
| Strain mục tiêu đổi (min/max) | 3 ngày: 04/11, 12/11, 13/12 |
| Nhãn tải (`load.band`) đổi | 5 ngày: 04/11, 12/11, 03/12, 05/12, 13/12 |
| Ngày vượt hoặc hết vượt ngưỡng 1,3 (luật "xanh, ACWR > 1,3") | 1 ngày (12/11, Hồi phục 22, dải đỏ nên chủ đề khuyến nghị không đổi) |

Chủ đề khuyến nghị tập luyện chỉ đổi khi Hồi phục xanh và ACWR vượt 1,3; không ngày nào thuộc trường hợp đó, nên 0 ngày đổi
chủ đề. Khuyến nghị đổi ở khoảng Strain mục tiêu (3 ngày) và nhãn tải hiển thị (5 ngày).

Ví dụ ba ngày:

| Ngày | ACWR cũ | ACWR mới | Nhãn tải | Strain mục tiêu |
|---|---|---|---|---|
| 12/11 | 1,329 | 1,247 | Cao thành Tối ưu | 3,1 đến 6,1 thành 5,1 đến 8,1 (trần 10 giữ nguyên) |
| 08/12 | 0,942 | 1,017 | Tối ưu giữ nguyên | không đổi |
| 13/12 | 0,810 | 0,741 | Tối ưu thành Đang giảm | 10,6 đến 13,6 thành 11,6 đến 14,6 |

Mốc 21/10 (ngày chuỗi cũ bắt đầu tách): cũ 1,079, mới 1,003.

## Kiểm thử

- `score-day.test.ts`: ACWR của 60 ngày cuối bằng chuỗi liền tính độc lập từ TRIMP từng ngày (chuỗi 113 ngày, độ chính xác
  1e-9); cùng ACWR khi dữ liệu đọc vừa đủ `[D − 140, D + 1]` và khi dài hơn; điểm Hồi phục, Giấc ngủ, Strain và `components`
  không đổi so với bộ dữ liệu 35 ngày.
- Căng thẳng (Việc 2): test mới cho nền nhịp nghỉ 1, 3, 6 ngày đo (vẫn tính, trung vị các ngày đã đo, `provisional`); đã có
  test chưa có ngày nào (không tính, `stress_not_computable`). Code đã đúng quyết định nên không đổi.
- Thẻ Sẵn sàng tập: "ACWR 1,59 lúc thức dậy" và "nợ 21p", "nợ 2g03p" (dưới 30 giây thì "không nợ").
- Gốc theo thứ tự CI `pnpm build && pnpm lint && pnpm typecheck && pnpm test`: xanh, chỉ còn cảnh báo có sẵn
  `garmin-key-form.tsx:114`.

## Ghi chú về Căng thẳng

Spec và code đặt `provisional` khi nền nhịp nghỉ dưới 14 ngày (giai đoạn hiệu chỉnh §2.2), không phải dưới 28 ngày; μ là trung
vị các ngày đã đo (không phải trung bình cộng). Giữ nguyên vì khớp quyết định "dùng các ngày đã đo, ≥ 1 ngày, gắn
`provisional`, không dùng nhịp nghỉ hồ sơ"; §16.2 và §14 đã ghi "đã duyệt 13/12/2026".

## An toàn database

Mọi lệnh ghi DB chạy qua trình bao kiểm pathname của `KINETIQ_DATABASE_OWNER_URL` và `KINETIQ_DATABASE_URL` đều là
`/kinetiq_e3_real` trước khi chạy, dừng nếu sai; không ghi DB `kinetiq`; không sửa `.env`; không in URL hay mật khẩu; không
gọi Garmin thật. Dòng 1.5.0 và các phiên bản cũ giữ nguyên, 486 dòng 1.6.0 được ghi.
