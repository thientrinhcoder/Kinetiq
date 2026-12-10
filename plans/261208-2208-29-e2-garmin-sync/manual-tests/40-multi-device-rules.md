# Manual test #40: quy tắc nhiều thiết bị (Cirqa và Fenix)

Đối chiếu [docs/garmin-multi-device-rules.md](../../../docs/garmin-multi-device-rules.md) với JSON spike
thật. Ca MT-40-01 đến MT-40-12 chỉ đọc tệp; MT-40-13, MT-40-14 chạy sau khi #41 đã merge.

## Chuẩn bị chung

- Công cụ: `bash`, `jq` ≥ 1.6, `bc`, `shasum`, `comm`.
- Dữ liệu spike (chỉ đọc, dữ liệu cá nhân):

  ```bash
  export SPIKE="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner"
  cd "$SPIKE"
  ```

- Mọi lệnh chạy bằng `bash` từ `$SPIKE`. Lệnh chỉ in **số đếm** hoặc nhãn `uu_tien`/`khac`
  (`uu_tien` = id trong `sleepNeed.deviceId`, `khac` = id còn lại). Không in `deviceId` hay số đo vào
  evidence.
- Evidence: `evidence/40/MT-40-NN.txt` gồm lệnh và toàn bộ đầu ra.
- Biến dùng lại ở nhiều ca:

  ```bash
  PREF=$(jq -s -r '[.[].sleepNeed.deviceId] | unique | if length==1 then .[0] else "nhieu" end' sleep-daily/*.json)
  ```

  `PREF` chỉ dùng trong lệnh, không in ra.

## MT-40-01: số `deviceId`

- **Chuẩn bị:** chung.
- **Bước:**

  ```bash
  cat sleep-daily/*.json sleep-summaries/*.json daily-summaries/*.json | jq -r '.. | objects | .deviceId? // empty' | sort -u | wc -l | tr -d ' '
  find history -name '*.json' -print0 | xargs -0 cat | jq -r '.. | objects | .deviceId? // empty' | sort -u | wc -l | tr -d ' '
  ```

- **Dữ liệu:** 30 ngày 16/10–14/11/2026; `history/` 4 ngày dò.
- **Kết quả mong đợi:** dòng 1 `2`, dòng 2 `2`. Khớp mục 9 "Số `deviceId`".

## MT-40-02: trường nào có `deviceId`

- **Bước:**

  ```bash
  for ep in sleep-daily sleep-summaries daily-summaries heart-rate-daily hrv-daily body-battery activities-search activity-detail daily-steps heart-rate-zones; do
    n=$(cat $ep/*.json | jq '[paths | select(.[-1]=="deviceId")] | length' | paste -sd+ - | bc); echo "$ep $n"; done
  cat sleep-daily/*.json sleep-summaries/*.json daily-summaries/*.json | jq -r 'paths | select(.[-1]=="deviceId") | map(if type=="number" then "[]" else . end) | join(".")' | sort | uniq -c
  ```

- **Kết quả mong đợi:** `sleep-daily 90`, `sleep-summaries 95`, `daily-summaries 69`; bảy endpoint còn
  lại `0`. Danh sách đường dẫn: `sleepNeed.deviceId` 30, `nextSleepNeed.deviceId` 30,
  `sleepAlignment.deviceId` 30 (bản `sleep-daily`); `[].sleepNeed.deviceId` 30,
  `[].nextSleepNeed.deviceId` 30, `[].sleepAlignment.deviceId` 24, `[].dailyNapDTOS.[].deviceId` 11
  (bản `sleep-summaries`); `data.[].bodyBattery.activityEvents.[].deviceId` 69. Khớp bảng "Trường có
  `deviceId`" và câu "Trường không có `deviceId`" ở mục 9.

## MT-40-03: giấc ngủ chính một bản mỗi ngày, ngày theo giờ dậy (mục 4.1)

- **Bước:**

  ```bash
  # a. số ngày trùng và số ngày có giấc ngủ chính
  jq -r 'select(.sleepTimeSeconds != null) | .calendarDate' sleep-daily/*.json | sort | uniq -d | wc -l | tr -d ' '
  jq -r 'select(.sleepTimeSeconds != null) | .calendarDate' sleep-daily/*.json | wc -l | tr -d ' '
  # b. ngày lịch giờ Việt Nam của giờ dậy = calendarDate
  jq -r 'select(.sleepEndTimestampGMT != null) | (((.sleepEndTimestampGMT/1000) + 25200 | strftime("%Y-%m-%d")) == .calendarDate)' sleep-daily/*.json | sort | uniq -c
  # c. giờ dậy trong 03:00–14:00
  jq -r 'select(.sleepEndTimestampGMT != null) | ((.sleepEndTimestampGMT/1000) + 25200 | strftime("%H") | tonumber) as $h | ($h >= 3 and $h < 14)' sleep-daily/*.json | sort | uniq -c
  # d. thiết bị ghi giấc ngủ chính theo sự kiện Body Battery SLEEP
  jq -r --arg p "$PREF" '.data[] | [.bodyBattery.activityEvents[]? | select(.eventType=="SLEEP") | if (.deviceId|tostring)==$p then "uu_tien" else "khac" end] | if length==0 then "khong_ngu" elif length==1 then .[0] else "nhieu_ban" end' daily-summaries/*.json | sort | uniq -c
  ```

- **Kết quả mong đợi:** a `0` và `24`; b `24 true`; c `24 true`; d `20 uu_tien`, `4 khac`,
  `6 khong_ngu`, không có `nhieu_ban`. Chứng minh: Garmin trả một giấc ngủ chính mỗi ngày dù do thiết
  bị nào ghi, nên quy tắc "lấy nguyên bản, `sleep_date` theo giờ dậy" không mất đêm nào.

## MT-40-04: ngủ trưa từ hai thiết bị, không cộng chồng (mục 4.2)

- **Bước:**

  ```bash
  # a. phân bố theo thiết bị
  jq -r --arg p "$PREF" '.[].dailyNapDTOS[]? | if (.deviceId|tostring)==$p then "uu_tien" else "khac" end' sleep-summaries/*.json | sort | uniq -c
  # b. số giấc chồng lên giấc trước (mọi thiết bị)
  jq -s '[.[][].dailyNapDTOS[]? | {s:(.napStartTimestampGMT|strptime("%Y-%m-%dT%H:%M:%S")|mktime), e:(.napEndTimestampGMT|strptime("%Y-%m-%dT%H:%M:%S")|mktime)}] | sort_by(.s) | reduce .[] as $x ({maxe:0, ov:0}; (if $x.s < .maxe then .ov += 1 else . end) | .maxe = ([.maxe, $x.e]|max)) | .ov' sleep-summaries/*.json
  # c. tổng từng giấc theo calendarDate của giấc so với napTimeSeconds
  jq -r '.[].dailyNapDTOS[]? | "\(.calendarDate) \(.napTimeSec)"' sleep-summaries/*.json | awk '{s[$1]+=$2} END{for(d in s) print d, s[d]}' | while read d s; do
    jq -r --argjson s "$s" '(if .napTimeSeconds == $s then "khop" else "lech" end) + (if .sleepTimeSeconds == null then " khong_co_giac_chinh" else " co_giac_chinh" end)' sleep-daily/$d.json; done | sort | uniq -c
  ```

- **Kết quả mong đợi:** a `7 uu_tien`, `4 khac`; b `0`; c `8 khop co_giac_chinh`,
  `2 khop khong_co_giac_chinh`, không có `lech`. Ngủ trưa đến từ cả hai thiết bị nhưng không chồng
  nhau; dùng `napTimeSeconds` là đúng; 2 ngày minh hoạ câu hỏi Q2.

## MT-40-05: buổi tập không có `deviceId`, không chồng nhau (mục 4.3)

- **Bước:**

  ```bash
  jq 'length, ([.[].activityId]|unique|length), ([.[] | select(has("deviceId"))]|length), (sort_by(.beginTimestamp) | reduce .[] as $a ({maxe:0, ov:0}; (if $a.beginTimestamp < .maxe then .ov += 1 else . end) | .maxe = ([.maxe, $a.beginTimestamp + $a.duration*1000]|max)) | .ov)' activities-search/*.json
  ```

- **Kết quả mong đợi:** `18`, `18`, `0`, `0` (18 buổi, 18 mã khác nhau, không buổi nào có `deviceId`,
  0 buổi chồng nhau). Quy tắc trùng ≥ 50% là phòng hờ (Q1); với dữ liệu này mọi buổi đều là bản ghi
  chính.

## MT-40-06: chuỗi nhịp tim đã gộp, mỗi `ts` một mẫu (mục 4.4)

- **Bước:**

  ```bash
  for f in heart-rate-daily/*.json; do jq '[.heartRateValues[]?[0]] | length - (unique|length)' $f; done | sort | uniq -c
  cat heart-rate-daily/*.json | jq -c '[.heartRateValues[]?[0]]' | jq -s 'add | length - (unique|length)'
  cat heart-rate-daily/*.json | jq '[.heartRateValues[]? | select(.[1]==null)] | length' | paste -sd+ - | bc
  cat heart-rate-daily/*.json | jq -r '[.heartRateValues[]?[0]] | sort | . as $a | range(1;length) | ($a[.] - $a[.-1])' | sort -n | uniq -c | sort -rn | head -1 | awk '{print $2}'
  jq -c '.heartRateValueDescriptors' heart-rate-daily/2026-10-16.json
  ```

- **Kết quả mong đợi:** `30 0` (không ngày nào có `ts` trùng); `0` (không trùng giữa các tệp); `73`
  (mẫu `null` sẽ bị bỏ); `120000` (bước phổ biến 2 phút); descriptor chỉ có `timestamp`, `heartrate`,
  không có cột thiết bị.

## MT-40-07: nhịp tim lúc tập đã nằm trong chuỗi ngày (mục 5)

- **Bước:**

  ```bash
  jq --slurpfile ts <(cat heart-rate-daily/*.json | jq -c '[.heartRateValues[]? | select(.[1]!=null) | .[0]]' | jq -s 'add') \
    '[.[] | .beginTimestamp as $s | ($s + .duration*1000) as $e | ([$ts[0][] | select(. >= $s and . < $e)] | length) as $n | ($n >= 0.8 * (.duration/120))] | group_by(.) | map({(.[0]|tostring): length}) | add' activities-search/*.json
  ```

- **Kết quả mong đợi:** `{"false": 1, "true": 17}`. 17/18 buổi đã có ≥ 80% mẫu trong chuỗi ngày, nên
  cộng thêm giây theo vùng của buổi tập sẽ tính các phút đó hai lần. Quy tắc mục 5 bước 2 (chỉ dùng
  `hr_samples` khi ngày có mẫu) là cần thiết.

## MT-40-08: HRV đi theo thiết bị ghi giấc ngủ chính (mục 4.5)

- **Bước:**

  ```bash
  jq -r --arg p "$PREF" '.data[] | .calendarDate as $d | ([.bodyBattery.activityEvents[]? | select(.eventType=="SLEEP") | if (.deviceId|tostring)==$p then "uu_tien" else "khac" end] | .[0] // "khong_ngu") as $dev | "\($d) \($dev)"' daily-summaries/*.json | while read d dev; do
    echo "$dev $(jq -r 'if .hrvSummary.lastNightAvg != null then "co_hrv" else "khong_hrv" end' hrv-daily/$d.json)"; done | sort | uniq -c
  for f in hrv-daily/*.json; do jq '[.hrvReadings[]?.readingTimeGMT] | length - (unique|length)' $f; done | sort | uniq -c
  ```

- **Kết quả mong đợi:** `20 uu_tien co_hrv`, `4 khac co_hrv`, `6 khong_ngu khong_hrv`; dòng sau
  `30 0`. Đêm thiết bị không ưu tiên ghi giấc ngủ vẫn có một HRV, không có HRV thứ hai để trộn.

## MT-40-09: Body Battery, sự kiện từ hai thiết bị không chồng nhau (mục 4.6)

- **Bước:**

  ```bash
  jq -r --arg p "$PREF" '.data[].bodyBattery.activityEvents[]? | "\(.eventType) \(if (.deviceId|tostring)==$p then "uu_tien" else "khac" end)"' daily-summaries/*.json | sort | uniq -c
  jq -s '[.[].data[].bodyBattery.activityEvents[]? | (.eventStartTimeGmt|sub("\\.[0-9]+$";"")|strptime("%Y-%m-%dT%H:%M:%S")|mktime) as $s | {s:$s, e:($s + .durationInMillis/1000)}] | sort_by(.s) | reduce .[] as $x ({maxe:0, ov:0}; (if $x.s < .maxe then .ov += 1 else . end) | .maxe = ([.maxe, $x.e]|max)) | .ov' daily-summaries/*.json
  jq -r '.[] | .bodyBatteryValuesArray | length' body-battery/*.json | sort | uniq -c
  ```

- **Kết quả mong đợi:** `ACTIVITY` 8 khac / 2 uu_tien; `NAP` 7 / 4; `RECOVERY` 8 / 8; `SLEEP` 4 / 20;
  `STRESS` 4 / 4 (tổng 69); số chồng `0`; `30 6` (mỗi ngày một chuỗi 6 điểm). Số tổng
  `bodyBattery.maxValue/minValue/latestValue` là một bộ mỗi ngày.

## MT-40-10: bước chân là một số của tài khoản (mục 4.7)

- **Bước:**

  ```bash
  diff <(jq -r '.data[] | "\(.calendarDate) \(.movement.steps.value)"' daily-summaries/*.json | sort) \
       <(cat daily-steps/*.json | jq -r '.[] | "\(.calendarDate) \(.totalSteps)"' | sort) > /dev/null && echo "khop" || echo "lech"
  jq -r '.data[] | .calendarDate' daily-summaries/*.json | wc -l | tr -d ' '
  jq -r '.data[].source' daily-summaries/*.json | sort | uniq -c
  ```

- **Kết quả mong đợi:** `khop`, `30`, `30 garmin`. Không có số bước theo thiết bị để cộng.

## MT-40-11: vùng nhịp tim theo môn, không theo thiết bị (mục 4.8)

- **Bước:**

  ```bash
  jq -r '.[].sport' heart-rate-zones/static.json
  jq '[paths | select(.[-1]=="deviceId")] | length' heart-rate-zones/static.json
  jq '[.[] | select(has("hrTimeInZone_1"))] | length' activities-search/*.json
  jq -r '.[].activityType.typeKey' activities-search/*.json | sort | uniq -c
  ```

- **Kết quả mong đợi:** `DEFAULT`, `RUNNING`; `0`; `18`; loại buổi gồm `running`, `trail_running`
  (dùng hồ sơ `RUNNING`) và `boxing`, `indoor_cardio`, `stop_watch`, `strength_training` (dùng
  `DEFAULT`).

## MT-40-12: đổi thiết bị khác đeo song song (mục 7)

- **Bước:**

  ```bash
  jq -r '.sleepNeed.deviceId' sleep-daily/*.json | sort -u | wc -l | tr -d ' '
  comm -12 <(find history -name '*.json' -print0 | xargs -0 cat | jq -r '.. | objects | .deviceId? // empty' | sort -u) \
           <(jq -r '.sleepNeed.deviceId' sleep-daily/*.json | sort -u) | wc -l | tr -d ' '
  for p in 90d 180d 365d 730d; do echo "$p $(cat history/$p/sleep-daily/*.json | jq -r '.sleepNeed.deviceId // empty' | shasum | cut -c1-8)"; done
  ```

- **Kết quả mong đợi:** `1` (30 ngày một thiết bị ưu tiên dù giấc ngủ chính có 4 đêm do thiết bị kia
  ghi: đeo song song, không đổi thiết bị); `0` (id ưu tiên hiện tại không có ở các mốc lịch sử); ba mốc
  `90d`, `180d`, `365d` cùng dấu vân tay, `730d` khác (hai lần đổi thiết bị ưu tiên trong lịch sử).

## MT-40-13: đồng bộ lại không tạo dòng trùng (chạy sau #41)

- **Chuẩn bị:** database luồng QA đã migrate; người dùng thử đã kết nối Garmin tới máy chủ giả lập
  `tools/garmin-fake` phát lại `data/spike/owner`; biết `user_id` của người thử (`$TEST_USER_ID`).
- **Bước:** chạy đồng bộ ngày 2026-11-10 hai lần liên tiếp; sau mỗi lần chạy:

  ```sql
  select set_config('app.user_id', :'uid', false), set_config('app.role', 'member', false);
  select count(*) as so_mau, count(distinct ts) as so_ts
    from hr_samples where user_id = :'uid'
     and ts >= '2026-11-10 00:00+07' and ts < '2026-11-11 00:00+07';
  select count(*) from sleeps where user_id = :'uid' and sleep_date = '2026-11-10';
  select count(*), count(distinct source_activity_id) from activities where user_id = :'uid';
  ```

  (chạy bằng `psql` với role `kinetiq_owner`, `-v uid="$TEST_USER_ID"`).
- **Dữ liệu:** ngày 2026-11-10 trong spike.
- **Kết quả mong đợi:** `so_mau = so_ts`, hai lần chạy cho cùng số; `sleeps` tối đa 1 dòng;
  `activities` hai cột bằng nhau. Số mẫu nhịp tim bằng số phần tử khác `null` của
  `heart-rate-daily/2026-11-10.json`:

  ```bash
  jq '[.heartRateValues[]? | select(.[1]!=null)] | length' "$SPIKE/heart-rate-daily/2026-11-10.json"
  ```

  (Nếu giới hạn ngày khác ranh giới tệp của Garmin, so sánh theo khoảng `startTimestampGMT`–`endTimestampGMT`
  của tệp.)

## MT-40-14: Strain không đổi khi thêm buổi tập trùng (chạy sau #41)

- **Chuẩn bị:** như MT-40-13; máy chủ giả lập có thể chèn thêm một buổi `stop_watch` chồng buổi
  `running` sẵn có (sao chép buổi chạy trong `activities-search`, đổi `activityId`, `activityType.typeKey
  = "stop_watch"`, `distance = 0`, `beginTimestamp` sớm hơn 2 phút, `duration` dài hơn 7 phút).
- **Bước:** tính Strain ngày của buổi chạy đó bằng bản không có và bản có buổi chèn (qua hàm tính Strain
  của #41 hoặc lệnh dev tương ứng); liệt kê buổi tập của ngày.
- **Kết quả mong đợi:** hai giá trị Strain ngày bằng nhau; danh sách buổi tập mặc định chỉ hiện buổi
  `running`; bảng `activities` có cả hai dòng.
