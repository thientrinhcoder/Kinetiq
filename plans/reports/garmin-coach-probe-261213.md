# Thử endpoint lịch bài tập và Garmin Coach qua Personal API

Ngày 13/12/2026, giờ Asia/Saigon. Chỉ đọc, không xây tính năng. Gọi bằng key trong `tools/garmin-spike/.env`
(không in key), đổi token một lần mỗi lượt chạy, giãn cách 2,6 giây, tổng 14 lời gọi dữ liệu và 3 lần đổi token.
Chỉ ghi lại trạng thái HTTP và cấu trúc khoá; không lưu dữ liệu cá nhân.

## Kết quả

| Đường dẫn | HTTP | Có dữ liệu | Ghi chú |
|---|---|---|---|
| `/calendar-service/year/2026/month/11` | 404 | Không | thân `{ error, status }` |
| `/calendar-service/year/2026/month/11/day/13` | 404 | Không | |
| `/workout-service/workouts?start=0&limit=5` | 404 | Không | |
| `/workout-service/schedule/2026-12-13` | 404 | Không | |
| `/workout-service/schedule/workouts/2026-12-13` | 404 | Không | |
| `/trainingplan-service/trainingplan/plans` | 404 | Không | |
| `/gc-api/trainingplan-service/trainingplan/plans` | 404 | Không | |
| `/trainingplan-service/trainingplan/phased/1` | 404 | Không | |
| `/trainingplan-service/trainingplan/fbt-adaptive/1` | 404 | Không | |
| `/trainingplan-service/trainingplan/dailyPlan/2026-12-13` | 404 | Không | |
| `/fitnessage-service/fitnessage/v2/2026-12-13` (đối chứng) | 200 rồi 504 | Có, 200 ở lượt đầu | khoá: `chronologicalAge`, `fitnessAge`, `previousFitnessAge`, `components{vigorousDaysAvg, rhr, vigorousMinutesAvg, bmi}`, `lastUpdated`. Lượt sau Cloudflare trả 504 tạm thời (`retry_after` 120 giây) |
| `/fitnessage-service/fitnessage/v2/2026-12-01` (đối chứng) | 200 | Có | thêm `achievableFitnessAge`; `lastUpdated` là 29/11, tức số mới nhất tính tới ngày hỏi |

Cả 10 đường dẫn lịch, bài tập đã lên lịch và Training plan đều 404 với cùng thân ngắn (34 byte), trong khi
endpoint đã biết chạy 200 cùng token. Nghĩa là các dịch vụ `calendar-service`, `workout-service` (lịch) và
`trainingplan-service` không được định tuyến cho Personal API Key, không phải do thiếu dữ liệu hay sai tham số
ngày. Không có bài tập hôm nay hay tuần này nào trả về.

## Kết luận và đề xuất

- **Không có số thật từ Garmin Coach** qua gói Personal API, nên theo ràng buộc của kế hoạch (chỉ làm tiếp khi
  Garmin trả số thật), **không làm khuyến nghị bài tập theo Coach** ở lượt này.
- Có thể đoán thêm vài đường dẫn khác, nhưng bằng chứng hiện tại cho thấy cả nhóm dịch vụ bị chặn; thử tiếp là
  tốn lời gọi trong ngân sách giới hạn tần suất mà ít khả năng ra kết quả. Nên dừng ở đây trừ khi Garmin công bố
  thêm endpoint cho Personal API.
- Hướng thay thế dùng được ngay mà không cần Coach: `activity-workouts` (giáo án của buổi đã tập, đã có trong
  danh mục) cho phép gợi ý "buổi tương tự tuần trước", và mục tiêu phút cường độ tuần của Garmin đã được dùng ở
  khuyến nghị. Gợi ý theo lịch Coach chỉ khả thi nếu người dùng tự nhập lịch.
- Lưu ý vận hành: `fitness-age` có lúc trả 504 phía Garmin, nên đồng bộ coi nó là endpoint phụ (bỏ qua khi lỗi
  5xx hay hết giờ).
