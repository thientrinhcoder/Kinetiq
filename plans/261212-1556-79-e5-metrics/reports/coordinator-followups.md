# Việc theo dõi của phiên điều phối

Mỗi dòng: nguồn, việc, ai làm, trạng thái.

| Nguồn | Việc | Ai làm | Trạng thái |
|---|---|---|---|
| be-ingest | Bốn mã `supported` không có endpoint nguồn (`sleep.breathing_disruption`, `nap.sessions`, `body.weight_goal`, `workout.plan_steps`): theo quy tắc "chưa từng có giá trị" sẽ hiện `Thiết bị không hỗ trợ`. Đề xuất story sau để kéo `sleep-summaries`, `weight-goals`, `activity-workouts` | chủ dự án quyết | Mở |
| be-ingest | Payload `weight`, `menstrual-summary` chưa đối chiếu với tài khoản thật có cân và theo dõi chu kỳ | chủ dự án, khi có tài khoản | Mở |
| be-ingest | `raw_payloads` hoạt động lưu trước E5 ở database khác vẫn còn toạ độ tới khi đồng bộ lại cửa sổ đó | đợt QA: kiểm database beta; đề xuất script dọn | Mở |
| ds-screens-b | Fixture Cirqa trả `no_data` cho `fitness.vo2max`, `body.*`; theo quyết định phải là `unsupported` | điều phối, sau đợt 2 | Mở |
| ds-screens-b | `StressDay` fixture thiếu khoảng `sleep` trong `gaps` | điều phối, sau đợt 2 | Mở |
| ds-screens-b | `GET /api/today` cho ngày cũ: trả `energy` là số cuối ngày (`current` = `atBed`, nhãn `Số cuối ngày 09/12`) | `be-today-spikes` (đợt 3) | Đã chốt |
| ds-screens-b | `stressYesterday` chưa có chỗ hiển thị: chỉ dùng trong `facts` và tin sáng, không cần UI ở E5 | — | Đã chốt |
| ds-screens-b | `vigorousDaysAvg`, `vigorousMinutesAvg` là trung bình theo tuần? cần payload thật | `be-today-spikes` kiểm trên `kinetiq_e5_real` | Mở |
