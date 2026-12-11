# Báo cáo QA giao diện: lỗi tìm thấy trong manual test màn Hôm nay

Ngày: 11/12/2026. Kết quả từng ca: [evidence/results-ui.md](../evidence/results-ui.md). Phạm vi: `feat/e4-today` tại `d3cc5cc`, bản `next start` cổng 4853, API thật cổng 4852, database `kinetiq_e4_qaui`. Không sửa code sản phẩm.

## Tóm tắt

- D-01 và D-02 (mức cao): khi API không phản hồi, màn mất bộ chọn ngày và hàng đồng bộ, và nút "Thử lại" không khôi phục dữ liệu sau khi API lên lại. Ảnh hưởng MT-76-21 và MT-77-19.
- D-03 (mức trung bình): phiên không hợp lệ chuyển về đăng nhập thiếu `ly-do=het-phien`. Ảnh hưởng MT-77-18.
- D-04 (mức trung bình): không thấy khung xương đang tải trong lúc chờ 2 giây. Ảnh hưởng MT-76-22.
- D-05 (cần quyết định): người "đang học" có 5 ngày dữ liệu nhưng màn hiện 4/14. Kịch bản kỳ vọng 5/14. Chưa rõ kỳ vọng sai hay định nghĩa đếm sai.
- D-06 và D-07 (mức thấp, cần xác nhận): 401 trong console ở màn mẫu, và một biểu tượng Strain hiển thị gần như vô hình.

## D-01: API dừng làm mất bộ chọn ngày và hàng đồng bộ

- Mức: cao. Ca liên quan: MT-76-21, MT-77-19.
- Tái hiện: đăng nhập tài khoản A, mở `/` khi API chạy (cổng 4852), dừng API, tải lại `/` ở 402×874.
- Mong đợi: bộ chọn ngày "Hôm nay, 11/12" và hàng "Đồng bộ ngay" vẫn hiện; khối "Không tải được dữ liệu" thay cho các khối 3–7, có nút "Thử lại" (đặc tả MT-76-21).
- Thực tế: chỉ còn khối "Chưa kiểm tra được phiên đăng nhập" với dòng "Máy chủ Kinetiq chưa phản hồi. Dữ liệu của bạn vẫn an toàn, hãy thử lại sau ít phút." và nút "Thử lại". Không có h1, không có stepper, không có hàng đồng bộ (`data-slot` rỗng). Nguồn: `apps/web/src/components/routing/auth-gate.tsx` dòng 61 chặn cả trang khi không kiểm được phiên.
- Evidence: `evidence/76/MT-76-21-402x874-down.png`, `evidence/76/MT-76-21.json` (khối `apiDown`, cả hai cỡ).

## D-02: "Thử lại" không khôi phục dữ liệu sau khi API trở lại

- Mức: cao. Ca liên quan: MT-76-21, MT-77-19. Tái hiện hai lần.
- Tái hiện: như D-01, sau đó khởi động lại API (cùng lệnh `pnpm --filter @kinetiq/api start`), đợi cổng 4852 nhận kết nối (curl trả mã khác 000), rồi bấm "Thử lại" trên cùng trang.
- Mong đợi: màn hiện đủ dữ liệu của hôm nay (MT-77-19: "bật lại API rồi bấm Thử lại thì màn hiện dữ liệu").
- Thực tế: sau 8 giây, khối "Không tải được dữ liệu / Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." vẫn hiện. Lần khác sau 3 giây cũng vậy. Trong cùng thời điểm, `curl` tới `http://localhost:4853/` với cookie của A trả về trang đã có đủ dữ liệu ("Hôm nay, 11/12", không có chữ lỗi). Vì vậy máy chủ đã phục vụ đúng; lỗi nằm ở đường thử lại phía client, hoặc ở việc chưa tải lại dữ liệu sau `router.refresh()`. Chưa xác định nguyên nhân.
- Evidence: `evidence/76/MT-76-21-402x874-after-retry.png`, `evidence/76/MT-76-21.json` (khối `retry.after`).

## D-03: chuyển về đăng nhập thiếu lý do hết phiên

- Mức: trung bình. Ca liên quan: MT-77-18.
- Tái hiện: mở `http://localhost:4853/?ngay=2026-11-20` với cookie `kinetiq.session_token` có giá trị sai (không phải token thật).
- Mong đợi: `/dang-nhap?tiep=%2F%3Fngay%3D2026-11-20&ly-do=het-phien` (trang đăng nhập đọc `ly-do=het-phien`, xem `apps/web/src/app/dang-nhap/page.tsx` dòng 10).
- Thực tế: `/dang-nhap?tiep=%2F%3Fngay%3D2026-11-20`, không có `ly-do`.
- Ghi chú: ca này dùng token sai, không phải phiên đã hết hạn thật. Chưa kiểm được đường đi của phiên hết hạn thật, nên lỗi này có thể chỉ xảy ra ở một nhánh.
- Evidence: `evidence/77/MT-77-18.json`, `evidence/77/MT-77-18-402x874.png`.

## D-04: không quan sát được khung xương khi đang tải

- Mức: trung bình. Ca liên quan: MT-76-22.
- Tái hiện: mở `/` với tài khoản A, bật độ trễ mạng 2000 ms bằng CDP, bấm `‹`. Chụp và kiểm 6 lần, mỗi lần cách 500 ms.
- Mong đợi: trong lúc chờ có khối xương (`loading.tsx`, ba vòng 104 px, khối thẻ, lưới 2×2), vùng có `aria-busy="true"` và chữ ẩn "Đang tải dữ liệu …" (MT-76-22).
- Thực tế: cả 6 lần không có `aria-busy`, không có chữ "Đang tải dữ liệu". URL chỉ đổi sau khi phản hồi về (`?ngay=2026-12-10` từ lần thứ tư). Ảnh chụp trong lúc chờ là trang đã tải đủ, không phải khung xương.
- Cần xem: `apps/web/src/app/(today)/loading.tsx` có được Next dùng khi điều hướng bằng `Link` trong cùng nhóm route không. Chưa xác định.
- Evidence: `evidence/76/MT-76-22.json`, `evidence/76/MT-76-22-402x874.png`.

## D-05: số ngày đang học lệch với kịch bản (cần quyết định)

- Mức: cần quyết định. Ca liên quan: MT-76-13, MT-77-09, MT-78-05.
- Dữ liệu: người N có 5 dòng `daily_metrics` có HRV, từ 07/12 đến 11/12/2026 (`hrv_night_avg_ms` khác null). Màn và `calibration` của `/api/today?date=2026-12-11` báo `daysCollected: 4`, `daysRequired: 14`. Người B có 9 ngày seed và báo 8.
- Mong đợi theo kịch bản: "5/14 ngày", "còn 9 đêm nữa".
- Thực tế: "4/14 ngày", "còn 10 đêm nữa".
- Giả thuyết: `apps/api/src/scores/score-day.ts` đếm trong cửa sổ 28 ngày và có thể loại ngày đang xem. Chưa xác nhận. Cần quyết định: "x/14 ngày" có tính ngày đang xem hay không. Nếu tính, đây là lỗi tính toán ở API. Nếu không, kịch bản cần sửa thành 4/14.
- Evidence: `evidence/76/MT-76-13-402x874.png`, `evidence/76/MT-76-13-430x932.png`, `evidence/77/MT-77-09-402x874.png`.

## D-06: một lỗi 401 trong console ở màn mẫu `/thu-hom-nay` (mức thấp)

- Tái hiện: mở `/thu-hom-nay?mau=alert` không đăng nhập; console ghi "Failed to load resource: the server responded with a status of 401".
- Chưa xác định request nào. Các ca ở `/` với cookie không có lỗi này.
- Evidence: `evidence/76/MT-76-04-402x874.json` (trường `errors`).

## D-07: biểu tượng Strain gần như không hiện (mức thấp, cần xem bằng mắt)

- Trong ảnh MT-76-13 (402×874), biểu tượng trước nhãn "Ít vận động" và "Nhẹ" của vòng Strain chỉ thấy một chấm nhỏ. Chưa xác định là lỗi hay do biểu tượng thiết kế rất nhỏ.
- Evidence: `evidence/76/MT-76-13-402x874.png`.

## Những gì đã kiểm và đạt (tóm tắt)

- Thứ tự khối, một h1, màn đầu 402 và 430, không cuộn ngang, vùng chạm ≥ 44×44, safe-area mô phỏng, đầu trang không bị che.
- Tương phản: 69 cặp, 0 không đạt (`docs/design/contrast-check.mjs`).
- Biên vòng điểm (MT-77-11, MT-77-12) đúng từng nhãn.
- Ngày và URL: nhãn ngày, `‹ ›`, `?ngay=` sai, quay lại trình duyệt.
- Trạng thái thiếu HRV (MT-76-14) đúng, sau khi khôi phục giá trị gốc.
- LCP trên màn thật (cold, Fast 4G, CPU 4×, 5 lần): trung vị 1876 ms, lớn nhất 1892 ms, dưới 2000 ms. Evidence `evidence/78/lcp-qa.json`.
- Không có bộ chọn thành viên với member, người chưa có gia đình, Admin.
- MT-W-09 (job `recompute-scores` sau khi đổi cân nặng): đạt. Evidence `evidence/weight/MT-W-09-rerun.*`.

## Chưa chạy và lý do

- MT-76-23 và MT-78-11 (VoiceOver): không có VoiceOver trong phiên tự động.
- MT-76-26 (phóng 200%): chưa chạy.
- MT-75-01 (chủ gia đình có thành viên): cần tạo gia đình có thành viên, thuộc E9.
- MT-W-12 (cân nặng vào tải cơ bắp): thiếu buổi tập tạ có hiệp không tạ trong dữ liệu seed.
- MT-77-10 trên API thật (cảnh báo): chưa có người dùng API có cảnh báo; kiểm qua mẫu MT-78-07.
- Bốn lệnh kiểm tra và `pnpm build`: không chạy lại trong lượt này vì hook chặn lệnh có chữ "build" và "dist". Bản build đã có sẵn từ điều phối.

## Câu hỏi chưa có lời giải

1. D-05: "x/14 ngày" có tính ngày đang xem không? Quyết định của PO/DS, không phải của QA.
2. D-02: nguyên nhân khiến "Thử lại" không tải lại dữ liệu. Cần người phát triển `fe-wire` xem `TodayError` và `router.refresh()`.
3. D-01: màn có nên giữ bộ chọn ngày và hàng đồng bộ khi kiểm phiên thất bại, theo đặc tả MT-76-21? Hiện `auth-gate` thay cả trang.
4. D-03: đường đi của phiên hết hạn thật có thêm `ly-do=het-phien` không? Cần một phiên đã hết hạn thật để kiểm.
