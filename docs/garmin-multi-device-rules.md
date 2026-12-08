# Quy tắc khi một người đeo nhiều thiết bị Garmin (Cirqa và Fenix)

Chốt ngày 08/12/2026 cho story [#40](https://github.com/thientrinhcoder/Kinetiq/issues/40). Story BE
[#41](https://github.com/thientrinhcoder/Kinetiq/issues/41) hiện thực đúng các quy tắc này. Căn cứ: mục 3.2
của [báo cáo spike](../plans/261114-1052-family-health-tracker/reports/garmin-field-matrix.md),
[danh mục dữ liệu Garmin](./garmin-connect-data-catalog.md),
[đặc tả công thức](./health-metrics-formula-spec.md), [lược đồ DB](./database-schema.md) và JSON thật
30 ngày trong `data/spike/owner` (xem [Bằng chứng từ dữ liệu spike](#9-bằng-chứng-từ-dữ-liệu-spike)).

Mọi giờ trong ví dụ là giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7, không có giờ mùa hè). Số đo trong ví
dụ là số minh hoạ, không lấy từ dữ liệu thật.

## 1. Bối cảnh

Một thành viên dùng song song hai thiết bị ghép cùng **một** tài khoản Garmin Connect: Cirqa (đeo cả
ngày, ngủ, sinh hoạt) và Fenix (tập luyện, đôi khi đeo ngủ). Kinetiq lấy dữ liệu bằng **một** key
Personal API của tài khoản đó. Garmin gộp dữ liệu các thiết bị trước khi trả qua API: chuỗi nhịp tim,
bước chân, Body Battery, giấc ngủ chính và HRV đều là bản cấp tài khoản, không kèm `deviceId`.
`deviceId` chỉ xuất hiện ở vài trường phụ (mục 9).

Hệ quả: Kinetiq **không chọn thiết bị** cho từng chỉ số. Việc của Kinetiq là (a) lấy đúng bản cấp tài
khoản, (b) không tạo bản trùng khi đồng bộ lại, (c) gộp các khoảng thời gian chồng nhau mà Garmin còn
để riêng (ngủ trưa, buổi tập), và (d) tính Strain đúng một lần cho mỗi phút.

## 2. Nguyên tắc chung

| Mã | Quy tắc |
|---|---|
| N1 | Đơn vị gộp là **tài khoản nguồn**: mỗi người một dòng `source_connections` với `source = 'garmin'`. Mọi dòng chuẩn hoá mang `source = 'garmin'`, không có cột thiết bị. `deviceId` chỉ nằm trong `raw_payloads.payload`. |
| N2 | Bản cấp tài khoản của Garmin thắng. Kinetiq không cộng, không lấy trung bình, không tự chọn lại giữa hai thiết bị cho chỉ số Garmin đã gộp (giấc ngủ chính, HRV, nhịp tim, nhịp nghỉ, bước chân, Body Battery). |
| N3 | Đồng bộ lại cùng khoá thì ghi đè (`insert … on conflict … do update`) bằng giá trị từ payload có `fetched_at` mới nhất. Không bao giờ có hai dòng cùng khoá chống trùng. |
| N4 | Thời điểm lưu `timestamptz` (UTC). Trường `*GMT` của Garmin dạng chuỗi không có hậu tố `Z` (ví dụ `2026-12-08T05:30:00` hoặc `…00.0`) được hiểu là UTC; trường số là mili giây epoch. Cắt ngày theo `Asia/Ho_Chi_Minh`. |
| N5 | Khoảng thời gian chồng nhau (hai khoảng `[s1, e1)` và `[s2, e2)` giao khi `s1 < e2` và `s2 < e1`) chỉ được tính **một lần** cho mọi tổng thời lượng và cho Strain. Tổng thời lượng của nhiều khoảng là độ dài của **hợp** các khoảng, không phải tổng độ dài. |
| N6 | Đeo song song hai thiết bị đã ghép **không phải** "đổi thiết bị" theo mục 2.2 của đặc tả công thức; không đặt lại giai đoạn hiệu chỉnh khi giấc ngủ đêm này do Cirqa, đêm sau do Fenix ghi. Định nghĩa "đổi thiết bị" ở mục 7. |

## 3. Bảng tóm tắt theo nhóm dữ liệu

| Nhóm | Nguồn được dùng (endpoint: trường) | Bảng, khoá Kinetiq | Khi hai thiết bị cùng ghi một khoảng thời gian |
|---|---|---|---|
| Giấc ngủ chính | `sleep-daily` (một bản mỗi ngày, Garmin chọn thiết bị) | `sleeps (user_id, source, sleep_date)` | Garmin chỉ trả một bản; lấy nguyên bản đó. Không tự ghép giai đoạn ngủ của hai thiết bị. |
| Ngủ trưa | `sleep-daily: napTimeSeconds`; từng giấc `sleep-summaries: [].dailyNapDTOS[]` (có `deviceId`) | `sleeps.nap_seconds` của dòng cùng ngày | Dùng tổng của Garmin; khi phải tự tính thì lấy hợp các khoảng, bỏ phần nằm trong giấc ngủ chính. |
| Buổi tập | `activities-search: []` (không có `deviceId`) | `activities (user_id, source, source_activity_id)` | Lưu mọi `activityId`. Hai buổi chồng nhau ≥ 50% buổi ngắn hơn là một buổi: chọn bản ghi chính theo mục 4.3 để hiển thị và tính Strain dự phòng. |
| Mẫu nhịp tim trong ngày | `heart-rate-daily: heartRateValues` (một chuỗi đã gộp) | `hr_samples (user_id, source, ts)` | Trùng `ts` thì giữ một dòng, giá trị của payload mới nhất. Không có chuỗi riêng từng thiết bị. |
| Nhịp nghỉ | `heart-rate-daily: restingHeartRate` | `daily_metrics.resting_hr_bpm` | Một giá trị mỗi ngày của tài khoản. |
| HRV | `hrv-daily: hrvSummary.lastNightAvg` | `daily_metrics.hrv_night_avg_ms`, `metric_date = sleep_date` | Một giá trị mỗi đêm, đi theo thiết bị đã ghi giấc ngủ chính. Không trộn, không lấy trung bình hai thiết bị. |
| Body Battery | `daily-summaries: data[].bodyBattery.{maxValue, minValue, latestValue}` | `daily_metrics.body_battery_*` | Số tổng của tài khoản. Sự kiện (`activityEvents[]`, có `deviceId`) giữ trong bản thô; khi dùng thì sự kiện cùng loại chồng nhau tính một lần. |
| Bước chân | `daily-summaries: data[].movement.steps.value` | `daily_metrics.steps` | Một số của tài khoản. Không cộng số bước từng thiết bị. |
| Vùng nhịp tim | Hồ sơ vùng: `heart-rate-zones: [].{sport, zone1Floor…zone5Floor, maxHeartRateUsed, …}`. Giây theo vùng của buổi: `activities-search: [].hrTimeInZone_1..5` | Vùng hồ sơ: đọc từ bản thô khi tính. Giây theo vùng: `activities.hr_zone_1_seconds…hr_zone_5_seconds` | Hồ sơ vùng là của tài khoản, theo môn, không theo thiết bị. Giây theo vùng giữ nguyên như buổi tập báo; buổi phụ (mục 4.3) không được cộng. |
| Strain | Tính từ `hr_samples`; dự phòng từ giây theo vùng của buổi tập chính | `scores (…, kind = 'strain')` | Tính **một lần** trên dòng thời gian nhịp tim đã gộp; không cộng thêm Strain của buổi tập (mục 5). |

## 4. Quy tắc chi tiết

### 4.1 Giấc ngủ chính

1. Nguồn duy nhất là `sleep-daily` của ngày D. Garmin chọn thiết bị (thường là "thiết bị theo dõi ưu
   tiên" `sleepNeed.preferredActivityTracker`; đêm không đeo thiết bị đó thì lấy thiết bị còn lại).
   Kinetiq lấy nguyên bản: giờ ngủ, giờ dậy, các giai đoạn, nhịp thở, SpO2.
2. `sleepTimeSeconds` là `null` (đêm không đeo) thì **không** tạo dòng `sleeps`.
3. `sleep_date` = ngày lịch giờ Việt Nam của `sleepEndTimestampGMT`. Dữ liệu spike: ngày này trùng
   `calendarDate` của Garmin ở 24/24 đêm. Nếu lệch, lấy theo `sleepEndTimestampGMT`.
4. Mỗi `(user_id, sleep_date)` đúng một dòng. Đồng bộ lại khi Garmin đổi bản (ví dụ Fenix đồng bộ muộn
   nên Garmin thay giấc ngủ của Cirqa bằng giấc ngủ của Fenix) thì ghi đè cả dòng, không giữ cột nào
   của bản cũ.
5. Không tự ghép giai đoạn ngủ của hai thiết bị (Personal API không trả giai đoạn theo phút, xem mục 11
   của danh mục).

> **Ví dụ.** Đêm 07→08/12/2026, Cirqa ghi 22:40–05:05, Fenix trên tay cũng đo. Lúc 05:15 Garmin trả
> một bản `sleep-daily` cho 08/12 → một dòng `sleeps` có `sleep_date = 2026-12-08`,
> `sleep_start = 2026-12-07 15:40:00+00`, `sleep_end = 2026-12-07 22:05:00+00`. Lần đồng bộ 12:00 nhận
> bản 22:42–05:04 (Garmin vừa đổi bản) → cùng dòng đó được ghi đè, vẫn một dòng.

### 4.2 Ngủ trưa

1. `nap_seconds` của dòng `sleeps` ngày D = `sleep-daily: napTimeSeconds` của ngày D (Garmin đã tính
   tổng). Dữ liệu spike: tổng `napTimeSec` của từng giấc khớp `napTimeSeconds` ở 10/10 ngày có ngủ trưa.
2. Khi `napTimeSeconds` trống mà `dailyNapDTOS[]` có giấc (hoặc khi tầng tính điểm cần từng giấc), tự
   tính bằng **hợp** các khoảng `[napStartTimestampGMT, napEndTimestampGMT)` của mọi giấc, của mọi
   `deviceId`, sau khi bỏ phần nằm trong giấc ngủ chính. Không cộng `napTimeSec` của các giấc chồng nhau.
3. Giấc trưa thuộc ngày lịch giờ Việt Nam chứa `napStartTimestampGMT` (khớp `calendarDate` của giấc ở
   11/11 giấc trong spike).
4. Ngày có ngủ trưa nhưng không có giấc ngủ chính: không có dòng `sleeps` (`sleep_start` bắt buộc);
   `napTimeSeconds` lưu vào `daily_metrics.nap_seconds` của ngày đó (migration 0007, chốt Q2 ngày
   08/12/2026). Bản thô vẫn giữ.

> **Ví dụ.** Thứ Bảy 12/12/2026, Cirqa ghi ngủ trưa 12:40–13:15, Fenix ghi 12:42–13:10. Hợp hai khoảng
> là 12:40–13:15 → 35 phút (2.100 giây), không phải 35 + 28 = 63 phút. Nếu Garmin trả
> `napTimeSeconds = 2100` thì lưu thẳng 2100.

### 4.3 Buổi tập

1. Nguồn: `activities-search: []`. Mỗi `activityId` một dòng `activities`; đồng bộ lại cùng
   `activityId` thì ghi đè. Activity không có `deviceId`; không suy luận thiết bị.
2. **Trùng buổi.** Hai buổi A, B của cùng người là trùng khi phần giao `[max(sA, sB), min(eA, eB))` dài
   ≥ 50% thời lượng của buổi ngắn hơn (`e = startTimeGMT + duration`). Trong một nhóm buổi trùng, chọn
   **bản ghi chính** theo thứ tự, dừng ở tiêu chí đầu tiên phân biệt được:
   1. có `distance > 0`;
   2. có giây theo vùng nhịp tim (`hrTimeInZone_1..5` không trống, tổng > 0);
   3. `duration` dài hơn;
   4. `activityId` nhỏ hơn (ổn định giữa các lần đồng bộ).
3. Mọi buổi vẫn được lưu. Bản ghi chính được xác định lúc đọc (khi dựng danh sách và khi tính Strain dự
   phòng), không cần cột mới. Danh sách buổi tập mặc định chỉ hiện bản ghi chính.
4. Giao < 50% là hai buổi khác nhau, đều hiện. Khi Strain phải dùng dự phòng theo vùng (mục 5), giây
   theo vùng của buổi bắt đầu sau được nhân `(1 − giao / thời lượng buổi đó)` để phần giao chỉ tính một
   lần.
5. Buổi tập thuộc ngày sinh lý chứa giờ bắt đầu (mục 2.1 đặc tả công thức).

> **Ví dụ.** Thứ Ba 08/12/2026, Fenix ghi `running` 05:30–06:20 (50 phút, 8.200 m), cùng lúc bấm
> `stop_watch` trên thiết bị còn lại 05:28–06:25 (57 phút, không có quãng đường). Giao 05:30–06:20 = 50
> phút = 100% buổi ngắn hơn → trùng. Bản ghi chính là buổi chạy (có `distance`). Danh sách hiện một
> buổi "Chạy bộ 05:30"; bảng `activities` vẫn có hai dòng.

### 4.4 Mẫu nhịp tim trong ngày

1. Nguồn: `heart-rate-daily: heartRateValues` (`[ts, nhịp]`, khoảng 2 phút một mẫu). Garmin đã gộp
   nhịp tim của Cirqa và Fenix thành một chuỗi; spike không có `ts` trùng trong ngày hay giữa các ngày.
2. Một `ts` (mili giây, đổi sang `timestamptz`) là một dòng `hr_samples`. Gặp lại cùng `ts` (đồng bộ
   lại, hai tệp ngày giáp nhau, Garmin đổi giá trị sau khi Fenix đồng bộ muộn) thì **giữ một**: giá trị
   của payload có `fetched_at` mới nhất.
3. Mẫu có nhịp `null` thì bỏ, không lưu (cột `bpm > 0`). Mẫu ngoài 30–230 vẫn lưu; tầng tính điểm lọc
   (mục 3.1 đặc tả công thức).
4. Không lưu nhịp tim từng giây của buổi tập (tệp FIT) ở bản này.

> **Ví dụ.** Fenix ghi buổi chạy 05:30–06:20 trong khi Cirqa vẫn ghi nhịp tim. Garmin trả một chuỗi:
> mẫu 05:30, 05:32, …, 06:18 mỗi `ts` một giá trị (khoảng 25 mẫu cho 50 phút). Lần đồng bộ 06:30 có mẫu
> 05:32 = 148; lần 12:00 Garmin trả 05:32 = 151 → `hr_samples` vẫn một dòng cho 05:32, `bpm = 151`.

### 4.5 HRV và nhịp nghỉ

1. HRV đêm: `hrv-daily: hrvSummary.lastNightAvg` của ngày D → `daily_metrics.hrv_night_avg_ms` với
   `metric_date = sleep_date` của giấc ngủ chính kết thúc sáng D. Một giá trị mỗi đêm.
2. HRV đi theo thiết bị đã ghi giấc ngủ chính (spike: 4 đêm giấc ngủ chính do thiết bị không ưu tiên ghi
   vẫn có HRV). Không trộn chuỗi `hrvReadings[]` của hai thiết bị, không lấy trung bình.
3. Đêm không có giấc ngủ chính thì `hrv_night_avg_ms` để `null` (spike: 6/6 đêm như vậy không có HRV).
4. Nền HRV dùng chung các đêm của cả hai thiết bị (nguyên tắc N6). Độ lệch giữa hai thiết bị theo dõi ở
   chỉ tiêu hiệu chỉnh mục 12.3 đặc tả công thức (lệch Hồi phục ≤ 10 điểm). Xem Q3.
5. Nhịp nghỉ: `heart-rate-daily: restingHeartRate` (bằng `daily-summaries: data[].heartRate.restingValue`
   ở 30/30 ngày) → `daily_metrics.resting_hr_bpm`.

> **Ví dụ.** Đêm 09→10/12/2026 sạc Cirqa, ngủ 23:30–06:10 với Fenix. Garmin trả giấc ngủ và HRV từ
> Fenix cho ngày 10/12. Kinetiq lưu như mọi đêm; điểm Hồi phục 10/12 tính bình thường, không hiện
> "Đang học cơ thể bạn".

### 4.6 Body Battery

1. Số ngày: `daily-summaries: data[].bodyBattery.{maxValue, minValue, latestValue}` →
   `daily_metrics.body_battery_max`, `_min`, `_latest`. Đây là số của tài khoản; không chọn thiết bị.
2. Chuỗi mức (`body-battery: [].bodyBatteryValuesArray`, khoảng 6 điểm mỗi ngày) là một chuỗi đã gộp;
   trùng `ts` giữ một như mục 4.4.
3. Sự kiện `activityEvents[]` có `deviceId`, đến từ cả hai thiết bị. Bản này chỉ giữ trong bản thô.
   Khi tầng tính điểm dùng sự kiện (mục 17 đặc tả công thức): hai sự kiện **cùng `eventType`** chồng
   nhau thì giữ sự kiện dài hơn; khác loại thì giữ cả hai.

> **Ví dụ.** Ngày 08/12/2026 Garmin báo sự kiện `ACTIVITY` 05:30–06:20 từ Fenix và `STRESS`
> 06:20–06:50 từ Cirqa → hai sự kiện khác loại, giữ cả hai. `bodyBattery.maxValue = 82` lưu thẳng vào
> `body_battery_max`.

### 4.7 Bước chân

1. `daily-summaries: data[].movement.steps.value` → `daily_metrics.steps`. `daily-steps: [].totalSteps`
   cho cùng số (30/30 ngày trong spike), chỉ dùng đối chiếu.
2. Không bao giờ cộng số bước từng thiết bị (Personal API cũng không trả số bước theo thiết bị).

> **Ví dụ.** Thứ Ba 08/12/2026, buổi chạy sáng trên Fenix và đi lại cả ngày với Cirqa. Garmin trả
> `steps.value = 12.480` → lưu 12.480, kể cả khi app Garmin trên điện thoại hiện từng thiết bị riêng.

### 4.8 Vùng nhịp tim

1. Hồ sơ vùng (`heart-rate-zones: []`) theo môn (`sport`: spike có `DEFAULT` và `RUNNING`), không theo
   thiết bị. Vùng cho khuyến nghị (mục 8 đặc tả công thức): buổi `running`, `trail_running`,
   `treadmill_running` dùng hồ sơ `RUNNING` nếu có, còn lại dùng `DEFAULT`.
2. `hrTimeInZone_1..5` của buổi tập lưu nguyên vào `activities.hr_zone_*_seconds`, không tính lại theo
   hồ sơ vùng hiện tại.
3. Giây theo vùng chỉ vào Strain khi dùng dự phòng (mục 5) và chỉ của bản ghi chính (mục 4.3).

## 5. Strain không tính hai lần

1. **Dòng thời gian gộp.** Strain ngày D = công thức mục 6.2–6.3 đặc tả công thức áp lên `hr_samples`
   của ngày sinh lý D, mỗi `ts` một lần (khoá `(user_id, source, ts)` đã đảm bảo). Đây là đường chính.
2. **Không cộng buổi tập.** Khi ngày D có ít nhất một mẫu nhịp tim hợp lệ, Strain ngày **chỉ** lấy từ
   `hr_samples`. Giây theo vùng của buổi tập, Strain từng buổi, `activityTrainingLoad` của Garmin không
   được cộng thêm vào Strain ngày.
3. **Dự phòng.** Chỉ khi ngày D không có mẫu nhịp tim hợp lệ nào, Strain ngày = công thức dự phòng theo
   vùng trên các **bản ghi chính** của ngày D, đã trừ phần giao theo mục 4.3 bước 4, gắn nhãn "Chỉ
   tính buổi tập". Không trộn hai cách trong một ngày.
4. **Strain từng buổi** (hiển thị): công thức trên các mẫu `hr_samples` trong `[start, start + duration)`
   của buổi. Nếu số mẫu < 60% số mẫu kỳ vọng (`duration / 120 giây`) thì dùng giây theo vùng của buổi
   đó. Buổi phụ không có Strain riêng. Strain từng buổi chỉ để xem, không vào Strain ngày.
5. **Tải luyện tập 7/28 ngày** (mục 7 đặc tả công thức) dùng TRIMP ngày của bước 1 hoặc 3, nên cũng tính
   mỗi phút một lần.

> **Ví dụ.** Thứ Ba 08/12/2026, buổi chạy Fenix 05:30–06:20 và nhịp tim Cirqa cả ngày. `hr_samples` có
> 25 mẫu trong 05:30–06:20, mỗi mẫu một lần. Strain ngày 08/12 = TRIMP của mọi mẫu từ lúc dậy 05:05
> ngày 08/12 tới lúc ngủ đêm 08/12, trong đó 25 mẫu buổi chạy tính đúng một lần. `hr_zone_*_seconds` của buổi
> chạy (và của buổi `stop_watch` trùng) không cộng thêm. Nếu đồng bộ lại lúc 12:00, `hr_samples` vẫn 25
> mẫu cho khoảng đó và Strain ngày không đổi trừ khi Garmin đổi giá trị nhịp.

## 6. Ranh giới ngày

Mọi mẫu và buổi tập chia vào ngày sinh lý theo mục 2.1 đặc tả công thức: ngày D bắt đầu khi thức dậy
sau giấc ngủ chính kết thúc trong ngày lịch D; không có giấc ngủ chính thì mốc 04:00. Thiết bị nào ghi
giấc ngủ chính không ảnh hưởng cách chia.

> **Ví dụ.** Giấc ngủ chính 08/12 kết thúc 05:05 (Cirqa ghi). Buổi chạy Fenix 05:30–06:20 → thuộc ngày
> sinh lý 08/12. Trường hợp biên: Garmin chốt giờ dậy 05:40 (thiết bị tưởng còn ngủ) trong khi buổi chạy
> bắt đầu 05:30 → buổi chạy thuộc ngày sinh lý 07/12 theo đúng mục 2.1 đặc tả; xem Q5.

## 7. Đổi thiết bị và đeo song song

- **Đeo song song** (N6): hai thiết bị cùng ghép tài khoản, giấc ngủ chính lúc do thiết bị này lúc do
  thiết bị kia ghi. Không đánh dấu gián đoạn, không đặt lại hiệu chỉnh.
- **Đổi thiết bị** (mục 2.2 đặc tả công thức) xảy ra khi `sleep-daily: sleepNeed.deviceId` của ngày D
  khác mọi giá trị `sleepNeed.deviceId` trong 28 ngày trước D mà cửa sổ đó có ít nhất 7 ngày có dữ liệu.
  Phát hiện từ bản thô `raw_payloads` của `sleep-daily`; việc đặt lại hiệu chỉnh thuộc tầng tính điểm
  (E3). #41 không phải hiện thực bước này.

> **Ví dụ.** Từ 15/01/2027 người dùng thay Cirqa bằng một thiết bị mới làm thiết bị ưu tiên. Ngày
> 15/01, `sleepNeed.deviceId` là id chưa xuất hiện trong 28 ngày trước → đổi thiết bị, điểm hiện "Đang
> học cơ thể bạn (0/14 ngày)" theo mục 2.2. Còn đêm 09→10/12/2026 ngủ với Fenix thì `sleepNeed.deviceId`
> vẫn là thiết bị ưu tiên cũ → không đổi.

## 8. Ca kiểm thử bắt buộc cho #41

Viết `it.todo` mô tả hành vi (không ghi mã quy tắc vào tên test):

| Cho | Khi | Thì |
|---|---|---|
| Hai payload `heart-rate-daily` cùng có `ts` 05:32 ngày 08/12, giá trị khác nhau | Chuẩn hoá cả hai theo thứ tự `fetched_at` | `hr_samples` có đúng một dòng cho `ts` đó, giá trị của payload sau |
| Chuỗi nhịp tim có mẫu `null` | Chuẩn hoá | Mẫu `null` không thành dòng |
| `sleep-daily` cùng ngày đồng bộ hai lần với giờ ngủ khác nhau | Chuẩn hoá lần hai | Một dòng `sleeps`, cột lấy theo bản sau |
| `sleep-daily` có `sleepTimeSeconds = null` | Chuẩn hoá | Không có dòng `sleeps` |
| Hai giấc trưa 12:40–13:15 và 12:42–13:10 từ hai `deviceId`, `napTimeSeconds` trống | Tính tổng ngủ trưa | 2.100 giây |
| Buổi `running` 05:30–06:20 có quãng đường và `stop_watch` 05:28–06:25 | Chọn bản ghi chính | Chọn `running`; bảng vẫn hai dòng |
| Hai buổi giao 20 phút, buổi ngắn 60 phút (33%) | Chọn bản ghi chính | Cả hai là bản ghi chính |
| Ngày có `hr_samples` và có buổi tập có giây theo vùng | Tính Strain ngày | Bằng Strain chỉ từ `hr_samples`; thêm hay bỏ buổi tập không đổi kết quả |
| Ngày không có mẫu nhịp tim, hai buổi trùng ≥ 50% | Tính Strain dự phòng | Chỉ bản ghi chính được tính, nhãn "Chỉ tính buổi tập" |
| Cùng dữ liệu, đồng bộ hai lần | Tính Strain ngày | Kết quả hai lần bằng nhau |

## 9. Bằng chứng từ dữ liệu spike

Dữ liệu: `data/spike/owner`, 30 ngày 16/10–14/11/2026, một tài khoản đeo Cirqa và Fenix; thêm bốn ngày
dò lịch sử ở mốc 90, 180, 365, 730 ngày (`history/`). Chỉ đếm `deviceId` và liệt kê tên trường; không
chép số đo. Lệnh tái lập ở [kịch bản manual test](../plans/261208-2208-29-e2-garmin-sync/manual-tests/40-multi-device-rules.md).
Bên dưới, "ưu tiên" là thiết bị trong `sleepNeed.deviceId` (cùng một id ở 30/30 ngày), "khác" là id
còn lại.

**Số `deviceId`.** 30 ngày gần đây có **2** `deviceId` khác nhau. Bốn ngày dò lịch sử có thêm 2 id khác
(mốc 90–365 ngày một id, mốc 730 ngày một id khác), không trùng hai id hiện tại: tài khoản đã đổi thiết
bị ưu tiên ít nhất hai lần trong hai năm.

**Trường có `deviceId`.**

| Endpoint | Đường dẫn | Số lần xuất hiện (30 ngày) | Phân bố |
|---|---|---|---|
| `sleep-daily` | `sleepNeed.deviceId`, `nextSleepNeed.deviceId` | 30, 30 | 30/30 ưu tiên |
| `sleep-daily` | `sleepAlignment.deviceId` (+ `isPreferredActivityTracker`) | 30 | 28 ưu tiên, 2 khác (2 ngày không có giấc ngủ chính) |
| `sleep-summaries` | `[].sleepNeed.deviceId`, `[].nextSleepNeed.deviceId`, `[].sleepAlignment.deviceId` | 30, 30, 24 | như `sleep-daily` |
| `sleep-summaries` | `[].dailyNapDTOS[].deviceId` | 11 giấc | 7 ưu tiên, 4 khác |
| `daily-summaries` | `data[].bodyBattery.activityEvents[].deviceId` | 69 sự kiện | `SLEEP` 20 ưu tiên / 4 khác; `ACTIVITY` 2 / 8; `NAP` 4 / 7; `RECOVERY` 8 / 8; `STRESS` 4 / 4 |

**Trường không có `deviceId`:** `heart-rate-daily`, `hrv-daily`, `body-battery`, `daily-steps`,
`heart-rate-zones`, `activities-search`, `activity-detail` (hoạt động chỉ có `manufacturer`).
`daily-summaries: data[].source` là `garmin` ở 30/30 ngày. Trường liên quan khác: `sleepFromDevice`,
`deviceRemCapable` (cờ, không phải id).

**Suy ra thiết bị (suy luận, không có tên thiết bị trong API).** Id "ưu tiên" là Cirqa (thiết bị theo
dõi ưu tiên cho ngủ, ghi 20/24 giấc ngủ chính). Id "khác" là Fenix: 8/10 sự kiện `ACTIVITY` của nó
khớp thời gian với buổi `trail_running`, `running`, `strength_training`, `boxing`; 2 sự kiện `ACTIVITY`
của id ưu tiên khớp buổi `stop_watch`.

**Chồng thời gian.**

| Kiểm tra | Kết quả |
|---|---|
| Giấc ngủ chính mỗi ngày | 24 ngày có, mỗi ngày đúng 1 bản; 24/24 kết thúc trong 03:00–14:00 và ngày lịch giờ Việt Nam của giờ dậy = `calendarDate` |
| Thiết bị ghi giấc ngủ chính (theo sự kiện Body Battery `SLEEP`) | 20 ưu tiên, 4 khác, 6 ngày không ngủ; không ngày nào có hai bản |
| HRV theo thiết bị ghi giấc ngủ chính | 20/20 và 4/4 có HRV; 6/6 ngày không ngủ không có HRV |
| Ngủ trưa | 11 giấc, không cặp nào chồng nhau (kể cả khác thiết bị), không giấc nào chồng giấc ngủ chính; tổng từng giấc = `napTimeSeconds` 10/10 ngày; 2 ngày có ngủ trưa mà không có giấc ngủ chính |
| Buổi tập | 18 buổi, 18 `activityId` khác nhau, 0 cặp chồng nhau, 0 buổi chồng giấc ngủ |
| Nhịp tim | 0 `ts` trùng trong ngày và giữa các tệp; bước phổ biến 120 giây; 73 mẫu nhịp `null` |
| Nhịp tim phủ buổi tập | 17/18 buổi có ≥ 80% số mẫu 2 phút kỳ vọng: nhịp tim lúc tập (Fenix) đã nằm trong chuỗi ngày |
| Sự kiện Body Battery | 69 sự kiện, 0 cặp chồng nhau |
| Bước chân | `daily-summaries` = `daily-steps` ở 30/30 ngày |
| Hồ sơ vùng | 2 hồ sơ (`DEFAULT`, `RUNNING`); 18/18 buổi có `hrTimeInZone_1` |

Kết luận: Garmin đã gộp nhịp tim, giấc ngủ chính, HRV, bước chân và Body Battery theo tài khoản; chỗ
duy nhất hai thiết bị cùng sinh bản ghi riêng là ngủ trưa, sự kiện Body Battery và (theo lý thuyết)
buổi tập. Rủi ro tính Strain hai lần nằm ở việc cộng giây theo vùng của buổi tập lên chuỗi nhịp tim đã
chứa chính buổi đó; mục 5 chặn rủi ro này.

## 10. Câu hỏi còn mở

| Mã | Câu hỏi | Quyết định tạm cho bản này | Cần gì để chốt |
|---|---|---|---|
| Q1 | Hai thiết bị có thể sinh hai `activityId` cho cùng một buổi không (ví dụ Cirqa tự nhận diện buổi chạy trong khi Fenix ghi)? Spike có 0 cặp chồng nhau. | Quy tắc trùng ≥ 50% ở mục 4.3 xử lý phòng hờ. | Một buổi chạy có chủ đích đeo cả hai thiết bị, đồng bộ cả hai, kiểm `activities-search`. |
| Q2 | Ngủ trưa của ngày không có giấc ngủ chính (2 ngày trong spike) không lưu được vì `sleeps.sleep_start` bắt buộc. Mục 5.1 đặc tả công thức cần tổng ngủ trưa để trừ nhu cầu ngủ. | Đã chốt 08/12/2026 (phương án A): thêm `daily_metrics.nap_seconds`, #37 ghi cột này. | — |
| Q3 | HRV và nhịp tim khi ngủ của Cirqa và Fenix có lệch hệ thống không? Nếu có, nền chung bị nhiễu khi luân phiên thiết bị. | Dùng nền chung (N6). | ≥ 14 đêm có cả hai thiết bị (Garmin chỉ trả một bản mỗi đêm, nên cần tệp FIT hoặc so sánh theo giai đoạn); xem lại ở mốc 30 ngày theo mục 12.3 đặc tả công thức. |
| Q4 | Garmin đổi bản giấc ngủ chính sau khi thiết bị thứ hai đồng bộ muộn có xảy ra thật không, và muộn tới đâu? | Ghi đè theo N3; cửa sổ đồng bộ 3 ngày của E2 phủ trường hợp này. | Theo dõi `raw_payloads.payload_hash` của `sleep-daily` đổi qua các lần đồng bộ trong 2 tuần đầu. |
| Q5 | Buổi tập bắt đầu trước giờ dậy do Garmin chốt (ví dụ chạy 05:30, giờ dậy ghi 05:40) rơi vào ngày sinh lý hôm trước. Spike: 0 buổi chồng giấc ngủ chính. | Theo đúng mục 2.1 đặc tả công thức. | Ý kiến người dùng sau 2 tuần dùng thật. |
| Q6 | Bảng tra thiết bị (tên mẫu) không có trong gói Personal; "ưu tiên = Cirqa, khác = Fenix" là suy luận. | App không hiện tên thiết bị. | Không cần cho bản đầu. |
