# Brainstorm: Kinetiq, ứng dụng theo dõi sức khoẻ gia đình (Garmin → Whoop/Bevel-style)

Ngày: 14/11/2026 · Trạng thái: đã chốt toàn bộ quyết định, sẵn sàng lập kế hoạch triển khai.

## 1. Hợp đồng brainstorm

**Outcome.** Mỗi thành viên gia đình mở web app trên iPhone mỗi sáng và thấy ngay ba điểm số
(Hồi phục, Giấc ngủ, Strain), một khuyến nghị cụ thể cho hôm nay và nhận cùng nội dung đó qua
Telegram. Dữ liệu tự đồng bộ từ Garmin Connect, không ai phải nhập tay số đo.

**Constraints.**
- Nguồn dữ liệu duy nhất ở bản đầu: Garmin Connect (Cirqa và Fenix).
- Web, mobile-first, tối ưu cho iPhone 16 Pro (402×874 pt) và 15 Pro Max (430×932 pt), cài được
  lên màn hình chính dạng PWA.
- Kiến trúc phải cho phép đóng gói lên App Store và mở cho người ngoài sau này mà không viết lại.
- Dữ liệu sức khoẻ là dữ liệu nhạy cảm: mã hoá token Garmin, phân quyền theo từng thành viên.
- Không phải thiết bị y tế: mọi khuyến nghị là gợi ý lối sống, có dòng miễn trừ.

**Non-goals (bản gia đình).**
- Chưa hỗ trợ Apple Watch, Oura, Whoop hay nguồn khác.
- Chưa thanh toán, gói thuê bao, onboarding công khai.
- Chưa có app native; chưa ghi workout ngược lại vào Garmin.
- Không chẩn đoán bệnh, không cảnh báo y khoa.

**Acceptance criteria.**
1. Worker tự đồng bộ mỗi 4 giờ; nút "Đồng bộ ngay" đưa dữ liệu mới nhất lên màn hình trong dưới
   60 giây; dữ liệu đêm qua có trong tin sáng ≥ 95% số ngày trong 30 ngày liên tục.
7. Người dùng A không đọc được bất kỳ dòng dữ liệu, hội thoại hay ghi nhớ AI nào của người dùng B,
   kể cả khi gọi thẳng API; có test tự động chứng minh.
8. Admin xem được dữ liệu của bất kỳ thành viên nào ở chế độ chỉ đọc; tài khoản `member` thì
   không.
9. Trợ lý AI trả lời câu hỏi về sức khoẻ cá nhân có dẫn số liệu thật của đúng người hỏi.
2. Ba điểm số tính được cho cả Cirqa lẫn Fenix bằng cùng một công thức.
3. Tin Telegram buổi sáng đến đúng giờ từng người đặt, nội dung khớp với màn hình Hôm nay.
4. Ghi nhật ký hằng ngày xong trong dưới 30 giây.
5. Sau 30 ngày có ít nhất một nhận định tương quan cá nhân (ví dụ rượu bia ↔ HRV).
6. Lighthouse PWA cài được, màn hình Hôm nay tải dưới 2 giây trên 4G.

## 2. Bằng chứng đã kiểm tra (14/11/2026)

- Thư mục dự án trống (chỉ có `.agentkit`), chưa là git repo. Máy có Node 22.20, Python 3.13,
  Docker 27.3.
- **Garmin Connect Developer Program mở lại ngày 21/10/2026** với ba gói:
  - *Personal*: cá nhân lấy dữ liệu của chính mình, API key tạo từ tài khoản Garmin Connect,
    Health + Activity + Women's Health, **chỉ pull**.
  - *Starter*: cho tổ chức/nhà phát triển làm app có người dùng, **chỉ push**, không có dữ liệu
    lịch sử, giới hạn khoảng 1.000 người dùng (theo báo chí), được mô tả là miễn phí.
  - *Enterprise*: push hoặc pull, có lịch sử ≥ 1 tháng, tính phí theo MAU từ 01/04/2027.
- **Thư viện không chính thức** (`python-garminconnect`): `garth` hỏng từ 03/2026 và đã ngừng bảo
  trì; `python-garminconnect` ≥ 0.3.x tự viết lại đăng nhập (giả lập TLS của app Android), đang
  chạy được nhưng từng gãy nhiều tháng, hay gặp 429 và lỗi MFA.
- Garmin Cirqa: vòng đeo không màn hình, có HRV Status, giai đoạn ngủ, Sleep Score, nhịp thở,
  phát hiện ngủ trưa — dữ liệu nằm trong Garmin Connect, không cần Connect+.
- Whoop không công bố công thức. Đầu vào đã biết: HRV (nặng nhất), nhịp tim nghỉ, nhịp thở,
  giấc ngủ, nhiệt độ da, SpO2; Strain thang 0–21 dựa trên thời gian trong vùng nhịp tim.

**Lỗ hổng bằng chứng (giải quyết ở Giai đoạn 0).**
- Gói Personal trả những trường nào cho Cirqa so với Fenix, có HRV từng đêm và nhịp tim trong
  ngày hay không, giới hạn tần suất gọi, có lấy được lịch sử không.
- Mỗi thành viên tự tạo key Personal trên tài khoản của mình có đúng điều khoản không (trang
  Garmin không nói rõ).

## 3. Phương án lấy dữ liệu Garmin

| | A. API chính thức gói Personal | B. Thư viện không chính thức | C. Xin gói Starter ngay |
|---|---|---|---|
| Cách làm | Mỗi người đăng nhập Garmin, tạo API key, dán vào app; worker pull mỗi 4 giờ và khi bấm "Đồng bộ ngay" | Lưu email/mật khẩu Garmin, sidecar Python `python-garminconnect` đăng nhập hộ | Đăng ký app, OAuth, Garmin đẩy webhook |
| Giả định gánh nặng nhất | Personal trả đủ HRV/ngủ/nhịp tim cho cả Cirqa | Garmin không đổi SSO nữa | Garmin duyệt một dự án gia đình |
| Hỏng trước tiên khi | Thiếu trường dữ liệu hoặc rate limit quá thấp | Garmin đổi đăng nhập (đã xảy ra 03/2026) hoặc khoá tài khoản | Bị từ chối (đã có LLC bị từ chối năm 2026) |
| Trường hợp xấu nhất | Phải bổ sung B cho vài chỉ số | Mất dữ liệu nhiều tuần, phải giữ mật khẩu Garmin của cả nhà | Chờ nhiều tuần, không có lịch sử |
| Chi phí bỏ | Thấp | Thấp | Trung bình |

**Khuyến nghị: A, với lớp adapter `GarminSource` để B làm dự phòng và C là đường nâng cấp khi mở
công khai.** B vẫn hợp lệ cho một việc duy nhất: nạp lịch sử cũ một lần nếu A không cho.

**Better approaches.** Ý ngầm định "lấy từ Garmin Connect" thường dẫn tới thư viện không chính
thức. Từ 21/10/2026 đã có đường chính thức cho cá nhân: không phải lưu mật khẩu Garmin của người
nhà, không vi phạm điều khoản, không phụ thuộc việc giả lập app Android. Chi phí chuyển: một tuần
spike để xác nhận phạm vi dữ liệu.

## 4. Chức năng

### 4.1 Ba điểm số cốt lõi (tự tính từ dữ liệu thô, giống nhau cho Cirqa và Fenix)

- **Hồi phục 0–100%** (xanh ≥ 67, vàng 34–66, đỏ ≤ 33). Đầu vào: HRV đêm so với nền 28 ngày
  (trọng số lớn nhất), nhịp tim nghỉ so với nền, hiệu suất ngủ, nhịp thở lệch nền. Dùng z-score cá
  nhân nên cần 7–14 ngày hiệu chỉnh; trong thời gian đó hiển thị "Đang học cơ thể bạn (5/14 ngày)".
- **Giấc ngủ 0–100%** = thời gian ngủ thực / nhu cầu ngủ. Nhu cầu = nền cá nhân + bù strain hôm
  qua + nợ ngủ − ngủ trưa. Kèm giai đoạn ngủ, độ đều giờ ngủ, hiệu quả ngủ.
- **Strain 0–21** thang log từ thời gian trong 5 vùng nhịp tim (kiểu TRIMP) cả ngày lẫn từng
  hoạt động. Kèm **Strain mục tiêu** theo mức hồi phục sáng nay.

Chỉ số của Garmin (Body Battery, Stress, Training Readiness nếu có) hiển thị phụ để đối chiếu,
không làm đầu vào bắt buộc vì Cirqa và Fenix không có cùng bộ chỉ số.

### 4.2 Các nhóm chức năng

1. **Hôm nay**: ba vòng điểm, khuyến nghị trong ngày, strain mục tiêu, giờ nên đi ngủ, nút ghi
   nhật ký.
2. **Giấc ngủ**: biểu đồ giai đoạn, nhu cầu và nợ ngủ, độ đều, xu hướng 7/30/90 ngày.
3. **Strain & hoạt động**: danh sách hoạt động từ Garmin, strain từng buổi, vùng nhịp tim, tải
   luyện tập cấp tính/mãn tính (7 ngày so với 28 ngày).
4. **Hồi phục & xu hướng**: HRV, nhịp nghỉ, nhịp thở, SpO2, nhiệt độ da (nếu thiết bị có), cảnh báo
   lệch nền nhiều ngày.
5. **Nhật ký**: bật/tắt nhanh các thói quen (rượu bia, cà phê sau 14:00, ăn muộn sau 21:00, xông
   hơi, thiền, màn hình trước ngủ, thực phẩm bổ sung, ốm/mệt), thang 1–5 cho năng lượng, tâm
   trạng, đau cơ. Mỗi người tự chọn mục theo dõi.
6. **Tác động thói quen**: sau ≥ 5 lần có và ≥ 5 lần không, hiện mức chênh lệch Hồi phục/HRV/ngủ
   của từng thói quen.
7. **Khuyến nghị tập luyện**: theo vùng hồi phục, tải 7/28 ngày và lịch sử môn tập; ví dụ "Chạy
   nhẹ Zone 2 45 phút, strain mục tiêu 10–12" hoặc "Nghỉ chủ động: đi bộ 30 phút + giãn cơ".
8. **Telegram**: tin sáng, nhắc đi ngủ, nhắc ghi nhật ký, tổng kết tuần Chủ nhật; ghi nhật ký
   nhanh bằng nút bấm ngay trong chat.
9. **Gia đình**: bảng tổng quan các thành viên, quyền xem do từng người tự bật.
10. **Trợ lý AI cá nhân**: mỗi người một trợ lý riêng, xem mục 4.3.

### 4.3 Khuyến nghị chi tiết và trợ lý AI cá nhân

**Khuyến nghị chi tiết mỗi ngày.** Điểm số và ngưỡng do công thức cố định tính; trợ lý AI dùng các
con số đó cùng lịch sử cá nhân để viết khuyến nghị có lý do kèm theo. Mỗi bản gồm sáu phần:

| Phần | Ví dụ |
|---|---|
| Tập luyện | "Chạy nhẹ 45 phút, giữ nhịp tim 128–141 nhịp/phút, strain mục tiêu 12–14. Vì hồi phục 72% và tải 7 ngày đang thấp hơn tải 28 ngày 18%." |
| Giấc ngủ | "Lên giường trước 22:45 để đủ 7g45p. Ba đêm gần đây bạn ngủ trễ trung bình 38 phút so với thường lệ." |
| Hồi phục | "HRV giảm 3 ngày liên tiếp (58 → 49 ms). Hôm nay ưu tiên giãn cơ 15 phút, không tập cường độ cao." |
| Dinh dưỡng, nước | "Uống thêm khoảng 600 ml nước sau buổi chạy; ngừng cà phê sau 14:00." |
| Căng thẳng | "Stress trung bình buổi chiều là 61, cao hơn thường lệ. Thử thở chậm 5 phút lúc 15:00." |
| Thói quen | "Hai lần gần nhất uống bia, HRV sáng hôm sau giảm 9 ms." |

**Trợ lý AI riêng từng người.**
- Mỗi tài khoản có hồ sơ trợ lý riêng (`agent_profiles`: mục tiêu, bệnh nền, chấn thương, thuốc
  đang dùng, cách xưng hô), lịch sử hội thoại riêng (`conversations`, `messages`) và ghi nhớ dài
  hạn riêng (`agent_memories`, ví dụ "đau gối trái từ 08/2026", "mục tiêu chạy 21 km tháng
  03/2027").
- Trợ lý không nhận dữ liệu dán sẵn mà gọi công cụ để đọc: `get_daily_summary`, `get_sleep`,
  `get_activities`, `get_trend`, `get_journal`, `get_habit_impact`, `get_today_recommendation`,
  `save_memory`, `log_journal`. Mã người dùng do máy chủ gắn từ phiên đăng nhập, mô hình không
  truyền được mã người khác.
- Trò chuyện ở tab "Trợ lý" trong app và trong chat riêng với bot Telegram.
- Chủ động: bản khuyến nghị sáng, tổng kết tuần, cảnh báo khi chỉ số lệch nền nhiều ngày.
- Giới hạn: không chẩn đoán, không kê thuốc; gặp dấu hiệu đáng lo (nhịp nghỉ tăng kéo dài, SpO2
  thấp bất thường) thì khuyên đi khám.

### 4.4 Tài khoản, tách biệt dữ liệu, quyền Admin

> Đã thay bởi [báo cáo 06/12/2026](./brainstorm-261206-1256-self-signup-and-family-roles.md): tự
> đăng ký, Admin chỉ quản lý tài khoản, chủ gia đình xem dữ liệu thành viên.

- Mỗi thành viên một tài khoản đăng nhập riêng, một kết nối Garmin riêng, một liên kết Telegram
  riêng.
- Mọi bảng dữ liệu có cột `user_id`. Tách biệt được ép ở tầng cơ sở dữ liệu bằng Row-Level
  Security của PostgreSQL, không chỉ dựa vào code ứng dụng.
- Vai trò: `member` chỉ thấy dữ liệu của mình; `admin` có thêm chế độ **Audit**.
- Chế độ Audit: Admin chọn thành viên và xem dữ liệu của họ ở chế độ chỉ đọc, gồm số liệu sức
  khoẻ, nhật ký, hội thoại và ghi nhớ của trợ lý AI. Admin không nhắn thay thành viên và không sửa
  được ghi nhớ. Không ghi nhật ký
  các lần xem (người dùng quyết định ngày 14/11/2026).
- Admin còn quản lý tài khoản, xem trạng thái đồng bộ và lỗi của từng người.

### 4.5 Đồng bộ

- Tự động 6 lần mỗi ngày: 02:00, 06:00, 10:00, 14:00, 18:00, 22:00 (giờ Việt Nam).
- Nút **Đồng bộ ngay** trên màn hình Hôm nay, kèm dòng "Cập nhật lúc 14:02". Giãn cách tối thiểu
  5 phút mỗi người để không chạm giới hạn của Garmin.
- Thêm một lần đồng bộ lúc 06:15 để tin sáng mặc định gửi lúc 06:30 có dữ liệu đêm qua. Ai đặt
  giờ tin sáng khác thì lần đồng bộ này chạy trước giờ đó 15 phút.
- Mỗi lần chạy ghi vào `sync_runs` (bắt đầu, kết thúc, số bản ghi, lỗi); sau đồng bộ tính lại
  điểm số của các ngày có thay đổi.

### 4.6 Danh mục dữ liệu (hợp của Whoop, Bevel, Garmin Connect+)

Nguồn: **G** = đồng bộ từ Garmin, **T** = app tự tính, **N** = người dùng nhập. Trường nguồn G chỉ
có khi thiết bị đo được và gói API trả về; Giai đoạn 0 lập bảng xác nhận cho Cirqa và Fenix.
Trường thiếu trên một thiết bị hiển thị "Thiết bị không hỗ trợ", không bị ẩn.

| Nhóm | Trường | Nguồn |
|---|---|---|
| Giấc ngủ | Giờ ngủ, giờ dậy, tổng thời gian, giai đoạn nông/sâu/REM/thức, số lần thức, độ trằn trọc, ngủ trưa, Sleep Score, nhịp thở, SpO2, HRV và nhịp tim khi ngủ, thay đổi nhiệt độ da | G |
| Giấc ngủ | Nhu cầu ngủ, nợ ngủ, hiệu suất, hiệu quả, độ đều, độ khớp nhịp sinh học, giờ ngủ khuyến nghị | T |
| Hồi phục | HRV đêm, HRV nền 7 ngày, HRV Status, nhịp tim nghỉ, Body Battery (cao, thấp, nạp, tiêu), Training Readiness, thời gian hồi phục | G |
| Hồi phục | Điểm Hồi phục 0–100, nền cá nhân 28 ngày, cảnh báo lệch nền | T |
| Strain, tải | Nhịp tim trong ngày, thời gian theo vùng nhịp tim, phút vận động cường độ, tải cấp tính, Training Status, tải theo nhóm hiếu khí/kỵ khí | G |
| Strain, tải | Strain ngày và từng buổi 0–21, strain mục tiêu, tỷ lệ tải 7/28 ngày, tải cơ bắp buổi tập sức mạnh | T |
| Hoạt động | Loại, thời lượng, quãng đường, tốc độ, nhịp tim, công suất, guồng chân, độ cao, lap, đường GPS, Training Effect, calo, bài tập sức mạnh (bài, hiệp, số lần, mức tạ) | G |
| Stress, năng lượng | Stress cả ngày, thời gian theo mức stress | G |
| Stress, năng lượng | Biểu đồ năng lượng trong ngày, khung giờ tập trung tốt | T |
| Thể lực | VO2 max, tuổi thể lực, Endurance Score, Hill Score, ngưỡng lactate, dự đoán thành tích, thích nghi nhiệt và độ cao | G |
| Thể lực | Tuổi sinh học và tốc độ lão hoá ước tính từ xu hướng dài hạn | T |
| Sinh hoạt | Bước chân, tầng leo, quãng đường, calo hoạt động và nghỉ, thời gian ít vận động | G |
| Cơ thể | Cân nặng, mỡ, cơ, nước, BMI (cân Garmin Index nếu có) | G, N |
| Cơ thể | Huyết áp, đường huyết, kết quả xét nghiệm máu | N |
| Dinh dưỡng | Lượng nước | G, N |
| Dinh dưỡng | Bữa ăn, calo, đạm, tinh bột, béo, cà phê, rượu bia, thực phẩm bổ sung | N |
| Sức khoẻ phụ nữ | Chu kỳ, giai đoạn, triệu chứng, thai kỳ | G, N |
| Nhật ký | Thói quen bật/tắt, năng lượng, tâm trạng, đau cơ, ốm, ghi chú tự do | N |
| Thiết bị | Mẫu thiết bị, pin, lần đồng bộ cuối, thời gian đeo | G |

Không đưa vào: điện tâm đồ và cảnh báo rung nhĩ (chức năng thiết bị y tế), theo dõi trực tiếp
LiveTrack, bản đồ và giáo án trả phí của Connect+ (không phải dữ liệu sức khoẻ).

## 5. Giao diện

Thanh điều hướng đáy 5 mục: **Hôm nay · Chỉ số · Trợ lý · Nhật ký · Tôi**. "Chỉ số" gom Giấc
ngủ, Strain, Hồi phục, Stress, Thể lực; "Tôi" chứa Gia đình, Cài đặt, kết nối Garmin và Telegram. Nền tối mặc
định, ba màu ngữ nghĩa cho hồi phục (xanh/vàng/đỏ), xanh dương cho strain, tím cho giấc ngủ.
Tôn trọng safe-area của Dynamic Island và thanh home. Số liệu định dạng Việt Nam: `7g12p`,
`58 ms`, `14/11/2026`.

Màn hình Hôm nay từ trên xuống: chọn ngày và thành viên → ba vòng điểm → thẻ khuyến nghị →
thẻ "Chỉ số chính" (HRV, nhịp nghỉ, nhịp thở, Body Battery) → hoạt động trong ngày → nút "Ghi
nhật ký hôm nay".

## 6. Công nghệ đề xuất

| Lớp | Lựa chọn | Lý do |
|---|---|---|
| Web | Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, PWA | Một codebase cho UI và API, cài được lên iPhone |
| Biểu đồ | Recharts cho xu hướng, SVG tự vẽ cho vòng điểm và hypnogram | Vòng điểm cần kiểm soát từng pixel |
| CSDL | PostgreSQL + Drizzle ORM | Dữ liệu chuỗi thời gian vừa phải, JSONB giữ payload thô |
| Xác thực | Better Auth (email + passkey), vai trò chủ hộ/thành viên | Sẵn sàng đa hộ gia đình sau này |
| Đồng bộ | Worker Node riêng + pg-boss (hàng đợi trên Postgres) | Không cần thêm Redis |
| Điểm số | Gói TypeScript thuần `packages/scoring`, có unit test | Dùng lại được cho app native |
| Telegram | grammY, long polling ở bản gia đình, webhook khi lên AWS | Nút bấm inline cho nhật ký |
| AI | Claude API với tool use, mỗi người một trợ lý (hồ sơ, hội thoại, ghi nhớ riêng); công thức cố định tính điểm và ngưỡng | Con số ổn định, lời khuyên chi tiết và cá nhân hoá |
| Tách biệt | Row-Level Security của PostgreSQL theo `user_id`, vai trò `admin` được đọc mọi dòng | Lỗi code ứng dụng không làm lộ dữ liệu người khác |
| Triển khai | Docker Compose trên Mac mini; sau này AWS ECS | Container không giữ trạng thái, cấu hình qua biến môi trường, để chuyển sang ECS + RDS + Secrets Manager không phải sửa code |
| App Store | Capacitor bọc web app, thêm push và HealthKit | Rẻ nhất; chuyển Expo nếu Apple chê app bọc web |

Cấu trúc monorepo: `apps/web`, `apps/worker`, `packages/scoring`, `packages/garmin`,
`packages/db`.

Mô hình dữ liệu chính: `households`, `users`, `garmin_connections` (token mã hoá),
`raw_payloads` (JSONB, để tính lại khi đổi công thức), `daily_metrics`, `sleeps`, `activities`,
`hr_samples`, `scores` (kèm `algo_version`), `journal_entries`, `journal_items`,
`recommendations`, `notification_prefs`.

## 7. Lộ trình

| Giai đoạn | Thời lượng | Kết quả |
|---|---|---|
| 0. Spike dữ liệu | 1 tuần | Key Personal cho 1 Cirqa + 1 Fenix, kéo 30 ngày, bảng "trường nào có trên thiết bị nào", chốt A hay A+B |
| 1. Nền tảng + Hôm nay | 3 tuần | Tài khoản riêng, RLS, vai trò Admin, đồng bộ 4 giờ + nút Đồng bộ ngay, lưu thô, ba điểm số bản 1, màn hình Hôm nay, PWA |
| 2. Chi tiết + xu hướng | 3 tuần | Màn Giấc ngủ, Strain, Hồi phục, Stress, Thể lực; toàn bộ trường nguồn G; xu hướng 7/30/90 ngày |
| 3. Nhật ký + Telegram | 2 tuần | Nhật ký, nhập tay cơ thể và dinh dưỡng, bot Telegram (tin sáng, nhắc ngủ, nhắc nhật ký) |
| 4. Trợ lý AI + khuyến nghị chi tiết | 3 tuần | Trợ lý riêng từng người trong app và Telegram, khuyến nghị sáu phần, ghi nhớ dài hạn, tác động thói quen, tổng kết tuần |
| 5. Gia đình + Audit | 2 tuần | Bảng gia đình, quyền chia sẻ, chế độ Audit chỉ đọc cho Admin, tuổi sinh học |
| 6. Mở rộng | theo nhu cầu | Gói Starter (OAuth + webhook), đa hộ, chính sách dữ liệu cá nhân, Capacitor, TestFlight, App Store |

Giai đoạn 1–5 khoảng 13–14 tuần làm bán thời gian. Mỗi giai đoạn kết thúc bằng thứ cả nhà dùng
được.

## 8. Những phần cần chuẩn bị ngoài code

- Mỗi thành viên: tài khoản Garmin Connect riêng, tự tạo API key Personal, tài khoản Telegram.
- Bot Telegram tạo qua @BotFather; tên miền và HTTPS (Cloudflare Tunnel nếu chạy tại nhà).
- Sao lưu Postgres hằng đêm ra ổ ngoài hoặc S3.
- Khi mở công khai: đơn xin gói Starter dưới tên tổ chức, tài khoản Apple Developer (99 USD/năm),
  chính sách quyền riêng tư và cơ chế đồng ý theo luật bảo vệ dữ liệu cá nhân Việt Nam (dữ liệu sức
  khoẻ thuộc nhóm nhạy cảm), miễn trừ y tế, quy trình xoá dữ liệu.

## 9. Rủi ro

- Gói Personal thiếu dữ liệu chi tiết → Giai đoạn 0 trả lời trước khi viết app; dự phòng B.
- Điểm số tự tính lệch cảm nhận → lưu payload thô và `algo_version` để tính lại toàn bộ lịch sử.
- Cirqa và Fenix khác bộ cảm biến → công thức chỉ dựa vào phần chung, chỉ số riêng là phụ.
- Apple từ chối app bọc web → thêm HealthKit, push, widget trước khi nộp; phương án Expo.
- Starter chỉ push và không có lịch sử → người dùng mới ngoài gia đình bắt đầu từ ngày kết nối.

## 10. Quyết định chờ người dùng

1. Đã chốt 14/11/2026: đường lấy dữ liệu là A (API chính thức gói Personal), B làm dự phòng.
2. Đã chốt 14/11/2026: bản gia đình chạy Docker trên Mac mini hoặc máy local; sau này đưa lên
   AWS ECS.
3. Đã chốt 14/11/2026: công thức cố định tính điểm, trợ lý AI riêng từng người viết khuyến nghị
   chi tiết và trò chuyện; đồng bộ mỗi 4 giờ kèm nút Đồng bộ ngay; danh mục dữ liệu là hợp của
   Whoop, Bevel, Connect+.
4. Đã chốt 14/11/2026: chế độ Audit của Admin bao gồm cả số liệu sức khoẻ lẫn nội dung trò chuyện
   với trợ lý AI của thành viên.
5. Đã chốt 14/11/2026: thêm lần đồng bộ trước tin sáng, khoảng 06:15–06:30.

## Nguồn

- https://developer.garmin.com/gc-developer-program/overview
- https://openwearables.io/blog/garmin-connect-developer-program-reopened
- https://the5krunner.com/2026/09/14/garmin-developer-api-access-paused/
- https://github.com/matin/garth/discussions/222
- https://github.com/cyberjunky/python-garminconnect/issues/332
- https://github.com/cyberjunky/python-garminconnect/issues/439
- https://www.dcrainmaker.com/2026/07/garmin-cirqa-everything-you-need-to-know.html
- https://developer.whoop.com/docs/whoop-101
