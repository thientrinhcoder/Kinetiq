# Báo cáo QA giao diện: lỗi tìm thấy trong manual test màn Hôm nay

Ngày: 11/12/2026. Kết quả từng ca: [evidence/results-ui.md](../evidence/results-ui.md). Phạm vi: `feat/e4-today` tại `d3cc5cc`, bản `next start` cổng 4853, API thật cổng 4852, database `kinetiq_e4_qaui`. Không sửa code sản phẩm.

## Tình trạng sau lượt 2 (sau khi sửa)

| Mã | Mức | Tình trạng | Ghi chú kiểm lại |
|---|---|---|---|
| D-01 | cao | Không phải lỗi (hành vi E1). Kịch bản đã tách | MT-76-21b: API dừng hẳn, bộ chặn tuyến hiện khối session, đúng theo E1. MT-76-21: chỉ /api/today lỗi, stepper và đồng bộ còn hiện |
| D-02 | cao | Đã sửa | MT-76-21 và MT-76-21b: một Thử lại sau khi API lên, màn đủ dữ liệu |
| D-03 | trung bình | Không phải lỗi (hành vi E1, tab mới) với ca (a); ca (b) chuyển thành D-08 | MT-77-18 (a1, a2): không có ly-do, đạt |
| D-04 | trung bình | Đã sửa (lượt 3 xác nhận bằng khoá DB) | MT-76-22 (lượt 3): khoá `daily_metrics` 6 s ở máy chủ, ở 338 ms có nhãn mới, aria-busy, chữ ẩn và khung xương; khi nhả khoá có dữ liệu. Lượt 2 dùng độ trễ CDP không đo được |
| D-05 | cần quyết định | Không phải lỗi (công thức đặc tả §2.2: n không tính đêm của ngày đang xem) | MT-76-13 lượt 2: 4/14, còn 10 đêm, đạt |
| D-06 | thấp | Còn mở | 401 trong console ở màn mẫu /thu-hom-nay |
| D-07 | thấp | Không đổi (thiết kế E3) | Biểu tượng Strain, theo thiết kế |
| D-08 | cao | Đã sửa (bb4889b), lượt 3 xác nhận | MT-77-18 (b): chuyển về ly-do=het-phien, đăng nhập lại về đúng ngày |

Ghi chú lượt 2: các số đo và ảnh lượt 2 có hậu tố `-rerun`. Lượt 1 giữ nguyên để so sánh.

## D-01: API dừng làm mất bộ chọn ngày và hàng đồng bộ (lượt 1; không phải lỗi, theo E1)

- Mức: cao. Ca liên quan: MT-76-21, MT-77-19.
- Tái hiện: đăng nhập tài khoản A, mở `/` khi API chạy (cổng 4852), dừng API, tải lại `/` ở 402×874.
- Mong đợi: bộ chọn ngày "Hôm nay, 11/12" và hàng "Đồng bộ ngay" vẫn hiện; khối "Không tải được dữ liệu" thay cho các khối 3–7, có nút "Thử lại" (đặc tả MT-76-21).
- Thực tế: chỉ còn khối "Chưa kiểm tra được phiên đăng nhập" với dòng "Máy chủ Kinetiq chưa phản hồi. Dữ liệu của bạn vẫn an toàn, hãy thử lại sau ít phút." và nút "Thử lại". Không có h1, không có stepper, không có hàng đồng bộ (`data-slot` rỗng). Nguồn: `apps/web/src/components/routing/auth-gate.tsx` dòng 61 chặn cả trang khi không kiểm được phiên.
- Evidence: `evidence/76/MT-76-21-402x874-down.png`, `evidence/76/MT-76-21.json` (khối `apiDown`, cả hai cỡ).

## D-02: "Thử lại" không khôi phục dữ liệu sau khi API trở lại (ĐÃ SỬA, lượt 1 ghi nhận lỗi)

- Mức: cao. Ca liên quan: MT-76-21, MT-77-19. Tái hiện hai lần.
- Tái hiện: như D-01, sau đó khởi động lại API (cùng lệnh `pnpm --filter @kinetiq/api start`), đợi cổng 4852 nhận kết nối (curl trả mã khác 000), rồi bấm "Thử lại" trên cùng trang.
- Mong đợi: màn hiện đủ dữ liệu của hôm nay (MT-77-19: "bật lại API rồi bấm Thử lại thì màn hiện dữ liệu").
- Thực tế: sau 8 giây, khối "Không tải được dữ liệu / Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." vẫn hiện. Lần khác sau 3 giây cũng vậy. Trong cùng thời điểm, `curl` tới `http://localhost:4853/` với cookie của A trả về trang đã có đủ dữ liệu ("Hôm nay, 11/12", không có chữ lỗi). Vì vậy máy chủ đã phục vụ đúng; lỗi nằm ở đường thử lại phía client, hoặc ở việc chưa tải lại dữ liệu sau `router.refresh()`. Chưa xác định nguyên nhân.
- Evidence: `evidence/76/MT-76-21-402x874-after-retry.png`, `evidence/76/MT-76-21.json` (khối `retry.after`).

## D-03: chuyển về đăng nhập thiếu lý do hết phiên (lượt 1; ca tab mới là hành vi E1)

- Mức: trung bình. Ca liên quan: MT-77-18.
- Tái hiện: mở `http://localhost:4853/?ngay=2026-11-20` với cookie `kinetiq.session_token` có giá trị sai (không phải token thật).
- Mong đợi: `/dang-nhap?tiep=%2F%3Fngay%3D2026-11-20&ly-do=het-phien` (trang đăng nhập đọc `ly-do=het-phien`, xem `apps/web/src/app/dang-nhap/page.tsx` dòng 10).
- Thực tế: `/dang-nhap?tiep=%2F%3Fngay%3D2026-11-20`, không có `ly-do`.
- Ghi chú: ca này dùng token sai, không phải phiên đã hết hạn thật. Chưa kiểm được đường đi của phiên hết hạn thật, nên lỗi này có thể chỉ xảy ra ở một nhánh.
- Evidence: `evidence/77/MT-77-18.json`, `evidence/77/MT-77-18-402x874.png`.

## D-04: không quan sát được khung xương khi đang tải (ĐÃ SỬA trong mã)

- Mức: trung bình. Ca liên quan: MT-76-22.
- Tái hiện: mở `/` với tài khoản A, bật độ trễ mạng 2000 ms bằng CDP, bấm `‹`. Chụp và kiểm 6 lần, mỗi lần cách 500 ms.
- Mong đợi: trong lúc chờ có khối xương (`loading.tsx`, ba vòng 104 px, khối thẻ, lưới 2×2), vùng có `aria-busy="true"` và chữ ẩn "Đang tải dữ liệu …" (MT-76-22).
- Thực tế: cả 6 lần không có `aria-busy`, không có chữ "Đang tải dữ liệu". URL chỉ đổi sau khi phản hồi về (`?ngay=2026-12-10` từ lần thứ tư). Ảnh chụp trong lúc chờ là trang đã tải đủ, không phải khung xương.
- Cần xem: `apps/web/src/app/(today)/loading.tsx` có được Next dùng khi điều hướng bằng `Link` trong cùng nhóm route không. Chưa xác định.
- Evidence: `evidence/76/MT-76-22.json`, `evidence/76/MT-76-22-402x874.png`.

## D-05: số ngày đang học lệch với kịch bản (KHÔNG PHẢI LỖI, công thức §2.2)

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

## D-08: phiên bị xoá ở máy chủ, bấm ‹ làm trang kẹt ở khung xương rồi trắng (ĐÃ SỬA, lượt 3 xác nhận)

- Mức: cao. Ca liên quan: MT-77-18 (b).
- Tái hiện: đăng nhập tài khoản A, mở `/`, xoá các dòng `session` của người dùng A trong `kinetiq_e4_qaui`, rồi bấm `‹` (ngày trước) ở 402×874. Theo dõi 8 giây, mỗi giây một lần.
- Mong đợi: chuyển tới `/dang-nhap?tiep=%2F%3Fngay%3D2026-12-10&ly-do=het-phien`, không có khối lỗi (MT-77-18 (b)).
- Thực tế: URL vẫn `/`, khung xương bật `aria-busy="true"` suốt 8 giây; tới giây thứ tám tiêu đề `h1` không còn chữ. Không có chuyển hướng tới đăng nhập. Lỗi xảy ra cả khi chạy hai lần (lần đầu poll không ổn định, lần sau theo dõi đều đặn).
- Bằng chứng: `evidence/77/MT-77-18-rerun.json` (khối `bDeletedSessionFixedPoll`), `evidence/77/MT-77-18-b-402x874-rerun.png` (khung xương).
- Gợi ý điều tra (không sửa): điều hướng client khi RSC trả 401 có thể không tới bộ chặn tuyến, và trang bị treo ở Suspense. Cần xem `auth-gate` và đường xử lý 401 của `loadToday`.
- Ghi chú: ca này dùng `DELETE FROM session` nên phiên bị vô hiệu ở máy chủ thay vì hết hạn tự nhiên. Chưa kiểm phiên hết hạn thật.

## Kiểm lại lượt 3 (sau bb4889b)

- D-08: MT-77-18 (b) đạt. Sau khi xoá phiên ở máy chủ và bấm ‹, trang chuyển tới `/dang-nhap?tiep=%2F%3Fngay%3D2026-12-10&ly-do=het-phien` với thông báo "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại." Đăng nhập qua biểu mẫu thì quay lại `/?ngay=2026-12-10`. Evidence: `evidence/77/MT-77-18-rerun2.json`.
- D-04: MT-76-22 đạt. Khoá `daily_metrics` ở máy chủ 6 giây (COMMIT sau đó, không còn khoá treo). Ở 338 ms sau khi bấm ‹: nhãn "Hôm qua, 10/12", vùng role=status có aria-busy=true, chữ ẩn "Đang tải dữ liệu ngày 10/12…", 14 khối xương. Khi khoá được nhả thì có dữ liệu. Evidence: `evidence/76/MT-76-22-rerun2.json`, `evidence/76/MT-76-22-402x874-rerun.png`.
- MT-76-21 (sanity, sau thay đổi 401): vẫn đạt ở 402 và 430. Evidence: `evidence/76/MT-76-21-rerun2.json`.
