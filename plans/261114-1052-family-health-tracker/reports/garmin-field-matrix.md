# Giai đoạn 1: bảng trường Garmin và quyết định nguồn dữ liệu

Ngày: 14/11/2026 · Trạng thái: **xong, qua cổng: chỉ dùng API Personal (A), không cần adapter dự phòng.**
Còn một việc của người dùng: chép các điều khoản đã thấy lúc tạo key vào mục 4.

## 1. Kết luận

- **Một key Personal cho một tài khoản Garmin Connect là đủ.** Garmin gộp dữ liệu mọi thiết bị ghép
  với tài khoản (Fenix khi tập, Cirqa khi ngủ và sinh hoạt) trước khi trả qua API. Giả định ban đầu
  "một tài khoản đeo Cirqa, một tài khoản đeo Fenix" là sai: đó là hai thiết bị của cùng một người.
- Bốn đầu vào bắt buộc của điểm số đều có qua API chính thức (mục 3).
- Lấy được lịch sử ít nhất 2 năm, nên khi kết nối lần đầu có thể nạp ngay 28 ngày nền, không phải
  chờ giai đoạn hiệu chỉnh.
- Danh mục trường chi tiết, có khoá chuẩn để đối chiếu với nguồn khác:
  [docs/garmin-connect-data-catalog.md](../../../docs/garmin-connect-data-catalog.md).

## 2. Tài liệu Garmin đã xác minh

| Mục | Kết quả | Nguồn |
|---|---|---|
| Lấy key | Garmin Connect web → Personal API Key → chấp nhận điều khoản → hạn 30/90/180/365 ngày. Key hiện một lần. | Personal API FAQ |
| Base URL | `https://personal.connectapi.garmin.com` | `constants.py` của client chính thức |
| Đổi key lấy token | `POST /personalapitoken-service/personal-api/personal-api-key/token`, header `Authorization: ApiKey <key>`, thân phản hồi là chuỗi JWT | Personal API page, `auth.py` |
| Token | 24 giờ hoặc tới khi key hết hạn; không có refresh token | FAQ |
| Endpoint | 26 endpoint, chỉ đọc, liệt kê trong [`garmin-endpoints.ts`](../../../tools/garmin-spike/garmin-endpoints.ts) | client chính thức, Apache-2.0 |

## 3. Kết quả với dữ liệu thật (30 ngày, 16/10–14/11/2026, tài khoản `owner`)

### 3.1 Bốn đầu vào bắt buộc

| Đầu vào | Trường | Độ phủ |
|---|---|---|
| HRV đêm | `hrv-daily: hrvSummary.lastNightAvg` (+ chuỗi 5 phút `hrvReadings[]`) | 24/30 đêm |
| Nhịp tim nghỉ | `heart-rate-daily: restingHeartRate` | 30/30 ngày |
| Giai đoạn ngủ | `sleep-daily: deepSleepSeconds`, `lightSleepSeconds`, `remSleepSeconds`, `awakeSleepSeconds` | 24/30 đêm |
| Nhịp tim trong ngày | `heart-rate-daily: heartRateValues` (2 phút/mẫu, khoảng 620 mẫu/ngày); dự phòng `hrTimeInZone_1..5` của từng hoạt động | 30/30 ngày |

6 đêm thiếu là những đêm không có dữ liệu ngủ (không đeo), không phải lỗi API.

### 3.2 Thiết bị

Dữ liệu chứa hai `deviceId` khác nhau. Nhu cầu ngủ đến từ một thiết bị (thiết bị theo dõi ưu tiên);
ngủ trưa, sự kiện Body Battery và độ khớp giấc ngủ đến từ cả hai. Hoạt động không có `deviceId`
trong JSON. Kết luận: app làm việc ở cấp tài khoản, không tách thiết bị.

### 3.3 Giới hạn và độ sâu lịch sử

| Mục | Kết quả |
|---|---|
| Kéo 30 ngày | 186 lời gọi, giãn cách 2,5 giây, **không có 429**, khoảng 9 phút |
| Mã trạng thái | 182 × 200, 2 × 204 (sức khoẻ phụ nữ, tài khoản không theo dõi), 2 × 400 |
| Khoảng ngày tối đa | `stats/stress/daily` và `stats/steps/daily` trả 400 với 30 ngày, nhận 7 ngày; các endpoint khoảng còn lại nhận 30 ngày |
| Thời gian phản hồi | trung bình 2,8 giây, tối đa 4,0 giây |
| Độ sâu lịch sử | Ngủ, tổng quan ngày, nhịp tim có ở mốc 90/180/365/730 ngày; HRV có ở mốc 365 ngày |

Hệ quả cho worker: một lần đồng bộ thường kỳ (1–2 ngày mới) cần khoảng 12–15 lời gọi; giữ giãn cách
≥ 2 giây. Nạp lịch sử lần đầu nên dùng endpoint theo khoảng (`dailysummaries`,
`dailySleepSummariesByDate`, `hrv/daily`) để giảm số lời gọi.

### 3.4 Trường thiếu so với mục 4.6

Training Readiness, Training Status, Acute Load, thời gian hồi phục, Endurance Score, Hill Score,
dự đoán thành tích, thích nghi nhiệt và độ cao, nhiệt độ da, chuỗi giai đoạn ngủ theo phút, chuỗi
stress trong ngày, thông tin thiết bị và pin. Tất cả là trường phụ; đặc tả công thức đã chỉnh để
không phụ thuộc vào chúng.

## 4. Điều khoản cho trường hợp gia đình

- FAQ: API dành cho cá nhân truy cập **dữ liệu của chính mình**, "không dành cho ứng dụng thương mại
  phục vụ nhiều người dùng cuối".
- Cách dùng của Kinetiq: mỗi thành viên tự tạo key trên tài khoản của mình, app phi thương mại, chạy
  tại nhà. Đánh giá: phù hợp tinh thần điều khoản.
- **Chờ người dùng:** chép các điều khoản về chia sẻ key và ứng dụng bên thứ ba đã thấy lúc tạo key
  vào đây. Nếu có điều cấm đưa key cho phần mềm do người khác vận hành thì xem lại.
- Khi mở cho người ngoài (giai đoạn 7): phải chuyển sang gói Starter.

## 5. Quyết định cổng

- [x] **Chỉ A (API Personal)**: đủ bốn đầu vào bắt buộc → sang giai đoạn 2 với adapter Personal.
- [ ] A kèm B: không cần.
- [ ] Dừng: không.

## 6. Công cụ

| Tệp | Việc |
|---|---|
| [`pull.ts`](../../../tools/garmin-spike/pull.ts) | `--account` (mặc định `owner`), kéo N ngày, `--probe-history`, giãn cách, dừng khi 429, đổi lại token khi 401, chia nhỏ khoảng khi 400 |
| [`field-matrix.ts`](../../../tools/garmin-spike/field-matrix.ts) | Sinh [`garmin-field-matrix.generated.md`](./garmin-field-matrix.generated.md) (chỉ tên trường và số lần có giá trị) |
| [`.env.example`](../../../tools/garmin-spike/.env.example) | `GARMIN_PERSONAL_API_KEY_<TÀI_KHOẢN>` |

## Nguồn

- https://developer.garmin.com/gc-developer-program/overview
- https://developer.garmin.com/gc-developer-program/personal/personal-api/
- https://developer.garmin.com/gc-developer-program/personal/personal-faq/
- https://github.com/garmin/connect-personal-api-python
