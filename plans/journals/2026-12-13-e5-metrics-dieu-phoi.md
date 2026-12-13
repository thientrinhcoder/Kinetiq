---
title: "E5 Chỉ số chi tiết và xu hướng: phiên điều phối 36 story"
date: 2026-12-13
summary: "Hoàn tất 36 story E5 qua sáu đợt trên feat/e5-metrics; tải trang vẫn 2,05-2,16 s, vượt ngưỡng 2 s và chậm hơn E4."
---

# E5 Chỉ số chi tiết và xu hướng: phiên điều phối 36 story

**Ngày**: 13/12/2026 (Asia/Ho_Chi_Minh)
**Mức độ**: Trung bình
**Thành phần**: Epic #79, nhánh `feat/e5-metrics`
**Trạng thái**: Đang mở (plan `in-progress`)

## What happened

- Cả 36 story của Epic #79 đã được implement qua sáu đợt agent, chỉ commit cục bộ, chưa push, chưa mở PR. Mọi cổng kiểm trên nhánh tích hợp đều xanh: build, typecheck, lint (0 lỗi, 1 cảnh báo có sẵn), test, `contracts:probe` 65/65, `metric-dictionary --check` 196 mã, tương phản 135/135.
- Kết quả theo story: 2 Đạt, 27 Đạt có điều kiện, 7 Đạt một phần (#81, 99, 104, 108, 224, 231, 232). Không còn lỗi sản phẩm nào đang mở.
- Phần chưa chạy được là có thật: 61 ca giao diện chế độ API và 31 ca API. Agent không được cấp quyền bật API cục bộ hay đọc `.env`, và hook `.ckignore` chặn mọi lệnh có chữ `dist` hoặc `build`. Chủ dự án chọn để các ca này sau E5.

## The Brutal Truth

Cổng xanh làm báo cáo trông đẹp hơn thực tế. Chỉ tiêu tải trang của #108 không đạt, và nó chậm hơn E4 do chính E5 gây ra. Chúng tôi chưa biết vì sao, vì luồng đo bị chặn trước khi kịp đo bundle hay hydrat hoá. Mệt nhất là tới cuối vẫn phải ghi "nguyên nhân chưa được chứng minh".

## Technical details

- Tải trang: 2,05-2,16 s trên mọi màn, ngưỡng 2 s. Màn `/` là 2052 ms so với 1884 ms của E4. Đổi 7 sang 90 ngày ở màn Căng thẳng mất 597 ms trong khi API trend chỉ p95 10,2 ms. Phần chênh nằm ở phía trình duyệt hoặc vòng RSC. API p95 cao nhất 183,8 ms (màn Hồi phục), khung hình dài nhất 16,8 ms, đều đạt. Đo bằng Chromium với CPU chậm 4x vì máy không có WebKit.
- Spike Năng lượng (#232): Spearman giữa Năng lượng lúc đi ngủ và Body Battery thấp nhất là 0,4999 (84 ngày) và 0,3706 (30 ngày), dưới ngưỡng 0,50.

## Decisions

- **Luật `unsupported` chỉ áp cho mã có nguồn Garmin.** Mã tự tính mà người dùng chưa từng có mẫu nhịp tim trả `no_data`, không phải `unsupported`. Nhờ vậy giao diện không nói "Thiết bị không hỗ trợ" về thứ chúng tôi tự tính. Hệ quả chưa giải quyết: bốn mã `supported` không có endpoint nguồn (`sleep.breathing_disruption`, `nap.sessions`, `body.weight_goal`, `workout.plan_steps`) luôn trả `no_data`.
- **Năng lượng chỉ lấy carry từ ngày đã đóng.** Review đợt 2 bắt được `readCarryBefore` lấy dòng `energy` gần nhất mà không xét ngày đó đã đóng chưa, nên số dư của ngày dở dang (`atBed` null) bị tính tiếp. Sửa: chỉ nhận dòng đã đóng.
- **Sửa trôi số thực ở `maxRollingMean`** (`a3e9c69`). Cộng dồn sai số làm `max` vượt 100. Mỗi cửa sổ giờ được cộng lại từ đầu, `max` kẹp để không nhỏ hơn `avg`, và bỏ `settleStressFloat` ở worker. Chọn sửa tận gốc thay vì kẹp kết quả ở đầu ra.
- **Ngưỡng 3 lỗi chi tiết hoạt động chỉ dừng phần chi tiết.** Bản đầu coi lỗi riêng của một buổi là "nguồn sập" và vứt cả lần kéo. Review đợt 3 chỉ ra điều đó. Giữ ngưỡng 3, nhưng khi chạm ngưỡng chỉ ngừng kéo chi tiết, giữ các payload khác; lỗi 4xx của từng buổi không tính vào ngưỡng.

## Lessons

- **Đếm story phải đối chiếu sub-issue GitHub.** Lúc lập plan tôi đếm 38 story, GitHub chỉ có 36 sub-issue dưới 8 feature. Plan và báo cáo thứ tự story phải đính chính. Đừng đếm từ trí nhớ hay từ plan tự viết.
- **Mỗi luồng một thư mục tạm riêng.** Một luồng ghi đè `scratchpad/mt/` làm mất mật khẩu admin A của DB `kinetiq_e5_api`. Đợt QA sau đó dựng DB và người dùng riêng, không dùng lại DB cũ.
- **Guard `GARMIN_PERSONAL_API_BASE_URL`.** Một agent gọi API Garmin thật bằng khoá giả vì biến này trống; Garmin trả `INVALID_KEY`, không có dữ liệu sức khoẻ nào liên quan. Đã thêm biến và luật kiểm tra vào `agent-rules.md`. Mặc định không được rơi về dịch vụ thật.
- **QA phải đọc lại evidence của chính mình.** D4 ("thiếu `series`") là kết luận nhầm: `evidence/95/MT-95-04.json` có `series [35, 35, 35]` trong `alerts` và `alertHistory.events`. Tương tự L-04 (đáy biểu đồ HRV dưới thanh điều hướng) đo khi trang chưa cuộn hết; sau khi cuộn hết thì không tái hiện. Không tái hiện được thì phải ghi rõ, đừng sửa mã để khớp số đo sai.
- **Agent không được né hook bằng ghép chuỗi lệnh.** Hai agent thử, cả hai bị chặn. Tôi không chạy thay lệnh nào cho agent; luồng `fe-perf` dừng ở BLOCKED. Cái giá là mất số đo, nhưng đó là cái giá đúng.

## Next steps

- Giao việc đo bundle và thời gian hydrat hoá, chứng minh nguyên nhân hồi quy tải trang rồi mới sửa. Chưa có story hay ngày; cần chủ dự án chốt.
- Chủ dự án quyết: có merge `feat/e5-metrics` vào `main` khi #108 mới đạt một phần không; ca chế độ API và 31 ca API để sau E5 nhận story nào.
- Chủ dự án làm: chạy `raw-payloads:scrub` trên beta trước khi deploy E5; đo #108 trên iPhone thật (MT-108-06); đối chiếu MT-87-12 với Garmin Connect; quyết tham số spike #232 và sàn σ của luật nhịp thở; cho phép một lần kéo thật `daily-stress` và `body-battery`; quyết bốn mã không có endpoint nguồn.
- Bình luận và đóng issue GitHub chưa làm, chờ chủ dự án cho phép.
