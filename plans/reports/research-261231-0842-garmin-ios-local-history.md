# Lấy dữ liệu Garmin trên iOS và kho lịch sử cá nhân đọc nhanh

Ngày kiểm tra mọi nguồn ngoài: 31/12/2026. Phạm vi: nghiên cứu, không sửa mã.

## 1. Kết luận

1. **Không đọc được dữ liệu từ app Garmin Connect trên iPhone.** Sandbox của iOS chặn app này đọc tệp của app khác. App Groups chỉ chia sẻ giữa các app cùng một nhóm phát triển (cùng Team ID) [1][2].
2. **Apple Health chỉ là nguồn phụ.** Garmin Connect ghi một phần dữ liệu sang đó, lịch sử chỉ lùi tối đa 2 tuần tính từ lúc bật, và chỉ ghi khi app Garmin Connect đang mở [3].
3. **Kho lịch sử của bạn chính là Postgres đang có.** Màn hình đọc từ cơ sở dữ liệu, không gọi Garmin lúc xem; giới hạn tần suất của Garmin chỉ ảnh hưởng lúc đồng bộ. Thứ đang thiếu là:
   - lịch sử mới nạp 28 ngày;
   - API xu hướng chỉ có 7, 30, 90 ngày;
   - app chưa có bộ nhớ đệm trên máy.
4. **Khuyến nghị: phương án A.** Server giữ bản đầy đủ (nạp lịch sử một lần, sau đó lấy phần thay đổi), API gộp theo tuần/tháng/năm, iPhone giữ bản đệm SQLite, HealthKit chỉ bổ sung chỗ Garmin thiếu.
5. **Rủi ro lớn nhất không nằm ở kỹ thuật.** Personal API cấm dùng thương mại và không dành cho ứng dụng phục vụ nhiều người dùng [4]. Đưa app iOS lên App Store cho người ngoài thì không được dùng nguồn này.

## 2. Trả lời từng câu hỏi

### 2.1 App khác có đọc được kho cục bộ của Garmin Connect không?

Không. Apple viết: "Sandboxing is designed to prevent apps from gathering or modifying information stored by other apps" [1]. App Groups không mở được đường này vì app của Garmin thuộc nhóm phát triển khác [2].

### 2.2 Garmin Connect có lưu dữ liệu trên iPhone không, hay luôn lên server?

- Đồng hồ lưu dữ liệu cho đến khi đồng bộ. App Garmin Connect chuyển dữ liệu lên tài khoản trên server Garmin, và đó là bản mà API của ta đọc.
- **Chưa xác minh từ tài liệu chính thức:** app lưu đệm bao nhiêu trên máy. Chỉ có bài diễn đàn người dùng: đồng bộ cần mạng, khi ngoại tuyến chỉ xem được rất ít [5]. Dù app có đệm, ta cũng không đọc được (mục 2.1).
- Không tìm thấy API cục bộ công khai nào của Garmin Connect để app khác gọi.

### 2.3 Garmin Connect ghi gì sang Apple Health?

Theo trang hỗ trợ Garmin [3]. Trang chặn tải trực tiếp (HTTP 403), nên nội dung lấy qua trích đoạn của công cụ tìm kiếm. Cần mở trang và đối chiếu trên máy thật.

| Có trong danh sách | Không thấy trong danh sách (suy ra là không ghi) |
|---|---|
| Bước, quãng đường đi/chạy, tầng, năng lượng hoạt động và nghỉ | HRV |
| Cân nặng, % mỡ, BMI | Body Battery, stress |
| Nhịp tim cả ngày (buổi tập chỉ có cao nhất và thấp nhất) | SpO2, nhịp thở |
| Phân tích giấc ngủ (mức chi tiết giai đoạn: chưa xác minh) | VO2max, Training Readiness, tải tập |
| Nước, buổi tập (không có đường GPS) | Phút cường độ, điểm ngủ |

- **Lịch sử:** khi bật chia sẻ, chỉ nhập lùi tối đa 2 tuần [3].
- **Điều kiện:** Garmin Connect phải đang mở ở tiền cảnh thì mới chuyển dữ liệu [3].
- **Hệ quả:** thiếu HRV, nên HealthKit không đủ để tính Hồi phục theo công thức hiện tại nếu chỉ có đồng hồ Garmin.

### 2.4 Garmin Health SDK, Connect Mobile SDK, Connect IQ

| Đường | Làm được gì | Cản trở |
|---|---|---|
| Health SDK Standard | Nói chuyện trực tiếp với đồng hồ qua BLE, có dữ liệu cả ngày và giấc ngủ, không cần server Garmin, tự lưu trữ [6] | **Không tương thích với Garmin Connect** (người dùng phải bỏ app Garmin Connect cho thiết bị đó). Thương mại cần phí giấy phép hoặc số thiết bị tối thiểu, giá không công bố [6] |
| Health SDK Companion | Chạy song song Garmin Connect, có luồng thời gian thực [6] | Lịch sử cả ngày vẫn phải lấy từ Health API trên cloud [6], nên không giải quyết được bài toán lịch sử |
| Connect IQ Mobile SDK [7] | App iPhone trao đổi tin nhắn với app Connect IQ tự viết trên đồng hồ | Phải viết thêm app Monkey C. Không phải đường lấy lịch sử của Garmin Connect. Phạm vi dữ liệu đồng hồ cho phép đọc: chưa xác minh |

Không đường nào trong ba đường này đáng làm cho một dự án gia đình.

### 2.5 HealthKit: cơ chế và chính sách

- **Lưu trên máy:** kho HealthKit nằm cục bộ, bị mã hoá khi khoá máy, nên đọc nền có thể thất bại lúc đó [8].
- **Đồng bộ phần thay đổi:** `HKAnchoredObjectQuery` trả mẫu mới và mẫu bị xoá kể từ một mốc neo [9].
- **Giao nền:** cần entitlement; hệ thống đánh thức tối đa một lần mỗi chu kỳ, một số loại chỉ theo giờ; app không phản hồi 3 lần thì bị ngừng gửi [10]. Không coi đây là lịch chắc chắn.
- **Quyền đọc bị che:** app không biết người dùng có từ chối hay không, chỉ thấy không có dữ liệu [8][11]. Người dùng còn có thể chỉ cấp một cửa sổ lịch sử gần đây [11]. Giao diện không được hiểu "trống" là "không có".
- **Chính sách:**
  - 5.1.2(i): phải nói rõ và xin đồng ý tường minh trước khi chia sẻ dữ liệu cá nhân cho bên thứ ba, "including with third-party AI" [12].
  - 5.1.2(vi): dữ liệu HealthKit không được dùng cho quảng cáo hay khai thác dữ liệu [12].
  - 5.1.3(ii): không được ghi dữ liệu sai vào HealthKit, không được lưu thông tin sức khoẻ cá nhân trong iCloud [12].
  - Tài liệu HealthKit: dù có đồng ý, chỉ được chia sẻ cho bên thứ ba "if they also provide a health or fitness service to the user" [8].
- **Chưa rõ:** nhà cung cấp LLM tổng quát (khoá của chủ dự án hoặc khoá người dùng tự nhập) có thoả câu trên không. Đề xuất: phiên bản iOS đầu **không gửi dữ liệu có nguồn HealthKit cho LLM**.

**Thư viện Expo** (số liệu từ npm registry ngày 31/12/2026):

| Gói | Phiên bản, lần sửa | Tải/tuần | Đánh giá |
|---|---|---|---|
| `@kingstinct/react-native-healthkit` [13] | 16.2.0, 10/2026, MIT | ~577.000 | **Chọn.** Có config plugin, giao nền, truy vấn neo. Cần `react-native-nitro-modules` và dev client (không chạy trong Expo Go). Nhảy phiên bản lớn nhiều, nên ghim phiên bản |
| `react-native-health` | 1.19.0, 10/2024 | ~54.000 | Loại: hơn 2 năm không phát hành |

**Lưu trên máy:** `expo-sqlite` có tuỳ chọn SQLCipher qua config plugin, cũng cần dev build [14]. Khoá mã hoá để trong Keychain (`expo-secure-store`). Đặt tệp đệm trong thư mục Caches để iCloud không sao lưu; iOS có thể xoá thư mục này, chấp nhận được vì đây chỉ là bản đệm. Việc đặt tệp SQLCipher vào đó cần thử trên máy thật (chưa xác minh).

### 2.6 Xuất toàn bộ dữ liệu Garmin (GDPR)

- Yêu cầu tại trang quản lý dữ liệu tài khoản Garmin; liên kết tải gửi qua email, thường khoảng 48 giờ, có thể tới 30 ngày [15].
- Gói có tệp FIT của hoạt động và thư mục wellness (`DI-Connect-Wellness`). **Định dạng và độ đủ của JSON giấc ngủ/wellness chưa xác minh** (chỉ có bài diễn đàn cũ).
- **Không khuyến nghị làm trước.** Cần thêm một bộ phân tích định dạng không có hợp đồng, trong khi API đã cho lịch sử ít nhất 2 năm (spike 14/11/2026, `garmin-field-matrix.md`). Chỉ cân nhắc khi cần dữ liệu cũ hơn mức API trả, hoặc khi key bị chặn.

### 2.7 Health API (đẩy) và Personal API (kéo)

| | Personal | Starter | Enterprise |
|---|---|---|---|
| Cách lấy | Chỉ kéo | Chỉ đẩy | Đẩy hoặc ping/pull |
| Lịch sử | Có (spike đo được) | Không | Từ 1 tháng trở lên |
| Điều kiện | Tài khoản cá nhân, phi thương mại [4] | Đăng ký doanh nghiệp | Thoả thuận riêng, có phí |

Nguồn [16]. Đổi sang đẩy không làm đọc nhanh hơn, vì màn hình vốn đọc từ Postgres; nó chỉ làm dữ liệu mới về sớm hơn. Giữ Personal cho gia đình, đúng quyết định đã chốt. Người ngoài: Starter không có lịch sử, nên người mới bắt đầu từ ngày kết nối.

Giới hạn tần suất Personal API: có, nhưng Garmin không công bố con số, và có thể thay đổi [4].

## 3. Hiện trạng trong mã

| Hạng mục | Đã có | Thiếu |
|---|---|---|
| Bản thô và bảng chuẩn hoá | `raw_payloads` và các bảng theo ngày, chống trùng, có `source` và `updated_at` | `source` mới nhận `garmin` |
| Nạp lịch sử | `runHistoryBackfill`: khúc 7 ngày, có điểm dừng, xử lý 429 | Cố định `HISTORY_BACKFILL_DAYS = 28`; đã `done` thì không nạp thêm được |
| Delta hằng ngày | 6 mốc, cửa sổ `SYNC_WINDOW_DAYS = 3`, giãn cách 2 giây | **Không thấy cơ chế lấp lỗ:** worker ngừng quá 3 ngày thì các ngày đó không tự được kéo lại |
| Tính lại điểm theo lịch sử | `changed-days.ts`, `history-recompute` | Ngày đã đổi không được lưu lại cho client |
| Đọc theo ngày | `/api/today`, `/api/metrics/:screen?date=`, `/api/scores/:date` | |
| Xu hướng | `/api/metrics/trend` với `range` 7, 30, 90 | 365 ngày, nhiều năm, gộp tuần/tháng |
| Hoạt động | `/api/activities/:id` và danh sách của ngày hôm nay | Danh sách và tổng theo khoảng (tuần, tháng, năm) |
| Tổng hợp tuần | `weekly_summaries` là chữ tin nhắn dựng sẵn | Không phải rollup số |
| Đệm phía client | Service worker không đệm `/api/*` (cố ý, vì dữ liệu nhạy cảm) | Cursor, delta, SQLite |

Truy vấn theo năm **chưa phục vụ được**: xu hướng 1 năm hoặc toàn bộ; trung bình/tổng theo tuần, tháng, năm; so sánh cùng kỳ; tổng buổi tập theo khoảng; mọi ngày trước cửa sổ 28 ngày lúc kết nối (chưa có dữ liệu).

## 4. Ba phương án

| Tiêu chí | **A. Server giữ bản chính, máy đệm SQLite, HealthKit bổ sung** | B. Máy làm chính, lấy từ HealthKit | C. Health SDK Standard, đọc thẳng đồng hồ |
|---|---|---|---|
| Đủ dữ liệu | Cao nhất | Thấp: không HRV, Body Battery, stress | Cao, tính từ lúc dùng |
| Lịch sử cũ | Ít nhất 2 năm qua API | Tối đa 2 tuần lúc bật | Không lấy được lịch sử cũ từ cloud |
| Tốc độ đọc | Nhanh; ngoại tuyến đọc được | Nhanh nhất | Nhanh |
| Độ phức tạp | Vừa, dùng lại gần hết mã | Vừa, thêm luồng đẩy và tính điểm từ nguồn khác | Rất cao |
| Chi phí | Không thêm | Không thêm | Phí giấy phép, không công bố |
| Chính sách | Personal API chỉ phi thương mại | Ràng buộc 5.1.2, 5.1.3 | Phải được Garmin duyệt |
| Điều kiện hỏng đầu tiên | Garmin siết hoặc chặn key Personal, hoặc app phát hành cho người ngoài | Người dùng hỏi HRV hay dữ liệu cũ hơn 2 tuần | Người dùng muốn giữ app Garmin Connect |
| Xếp hạng | **1** | 2 (phương án dự phòng khi mất nguồn Garmin) | 3 (không làm) |

## 5. Kiến trúc đề xuất (phương án A)

```
Đồng hồ -> Garmin Connect -> Garmin cloud --(kéo: nạp một lần + delta)--> Postgres
                 |                                                          |
                 v (một phần)                                               v  API: khoảng + gộp, delta theo ngày
           Apple Health --(truy vấn neo, chỉ bổ sung)--> app iOS <-----> SQLite đệm (mã hoá)
```

### 5.1 Server

1. **Nạp dài hạn.** Mở rộng cửa sổ lùi từ 28 ngày ra 2 năm (hoặc "tới khi không còn dữ liệu"), đi từ mới về cũ, chạy ban đêm, dùng lại khúc và điểm dừng.
   - Ước lượng từ danh sách endpoint: khoảng 2.000 lời gọi mỗi năm mỗi người, cộng một lời gọi mỗi buổi tập.
   - Với nhịp đo được (186 lời gọi mất khoảng 9 phút), khoảng 1,6 giờ mỗi năm dữ liệu. Chia nhiều đêm, ví dụ mỗi đêm 3 tháng.
   - Dung lượng: khoảng 30 MB bản thô mỗi năm mỗi người (ước từ thư mục spike 2,6 MB cho 30 ngày, có cả endpoint không dùng). Postgres chịu dễ.
   - Cần kiểm ràng buộc CHECK của `history_backfills` trước khi đổi cửa sổ. Tính lại điểm theo thứ tự ngày sau khi nạp, vì nền cá nhân dùng 28 ngày trước đó.
2. **Lấp lỗ.** Cửa sổ delta bắt đầu từ `min(hôm nay - 2, ngày đồng bộ thành công gần nhất - 2)`, tối đa 30 ngày một lần kéo.
3. **Gộp theo tuần/tháng/năm.** Mở rộng `/api/metrics/trend`: thêm `range=365|all` và `bucket=day|week|month|year`, dùng `date_trunc` trên chính truy vấn `generate_series` hiện có. Mỗi điểm trả `avg/min/max/sum` phù hợp chỉ số và `daysWithData`.
   - **Tính lúc đọc trước, chưa tạo bảng rollup.** 5 năm của một người chỉ khoảng 1.800 dòng mỗi bảng theo ngày. Bảng rollup kéo theo việc vô hiệu hoá khi dữ liệu về muộn và khi công thức đổi phiên bản.
   - Chỉ khi đo được p95 trên 300 ms mới thêm `metric_rollups(user_id, bucket, period_start, metric_code, avg, min, max, sum, days_with_data, algo_version)`, tính lại đúng các kỳ chứa ngày trong `changed-days`.
4. **Delta theo ngày.** Bảng `day_versions(user_id, day, changed_seq)`, ghi từ `changed-days.ts` và khi tính lại điểm. `GET /api/sync/changes?updatedSince=<cursor>` trả danh sách ngày đổi và toàn bộ dữ liệu gọn của các ngày đó; client thay nguyên ngày.
   - Không lọc theo `updated_at` từng dòng: chuẩn hoá ghi `updated_at = now()` cho cả cửa sổ và **xoá** dòng không còn, nên client sẽ nhận thừa và bỏ sót dòng đã xoá.
   - Cursor là số tăng dần, không phải giờ đồng hồ. Kèm `schemaVersion`/`algoVersion`; lệch thì client tải lại.

### 5.2 iPhone

- SQLite: `day_summary`, `trend_bucket`, `activity_summary`, `sync_state` (cursor, anchor HealthKit).
- Mở màn hình: vẽ từ đệm ngay, gọi delta nền, cập nhật lại.
- Tải trước 90 ngày theo ngày và toàn bộ lịch sử theo tuần/tháng. Chuỗi trong ngày (nhịp tim 2 phút) chỉ tải khi mở ngày đó.
- Đăng xuất hoặc thu hồi đồng ý thì xoá tệp đệm và khoá.

### 5.3 HealthKit và thứ tự ưu tiên nguồn

1. Garmin API thắng ở mọi chỉ số, mọi ngày nó có giá trị.
2. HealthKit chỉ lấp chỗ Garmin trống (ví dụ đêm đeo Apple Watch, cân thông minh).
3. Bỏ mẫu HealthKit có nguồn là app Garmin Connect để không đếm đôi. Lọc theo bundle id nguồn, cần xác nhận giá trị trên máy thật.
4. Không cộng hai nguồn cho cùng chỉ số cùng ngày. Không trộn HRV khác phép đo (Apple dùng SDNN, khác HRV đêm của Garmin) vào cùng một nền.
5. Số đo cơ thể giữ luật hiện có (lần khám tự nhập thắng, `mergeBodyByDate`).

Cần migration cho `source` nhận `apple_health` và một endpoint nhận dữ liệu thiết bị đẩy lên (đúng khung ở phase 7).

## 6. Lộ trình

Cỡ việc tương đối: S một story, M vài story, L một epic.

| Đợt | Việc | Cỡ | Phụ thuộc | Cần iOS? |
|---|---|---|---|---|
| 1 | Lấp lỗ delta; nạp lịch sử 2 năm ban đêm | M | Không | Không |
| 2 | Xu hướng `365/all` và `bucket`; tổng hoạt động theo khoảng; biểu đồ năm trên web | M | Đợt 1 | Không |
| 3 | `day_versions` và API delta | S–M | Đợt 1 | Không |
| 4 | App Expo với SQLite đệm, delta | L | Đợt 2, 3 và phase 7 | Có |
| 5 | HealthKit bổ sung, ưu tiên nguồn, đồng ý | M | Đợt 4 | Có |

Đợt 1 và 2 có giá trị ngay cho bản web, không phải chờ iOS. Làm trước.

## 7. Rủi ro áp dụng

| Thành phần | Mức | Lý do |
|---|---|---|
| Garmin Personal API | Cao | Mới mở lại tháng 10/2026, điều khoản và giới hạn có thể đổi, chỉ phi thương mại, key phải gia hạn (tối đa 1 năm) [4] |
| Postgres, truy vấn gộp | Thấp | Công nghệ đang dùng |
| expo-sqlite + SQLCipher | Thấp đến vừa | Gói chính thức của Expo; cần dev build |
| Thư viện HealthKit | Vừa | Cộng đồng bảo trì, đổi phiên bản lớn thường xuyên |
| Chính sách Apple về AI và HealthKit | Vừa đến cao | Diễn giải lúc duyệt app chưa chắc chắn |

## 8. Giới hạn của nghiên cứu

- Chưa thử trên iPhone thật: danh sách dữ liệu Garmin ghi sang Apple Health, mức chi tiết giấc ngủ, bundle id nguồn.
- Trang hỗ trợ Garmin chặn tải tự động; các ý từ [3], [15] dựa trên trích đoạn tìm kiếm.
- Chưa đọc Apple Developer Program License Agreement (mục HealthKit).
- Chưa đo giới hạn 429 khi nạp nhiều năm; chưa kéo thử quá 2 năm.
- Chưa xét Android Health Connect và pháp luật bảo vệ dữ liệu Việt Nam.

## 9. Nguồn (kiểm tra 31/12/2026)

1. Apple Platform Security, tiến trình và sandbox: https://support.apple.com/guide/security/security-of-runtime-process-sec15bfe098e/web
2. Apple, Configuring app groups: https://developer.apple.com/documentation/xcode/configuring-app-groups
3. Garmin Support, chia sẻ với Apple Health: https://support.garmin.com/en-US/?faq=lK5FPB9iPF5PXFkIpFlFPA
4. Garmin Personal API FAQ: https://developer.garmin.com/gc-developer-program/personal/personal-faq/
5. Diễn đàn Garmin (không chính thức): https://forums.garmin.com/apps-software/mobile-apps-web/f/garmin-connect-mobile-ios/444133/feature-request-offline-sync-local-data-cache-for-garmin-connect-app
6. Garmin Health SDK: https://developer.garmin.com/health-sdk/overview/
7. Connect IQ iOS SDK: https://github.com/garmin/connectiq-companion-app-sdk-ios
8. HealthKit, Protecting user privacy: https://developer.apple.com/documentation/healthkit/protecting-user-privacy
9. HKAnchoredObjectQuery: https://developer.apple.com/documentation/healthkit/hkanchoredobjectquery
10. enableBackgroundDelivery: https://developer.apple.com/documentation/healthkit/hkhealthstore/enablebackgrounddelivery(for:frequency:withcompletion:)
11. Authorizing access to health data: https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data
12. App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
13. react-native-healthkit: https://github.com/kingstinct/react-native-healthkit
14. Expo SQLite: https://docs.expo.dev/versions/latest/sdk/sqlite/
15. Garmin Support, xuất dữ liệu: https://support.garmin.com/en-US/?faq=W1TvTPW8JZ6LfJSfK512Q8
16. Garmin Connect Developer Program: https://developer.garmin.com/gc-developer-program/overview

## 10. Câu hỏi còn mở

1. App iOS chỉ cho gia đình (TestFlight) hay sẽ phát hành cho người ngoài? Câu trả lời quyết định còn dùng được Personal API hay không.
2. Cần lịch sử bao nhiêu năm? Đề xuất 2 năm (mức đã đo được); xa hơn thì thử kéo tiếp hoặc dùng gói xuất GDPR.
3. Có chấp nhận việc dữ liệu có nguồn HealthKit không gửi cho LLM ở bản iOS đầu không?
4. Có ai trong gia đình đeo Apple Watch không? Nếu không, đợt 5 có giá trị thấp và có thể bỏ.
