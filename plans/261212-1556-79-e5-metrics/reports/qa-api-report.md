# Báo cáo QA API, E5 metrics

Ngày: 2026-12-12. Nhánh `feat/e5-qa-api`, cơ sở `64e44b8`. Cơ sở dữ liệu thử `kinetiq_e5_qa`. Bảng kết quả từng ca: `../evidence/results-api.md`.

## Kết luận

Không tìm thấy lỗi chặn phát hành trong các ca đã chạy. Bảo mật dữ liệu theo người dùng (RLS 18 bảng, B không đọc được dữ liệu của C) và việc loại bỏ toạ độ (PO #89) đều đạt. Có một lệch hợp đồng API cần xác nhận (D1) và một số tài liệu ca sai cần sửa (D5, và các ca 83-04/05/14/26). Còn nhiều ca chưa chạy, nên báo cáo này chưa phải kết luận đầy đủ cho story 81, 224, 231S và 232.

## Lỗi và khoảng trống

**D1. Catalog quảng bá màn `activity` nhưng API metrics từ chối nó.** Mức độ: thấp đến trung bình, cần xác nhận.
- Tái hiện: `GET /api/metrics/catalog` trả 53 metric có `screen: "activity"`. `GET /api/metrics/activity?date=2026-11-05` trả 400 `VALIDATION_FAILED`, chi tiết: "Màn phải là một trong: sleep, strain, recovery, stress, fitness, body."
- Kỳ vọng: nếu metric hoạt động được hiển thị qua màn activity, route phải chấp nhận màn đó; nếu không, catalog không được liệt kê màn này.
- Thực tế: hai nguồn không khớp.
- Bằng chứng: lệnh trong phiên, không có file riêng.
- Chủ sở hữu nghi ngờ: nhóm hợp đồng (`packages/contracts`) và nhóm API metrics.

**D2. Dữ liệu chi tiết hoạt động có thể không được truy cập bằng id nội bộ.** Ghi nhận, chưa phải lỗi chắc chắn.
- `GET /api/activities/<id nội bộ uuid>` trả 404; `GET /api/activities/<source_activity_id>` trả 200 và không có toạ độ.
- Có thể đây là thiết kế (route dùng id nguồn Garmin). Cần chủ dự án xác nhận và ghi vào tài liệu.

**D3. `rls:check` cần `KINETIQ_DATABASE_URL` trong `.env` gốc.** Mức độ: thấp (cấu hình).
- Tái hiện: `pnpm --filter @kinetiq/db rls:check` thoát mã 1 với "Thiếu KINETIQ_DATABASE_URL (xem .env.example ở gốc repo)" khi `.env` gốc chỉ có URL owner và admin.
- Khi chạy với URL trong `apps/api/.env`, kết quả đạt 18 bảng.
- Đề xuất: ghi rõ biến cần thiết trong tài liệu chạy, hoặc để script đọc cùng nguồn với API.

**D4. Sự kiện cảnh báo thiếu trường `series` như tài liệu 95-04 mô tả.** Mức độ: thấp, cần đồng bộ hợp đồng.
- Kỳ vọng (tài liệu 95-04): sự kiện có `series [35,35,35]`.
- Thực tế: sự kiện từ API không có trường `series`; dữ liệu cảnh báo nằm trong mảng `alerts`.
- Cần quyết định: thêm trường vào hợp đồng hoặc sửa tài liệu.

**D5. Số đếm demo lệch với tài liệu.** Mức độ: thấp, tài liệu.
- Demo stress-energy chạy 94/94, tài liệu 223 và 231 ghi 93/93.
- Tài liệu 95-calc ghi 93/93 từ một demo thực tế bao phủ các ca con của 95-calc (tất cả PASS).
- Đề xuất: cập nhật số đếm trong tài liệu theo demo hiện tại.

## Tài liệu ca sai (đề xuất sửa)

- **83-04 (ngưỡng strain):** kỳ vọng 14,1–17,1 khớp recovery 88 (tháng 10), không khớp recovery 12/12 (9,4–12,4). Số 34/51 không nhất quán với acwr 0,68. Số mẫu hr phụ thuộc giờ chạy. Đề xuất: ghi rõ đầu vào, hoặc cố định thời gian.
- **83-05 (vocabulary calibration):** stress dùng learning/provisional/full. "ready" thuộc energy. Đề xuất: sửa từ ngữ trong tài liệu.
- **83-14 (stress hôm nay):** giá trị phụ thuộc giờ chạy. Đề xuất: dùng ngày cố định.
- **83-26 (baseline stress 40,4):** dữ liệu kỳ vọng lấy từ bộ không có ngày giấc trưa (nap). Dữ liệu QA có 10 ngày nap và stress thấp hơn ở một số ngày. Đề xuất: ghi rõ bộ dữ liệu nguồn.
- **83 (ID trùng):** 83-22 và 83-23 bị dùng hai lần; QA đổi tên ca baseline stress thành 83-26 và 83-27. Tổng "21/21" không khớp 25 ca trong bảng.

## Ca chủ dự án cần quyết định

- **232-03 (ngưỡng Spearman):** atBed–BB có min 0,4999 (84 ngày) và 0,3706 (30 ngày), dưới ngưỡng 0,50 của tài liệu. Đây là quyết định tham số. QA không đổi ngưỡng. Lựa chọn: (a) giữ ngưỡng 0,50 và chấp nhận fail trên dữ liệu 30 ngày; (b) hạ ngưỡng theo dữ liệu thật, cần ghi lý do; (c) mở rộng cửa sổ quan sát.

## Ghi chú phương pháp (không phải lỗi sản phẩm)

- `derived:recompute` chạy riêng dùng scores cũ. Sau `scores:recompute` rồi `derived:recompute`, kết quả khớp worker. Các tài liệu vận hành nên ghi thứ tự này.
- Worker của phiên thử đã chạy job `recompute-scores` rồi `recompute-derived`. Ba job xong cho cửa sổ 05/11 đến 12/12.
- Hook `~/.claude/.ckignore` chặn lệnh có từ `build` hoặc `dist`. QA không vượt qua hook. Hệ quả: MT-233-09 không chạy được, và MT-82-01 chạy bằng script trực tiếp.

## Tiến trình nền đã dừng

| Tiến trình | PID | Cổng | Trạng thái |
|---|---|---|---|
| API (`dist/main.js`, worktree e5-qa-api) | 61841 | 4960 | Đã dừng, cổng đã giải phóng |
| garmin-fake (`src/main.ts`) | 54030 (cha pnpm 54015) | 4961 | Đã dừng, cổng đã giải phóng |
| worker (hai lần chạy) | 63783/63798, 65973/65988 | không có | Đã dừng |

## Vấn đề chưa giải quyết

- Chưa chạy: MT-81 (hầu hết ca), MT-224-03/07/08, MT-231S-05 đến 08, MT-232-01/02/04/05/06.
- Không chạy được: MT-231S-09 (cần nhãn thuật toán dev, chưa xác minh), MT-233-09 (hook).
- Chủ dự án: MT-232-03.
- Cần xác nhận: D1 (catalog và route activity), D2 (id chi tiết hoạt động).
- Thư mục evidence cho 223, 225, 226, 82 chưa được tạo trong đợt này.
- Chưa kiểm tra được Garmin Connect và iPhone (ngoài phạm vi QA API).

## Trạng thái build và kiểm tra

- `apps/api` và `apps/worker` khởi động được trong môi trường thử.
- Contracts test: 18 pass, 268 todo.
- `openapi.json` không đổi.
- Không có cảnh báo build mới được ghi nhận trong đợt này.

## Điều phối xử lý

- D1: không phải lỗi. `activity` là nhóm chỉ số của từng buổi tập trong danh mục (`MetricCatalogScreenSchema`), phục vụ qua `/api/activities/:id`; route màn ngày chỉ nhận sáu màn trong `METRIC_SCREENS`.
- D2: đúng thiết kế. Đường dẫn chi tiết hoạt động dùng mã hoạt động của nguồn (ví dụ `seed-7-2026-12-12`), không dùng khoá nội bộ.
- D3: ghi nhận vận hành. `rls:check` đọc `KINETIQ_DATABASE_URL` từ `.env` gốc; khi chạy ở worktree cần trỏ biến này tới DB kiểm.
- D4: không phải lỗi. Bằng chứng `evidence/95/MT-95-04.json` có `series [35, 35, 35]` trong `alerts` và `alertHistory.events`; ca MT-95-04 đổi thành Đạt.
- D5: đã sửa tài liệu ca 223 và 231 thành `94/94`.
