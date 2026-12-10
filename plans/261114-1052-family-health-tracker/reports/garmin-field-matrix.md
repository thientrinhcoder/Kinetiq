# Giai đoạn 1: bảng trường Garmin và quyết định nguồn dữ liệu

Ngày: 14/11/2026 · Trạng thái: **xong, qua cổng: chỉ dùng API Personal (A), không cần adapter dự phòng.**
Điều khoản (mục 4, quyết định 06/12/2026): **gia đình chủ dự án dùng key Personal của từng người,
chấp nhận rủi ro; người ngoài gia đình chờ gói Starter.** Cổng dữ liệu (mục 5) không đổi.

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

Cập nhật 22/11/2026. **Quyết định của chủ dự án: chỉ một người dùng trước.** Kinetiq chạy với key
của chủ dự án; không nhận key của người nhà cho tới khi đối chiếu bản gốc và chọn hướng (mục 4.4).

### 4.1 Phần công khai (đã xác minh trên trang Garmin, 22/11/2026)

- FAQ: API dành cho cá nhân truy cập **dữ liệu của chính mình**, "không dành cho ứng dụng thương mại
  phục vụ nhiều người dùng cuối".
- Toàn văn điều khoản không có trên trang công khai nào của Garmin; chỉ hiện ở bước **Create Key**
  trên Garmin Connect Web, sau khi đăng nhập.

### 4.2 Điều khoản hiện lúc tạo key ("Garmin Connect Personal API Supplemental Terms")

Nguồn gián tiếp, **chưa đối chiếu với bản gốc**: hai bên thứ ba độc lập thuật lại cùng nội dung
(xem Nguồn). Diễn đạt lại, không phải trích nguyên văn:

| Chủ đề | Nội dung điều khoản | Áp vào Kinetiq |
|---|---|---|
| Ai được dùng key | Key gắn với cá nhân người tạo; chỉ người đó được dùng, và chỉ với ứng dụng, dịch vụ, công cụ do chính họ **xây hoặc vận hành cho mục đích của riêng mình**. | Chủ dự án dùng key của mình với Kinetiq: đúng. Người nhà không xây cũng không vận hành Kinetiq. |
| Chia sẻ key | Không được bán, chuyển nhượng, cấp phép lại, tiết lộ hay chia sẻ key cho **bên thứ ba**. | Người nhà nhập key vào máy chủ do chủ dự án vận hành là đưa key cho người khác giữ. |
| Ứng dụng bên thứ ba | Không có điều khoản riêng; hệ quả của hai dòng trên là key không được đưa cho phần mềm do người khác vận hành. | Như trên. |
| Phi thương mại | Điều khoản bổ sung không nêu riêng; ràng buộc nằm ở FAQ (mục 4.1) và ở cụm "cho mục đích của riêng mình". | Kinetiq phi thương mại, tự host: đúng. |
| Giới hạn tần suất | Garmin được đặt và đổi giới hạn bất cứ lúc nào, được làm chậm, từ chối hay tạm dừng yêu cầu mà không báo trước. | Khớp với thiết kế giãn cách và dừng khi 429 (mục 3.3). |
| Vi phạm | Có thể bị tạm dừng quyền truy cập và thu hồi key. | Rủi ro rơi vào tài khoản Garmin của người nhà, không chỉ của chủ dự án. |

### 4.3 Đánh giá

- Đánh giá ngày 14/11 ("phù hợp tinh thần điều khoản") chỉ dựa trên FAQ. Với hai dòng đầu của bảng
  trên, đánh giá đó **đúng cho key của chủ dự án, không còn chắc cho key của người nhà**: mô hình
  "mỗi thành viên tự tạo key rồi nhập vào Kinetiq do một người vận hành" rơi đúng vào trường hợp đã
  ghi ngày 14/11 là phải xem lại (đưa key cho phần mềm do người khác vận hành).
- Điều khoản không nói gì về hộ gia đình hay tự host tại nhà, nên không có căn cứ bằng chữ để coi
  người cùng nhà không phải "bên thứ ba".
- Theo tiêu chí của story ("nếu không cho phép thì dừng và báo chủ dự án"): phần nhiều thành viên
  dừng ở đây; chủ dự án đã quyết định ở mục 4.4. Phần một người dùng (chủ dự án) đi tiếp bình thường.

### 4.4 Quyết định và việc còn lại

**Đã chọn (06/12/2026): giữ thiết kế hiện tại cho gia đình, Starter cho người ngoài.** Gia đình chủ
dự án (3–4 người) mỗi người tự tạo key Personal và nhập vào Kinetiq, chấp nhận rủi ro Garmin thu
hồi key của người đó. Màn Kết nối Garmin nói rõ rủi ro này trước khi nhận key. Không nhận key của
người ngoài gia đình; mở cho người ngoài thì chuyển sang gói Starter khi đủ điều kiện (F11.2).
Quyết định này thay quyết định ngày 22/11 bên dưới.

**Trước đó (22/11/2026): chỉ một người dùng trước.** Mô hình dữ liệu nhiều thành viên và phân quyền
vẫn giữ như kế hoạch; chỉ việc kết nối Garmin của người nhà là tạm hoãn. Hai việc dưới đây không chặn
giai đoạn 2.

1. Chủ dự án đọc bản gốc ở bước **Create Key** tại
   https://connect.garmin.com/app/settings/personalApiToken, đối chiếu bảng 4.2 và sửa chỗ lệch.
   Mỗi tài khoản chỉ có một key (theo nguồn gián tiếp), nên có thể phải xoá key đang dùng mới thấy
   lại bước này; khi đó nên đọc vào lúc key hiện tại sắp hết hạn, hoặc nhờ người nhà chưa có key mở
   bước này trên tài khoản của họ và dừng trước khi chấp nhận.
2. Trước khi kết nối Garmin cho người nhà, nếu bản gốc đúng như bảng thì chọn một hướng:
   - **Mỗi người tự vận hành:** mỗi thành viên chạy bản Kinetiq riêng trên máy của mình và tự giữ
     key; phần xem chung cả nhà chỉ nhận số liệu đã tính, không nhận key. Khớp chữ điều khoản, đổi
     kiến trúc lưu key và đồng bộ.
   - **Gói Starter cho cả nhà:** người nhà cấp quyền qua OAuth của chương trình Business. Khớp điều
     khoản, nhưng Starter chỉ đẩy dữ liệu mới, không có lịch sử, và phải được Garmin duyệt.
   - **Giữ thiết kế hiện tại, chấp nhận rủi ro:** nhập key người nhà vào một máy chủ tại nhà. Trái
     chữ điều khoản như đã thuật lại; rủi ro là Garmin thu hồi key của người nhà.
- Khi mở cho người ngoài (giai đoạn 7): phải chuyển sang gói Starter.

## 5. Quyết định cổng

- [x] **Chỉ A (API Personal)**: đủ bốn đầu vào bắt buộc → sang giai đoạn 2 với adapter Personal.
- [ ] A kèm B: không cần.
- [ ] Dừng: không.

Cổng này xét về dữ liệu. Về điều khoản: xem quyết định 06/12/2026 ở mục 4.4.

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
- Điều khoản bổ sung, thuật lại gián tiếp: https://appsforstrava.com/blog/garmin-connect-developer-program-personal-api-key
- Điều khoản bổ sung, thuật lại gián tiếp: https://github.com/ryanbr/noop/issues/2924
