# Review đợt 1 E5: công thức Căng thẳng, Năng lượng, lệch nền và nạp dữ liệu Garmin

Phạm vi: `git diff 3fc7fe3..8ba88d6 -- packages apps tools` trên `feat/e5-metrics` (61 tệp, +10.083/−353, trong
đó 3.805 dòng là snapshot drizzle). Chỉ đọc; tệp duy nhất được ghi là báo cáo này.

## Đã kiểm

| Việc | Kết quả |
|---|---|
| `pnpm --filter @kinetiq/scoring stress-energy:demo` | 93/93 ĐẠT (test vector §17.3, biên S 25/26, x 0,30, phút 30/32, độ phủ 60%, khoảng trống 24 giờ / 24 giờ 2 phút) |
| `pnpm --filter @kinetiq/{sources,worker,scoring} test` | xanh; không test thật nào bị đổi thành `it.todo` (so với `3fc7fe3`) |
| Migration trên database mới `kinetiq_e5_review` (`db:setup` → `migrate` → `rls:check`), rồi xoá | 0000…0014 chạy sạch; `rls:check` đạt 17 bảng; `kinetiq_app` có đủ SELECT/INSERT/UPDATE/DELETE trên 5 bảng mới; database đã xoá |
| Lệch schema `health.ts` và migration (`drizzle-kit generate` vào thư mục tạm) | Không lệch ở bảng health |
| Quét khoá vị trí trong dữ liệu spike thật (`data/spike/owner`) | Chỉ có `startLatitude/Longitude`, `endLatitude/Longitude`, `locationName`, `latitude/longitude` (trong `activityImages`); cả 6 khoá nằm trong `LOCATION_KEYS` |
| Đối chiếu công thức với Spec §16.1, §16.2, §17.1, §17.2, §2.2 | Biên 0,30, 30 phút sau hoạt động, trung vị 5 bước, độ phủ `< 60`, đặt lại khi khoảng trống `> 1.440` phút, nghỉ ≥ 20 phút đều đúng |
| `replaceNormalizedRange` / `deleteStaleNormalized` với 5 bảng mới | Phạm vi xoá khớp bộ lọc `range` của `normalizeGarmin` (ngày lịch `[from, to]`; buổi tập theo `start_at` trong ranh giới ngày VN). Không thấy đường xoá dòng ngoài cửa sổ |
| RLS policy 0014 | Đúng mẫu 0003: SELECT cho chính mình hoặc admin; INSERT, UPDATE, DELETE chỉ cho chính mình; ENABLE + FORCE |
| Log và lỗi | Không có lệnh in nào in key, token hay payload; adapter giữ quy tắc không gắn `cause` |

## Phát hiện

### Chặn

Không có.

### Nên sửa

**1. Bản thô `activities-search` lưu trước E5 vẫn chứa toạ độ và địa danh, trên cả beta.**
`packages/sources/src/garmin/personal-api-adapter.ts:151-172, 333, 364` chỉ lọc payload kéo từ nay về sau.
`0014_metric_detail_tables.sql` không có bước dọn dữ liệu cũ.
- Kịch bản: beta đã đồng bộ tài khoản thật từ E2–E4. Dữ liệu spike cho thấy 18 buổi có `startLatitude`,
  `endLatitude` và `locationName` (`Da Lat`, `Quan 2`, `Huyen Tan Thanh`). Lịch đồng bộ chỉ kéo lại 3 ngày
  (`SYNC_WINDOW_DAYS = 3`), nên các dòng `raw_payloads` cũ hơn giữ toạ độ mãi mãi. Bản sao `kinetiq_e5_real`
  dùng cho spike #226, #232 cũng giữ toạ độ.
- Quyết định "không lưu toạ độ" chỉ đúng với dữ liệu mới. Báo cáo `be-ingest` đã ghi khoảng hở này, nhưng
  chưa có việc nào nhận xử lý.
- Cách sửa: thêm bước dọn một lần, chạy được nhiều lần không lỗi, cho `endpoint = 'activities-search'`.
  Có hai cách:
  - một hàm SQL đệ quy xoá các khoá trong `LOCATION_KEYS` khỏi `payload`, rồi tính lại `payload_hash`;
  - một script worker dùng lại `stripLocationFields` và `canonicalHash`.
- Chuẩn hoá không đọc các khoá này, nên băm của các bảng chuẩn hoá không đổi; kiểm lại bằng
  `renormalize --compare`. Phải chạy trước lần deploy beta có E5.

**2. Tên buổi tập mặc định của Garmin có địa danh và vẫn được lưu.** Tên lưu ở
`packages/sources/src/garmin/normalize.ts:601` (`activities.name`) và trong bản thô. Hai tệp
`personal-api-adapter.ts` và `normalize-activity-detail.ts` chỉ bỏ `locationName`.
- Kịch bản: dữ liệu thật có `activityName` `Quan 2 Running`, `Da Lat Trail Running`, `Quan 2 - Base`. Hai
  nơi cho thấy địa danh không được lưu:
  - danh mục `docs/garmin-connect-data-catalog.md:263` ghi "Toạ độ, địa danh (chốt sản phẩm: không lưu)";
  - plan bỏ `locationName`.
- Dù vậy, tên khu nhà (`Quan 2`) vẫn nằm trong `activities.name` và trong `activityName` của bản thô. Màn
  chi tiết hoạt động (#89) và trợ lý (E8) sẽ đọc cột này.
- Cần PO chọn một trong hai:
  - **(a)** Bỏ tiền tố `locationName` khỏi `activityName` khi tên bắt đầu bằng đúng địa danh đó. Ví dụ
    `Quan 2 Running` thành `Running`; tên người dùng tự đặt giữ nguyên.
  - **(b)** Coi tên buổi tập là nội dung người dùng, giữ nguyên, và sửa danh mục cho khớp.

**3. Một lời gọi `activity-detail` lỗi làm hỏng cả lần đồng bộ, và lỗi lặp lại ở mọi lần sau.** Vị trí:
`personal-api-adapter.ts:322-336`, kết hợp `getJson` ở dòng 373-399.
- Chỉ 404 được bỏ qua. Mọi mã khác ngoài 2xx (403, 500, 400) đều thành `UPSTREAM_UNAVAILABLE` và ném ra khỏi
  `fetchWindow`. `fetchWindow` gom mọi payload trong bộ nhớ, nên lỗi này bỏ cả lần kéo.
- Kịch bản 1: một buổi tập Garmin trả 403 hoặc 500 cố định, ví dụ buổi nhập tay hoặc buổi riêng tư.
  - Mọi `sync-user` có cửa sổ chứa ngày đó đều thất bại. Mỗi lần chạy 3 lần thử lại, và kéo lại cả
    khoảng 25 lời gọi khác.
  - Tình trạng kéo dài 3 ngày, tới khi buổi tập ra khỏi cửa sổ.
  - Với `history-backfill`, khúc 30 ngày chứa buổi đó thất bại vĩnh viễn sau 5 lần thử.
- Kịch bản 2: chi tiết đã kéo xong nhưng một endpoint sau đó lỗi. `knownActivityDetailIds` đọc từ
  `raw_payloads`, mà chưa có gì được lưu, nên mỗi lần thử lại kéo lại mọi chi tiết.
- Spike chỉ thấy 200 trên 18 buổi, nên kịch bản này chưa được chứng minh bằng dữ liệu thật. Nhưng đây là
  đường lỗi mới do E5 thêm vào, với khoảng 1 lời gọi mỗi buổi tập.
- Cách sửa: ở nhánh `per-activity`, bắt `SourceError` khác `RATE_LIMITED`, `INVALID_KEY`, `KEY_EXPIRED`,
  bỏ qua buổi đó, và ghi số buổi bị bỏ vào kết quả đồng bộ. `activity_details` vẫn có dòng với
  `detail_fetched = false`.

**4. Chi tiết buổi tập chỉ kéo một lần nên lệch với `activities` khi buổi tập bị sửa trên Garmin.** Vị trí:
`personal-api-adapter.ts:328` (`known.has(id)`) và `normalize-activity-detail.ts:66` (`ds`: lấy trường D
trước S).
- Kịch bản: người dùng cắt bớt buổi chạy trên Garmin Connect, hoặc sửa RPE/cảm nhận sau buổi tập.
  - `activities-search` trả `duration`, `distance`, `calories` mới, và `activities` được cập nhật.
  - `activity_details` vẫn lấy `elapsed_seconds`, `moving_seconds`, `kcal`, `speed_*`, `elevation_*`,
    `vendor_load`, `rpe`, `feel` từ `summaryDTO` cũ, vì bản thô chi tiết đã có thì không kéo lại.
  - Màn chi tiết hoạt động hiện hai số khác nhau cho cùng một buổi, và không bao giờ tự khớp lại.
- Cách sửa: kéo lại chi tiết khi phần tử `activities-search` đổi so với lần kéo chi tiết. Có thể so
  `lastModified` hay `updateDate` nếu payload có, hoặc so băm các trường chung. Một cách khác là đảo ưu tiên
  sang S cho các trường có ở cả hai nguồn.

**5. Không có khoảng thời gian ngủ trưa: các luật về ngủ trưa của §16.1 và §17.1 không chạy được với dữ liệu
thật.** `stress.ts:64` nhận `naps: TimeInterval[]`. Nhưng đợt 1 không kéo `sleep-summaries`, nên không có
nguồn nào cho giờ bắt đầu và kết thúc của giấc ngủ trưa. `sleep-daily` chỉ có tổng `napTimeSeconds`.
- Kịch bản: dữ liệu spike có 10/30 ngày ngủ trưa 28–153 phút. `sleep-summaries` có `dailyNapDTOS[]` với
  `napStartTimestampGMT` và `napEndTimestampGMT`, nhưng endpoint này không được kéo. Khi `be-derived` truyền
  `naps: []`:
  - Phút ngủ trưa bị tính là thức. S gần 0 kéo `stress.avg` xuống, và các phút này bị tính vào độ phủ.
  - Năng lượng nạp +1,5/giờ (luật nghỉ) thay vì 0,5 × nạp_ngủ. Với test vector, 0,5 × nạp_ngủ là
    khoảng 4,4/giờ.
  - Kết quả: một giấc trưa 1 giờ thiếu khoảng 3 điểm Năng lượng.
- Khoảng hở này đã có trong mục "còn thiếu" của báo cáo `be-ingest` (`nap.sessions`), nhưng chưa ai nối nó
  với §16 và §17. Cần chốt trước khi mở `be-derived`:
  - hoặc thêm `sleep-summaries` vào đợt 2, khoảng 1 lời gọi khoảng ngày mỗi lần đồng bộ;
  - hoặc ghi rõ v1 bỏ qua ngủ trưa trong Căng thẳng và Năng lượng.

### Nhỏ

**6. Lần kéo chi tiết rỗng hoặc 404 không được ghi lại, nên bị kéo lại ở mọi lần đồng bộ.** Vị trí:
`personal-api-adapter.ts:331`. Buổi tập bị xoá giữa hai lời gọi, hoặc tài khoản Cirqa mà giả lập trả 404
cho buổi có công suất, sẽ tốn 1 lời gọi mỗi buổi mỗi lần đồng bộ, trong 3 ngày còn nằm trong cửa sổ. Số lời
gọi có giới hạn. Muốn tránh thì nhớ các mã đó trong bộ nhớ của lần chạy, hoặc lưu một dấu "không có chi tiết".

**7. `stress.max` có thể là một mẫu đơn lẻ.** Vị trí: `stress.ts:227-243`. Cửa sổ 30 phút chỉ cần một mẫu
được tính. Kịch bản: một mẫu S = 74 nằm giữa hai khoảng vận động thì `max` = 74, dù không có "trung bình 30
phút" nào như vậy. Quy ước số 4 trong báo cáo `be-formulas` đã ghi điều này. Đề nghị đặt số mẫu tối thiểu,
ví dụ ≥ 8/15 mẫu, hoặc ghi rõ trong Spec §16.2 khi tăng phiên bản.

**8. `coveragePct = 0` và `lowWear = true` khi khoảng tính chưa có bước thức nào.** Vị trí: `stress.ts:298, 312`.
Kịch bản: đồng bộ lúc 06:10, ngay sau giờ dậy 06:08. Mọi bước đều nằm trong giấc ngủ, nên màn hiện "Thiếu dữ
liệu đeo" dù dữ liệu đủ. Nên trả `coveragePct` null hoặc không gắn `lowWear` khi `awake === 0`. Cần sửa ở cả
hai phía: hàm tính và hợp đồng.

**9. Thời gian lấp lịch sử tăng gần giới hạn hàng đợi.** Vị trí: `apps/worker/src/queues.ts:126-133`
(`history-backfill` `expireInSeconds: 3600`). Spike đo khoảng 2,8 giây mỗi lời gọi Garmin thật, cộng 2 giây
giãn cách, tức khoảng 4,8 giây mỗi lời gọi. Khúc 30 ngày tăng từ 94 lên 153+ lời gọi, khoảng 12 phút; bốn
khúc mất khoảng 50 phút. Tài khoản tập 2 buổi/ngày có thể vượt 60 phút. Job tiếp tục được từ khúc đang dở,
nên không mất dữ liệu, chỉ tốn thêm một lần thử lại. Nên ghi số đo này vào `docs/pg-boss.md`.

**10. Bản thô chi tiết còn `timeZoneUnitDTO.timeZone` và `metadataDTO.activityImages[].url`.** Hai trường này
không phải toạ độ, nhưng cho biết vùng và có thể là link ảnh có EXIF vị trí. Có thể thêm `activityImages`
vào danh sách khoá bị bỏ.

## Đã đối chiếu với các mục kiểm của đề bài

| Mục kiểm | Kết quả |
|---|---|
| Biên 0,30 | `stress.ts:207, 215`, `energy.ts:167`: `x ≥ 0,30` là vận động |
| 30 phút sau hoạt động | `stress.ts:209`: `t − end ≤ 30 phút`, tính cả phút 30. Phía Năng lượng vẫn rút theo S, khớp test vector |
| Trung vị 5 mẫu | `stress.ts:184, 201-205` |
| Độ phủ 60% | `stress.ts:298, 312` dùng `< 60` |
| Đặt lại sau 24 giờ | `energy.ts:145-154`: đặt lại khi khoảng trống `> 1.440`; đếm nối qua ngày bằng `carry.gapMin` |
| Nạp nghỉ ≥ 20 phút | `energy.ts:111-125` |
| Cửa sổ Năng lượng | Hàm nhận `steps` theo cửa sổ `sleep_start D → sleep_start D+1`; `atWake` tại `mainSleep.end`. Khớp plan và `EnergyDaySchema` |
| Múi giờ, ranh giới ngày | Lưới 2 phút tuyệt đối với UTC+7 cố định. Hai cửa sổ liền nhau không chồng, không hở: `ceil` ở đầu, `<` ở cuối. HRV gắn ngày thức dậy. Buổi tập gắn ngày `startTimeLocal`, với khoảng tra ±1 ngày |
| Thiếu là null, không 0 | Bộ đọc chung (`num`, `nonNeg`, `nonNegInt`, `msToSeconds`, `gramsToKg`) không bao giờ biến trường vắng thành 0. Stress âm thành null. `water_ml = 0` là số Garmin trả, đã ghi trong danh mục |
| RLS | Đủ, xem bảng "Đã kiểm" |
| Migration chạy lại, dữ liệu cũ | Chạy sạch trên database mới. Chỉ `ADD COLUMN` cho phép null và bảng mới, không ghi lại hay đổi dữ liệu cũ. Khoá ngoại `activity_details → activities` dựa trên `activities_natural_key` có sẵn |
| `replaceNormalizedRange` | Upsert trước, xoá dòng cũ sau, cùng `rangeWhere`. Chi tiết buổi tập bị xoá trước buổi tập để đếm đúng. Không thấy xoá ngoài cửa sổ |
| Số lời gọi Garmin | `per-activity` chỉ kéo buổi chưa có bản thô, nên không có vòng lặp vô hạn. Rủi ro còn lại ở phát hiện 3, 6, 9 |
| N+1 | Mỗi bảng ghi theo lô 1.000 dòng; `readKnownActivityDetailIds` là một truy vấn. Không có truy vấn trong vòng lặp |
| Bảo mật log | Đạt |

## Việc trong plan

Các mục đợt 1 của `be-formulas` (#223, #231 hàm thuần, #95 phần tính) và `be-ingest` (#81) đã có code, demo
và báo cáo. Đề nghị điều phối:
1. Giao phát hiện 1 và 2 cho `be-ingest`, hoặc một việc nhỏ trước khi deploy, kèm quyết định PO cho phát
   hiện 2.
2. Giao phát hiện 3 và 4 cho `be-ingest`.
3. Chốt phát hiện 5 trước khi mở `be-derived`.
4. Phát hiện 6–10 làm khi tiện.

## Câu hỏi còn mở

- Phát hiện 2: giữ tên buổi tập nguyên văn, hay bỏ tiền tố địa danh?
- Phát hiện 5: thêm `sleep-summaries` ở đợt 2, hay chấp nhận v1 không tách ngủ trưa trong Căng thẳng và
  Năng lượng?

Status: DONE_WITH_CONCERNS
