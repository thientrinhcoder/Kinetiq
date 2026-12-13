# @kinetiq/garmin-fake

Máy chủ HTTP giả lập Garmin Connect Personal API cho kiểm thử cục bộ. Phát lại JSON spike
(`data/spike/<tài khoản>`, do `tools/garmin-spike/pull.ts` ghi) theo endpoint và ngày, và tạo được
các ca lỗi không tái hiện được với Garmin thật: key hết hạn, 429, 5xx, đứt kết nối.

## Chạy

```sh
GARMIN_FAKE_DATA_DIR="/đường/dẫn/repo-chính/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="fake-key-owner-0000000000000001,fake-key-second-000000000000002" \
pnpm --filter @kinetiq/garmin-fake start
```

Hoặc chép `.env.example` thành `.env` trong thư mục này. Trong worktree, `data/` chỉ có ở repo chính
nên dùng đường dẫn tuyệt đối. Dữ liệu spike là dữ liệu cá nhân: chỉ đọc, không chép vào repo.

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `GARMIN_FAKE_DATA_DIR` | (bắt buộc) | Thư mục JSON spike |
| `GARMIN_FAKE_VALID_KEYS` | (bắt buộc) | Key thử hợp lệ, cách nhau bởi dấu phẩy |
| `GARMIN_FAKE_PORT` | `4639` | Cổng |
| `GARMIN_FAKE_HOST` | `127.0.0.1` | Địa chỉ lắng nghe |
| `GARMIN_FAKE_MODE` | trống | Chế độ lỗi chung lúc khởi động |
| `GARMIN_FAKE_TOKEN_TTL_SEC` | `86400` | Hạn token (Garmin: 24 giờ) |
| `GARMIN_FAKE_CIRQA_KEYS` | trống | Key (nằm trong `GARMIN_FAKE_VALID_KEYS`) của tài khoản chỉ có Cirqa |

Adapter trỏ vào đây bằng `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4639`.

## Endpoint hỗ trợ

`POST /personalapitoken-service/personal-api/personal-api-key/token` (header `Authorization: ApiKey <key>`,
trả token dạng JWT có `exp`), và với `Authorization: Bearer <token>`: `dailysummaries`,
`dailySleepSummariesByDate`, `bodyBattery/reports/daily`, `hrv/daily/{s}/{e}` (lọc theo ngày trong
khoảng); `dailySleep`, `dailyHeartRate`, `hrv/{ngày}`, `fitnessage/v2/{ngày}` (theo ngày, 204 khi không có); tìm hoạt động
(phân trang `start`/`limit`); chi tiết hoạt động; `biometric-service/heartRateZones/v2` (tĩnh, không
theo ngày: phát lại `heart-rate-zones/static.json`, 204 khi không có). Endpoint khác trả 404.

Chỉ số mở rộng:

| Đường dẫn | Dữ liệu |
|---|---|
| `usersummary-service/stats/stress/daily/{s}/{e}` | `daily-stress` của spike lọc theo ngày; khoảng dài hơn 7 ngày trả 400 như Garmin |
| `wellness-service/wellness/daily/spo2acclimation/{ngày}` | `spo2-daily/<ngày>.json`, 204 khi không có |
| `metrics-service/metrics/maxmet/daily/{s}/{e}` | `vo2max` của spike lọc theo `generic.calendarDate` |
| `fitnessage-service/fitnessage/v2/{ngày}` | `fitness-age/<ngày>.json`, 204 khi không có (spike chỉ có 14/11/2026) |
| `weight-service/weight/range/{s}/{e}` | Tổng hợp theo ngày (`synthetic.ts`): mỗi ba ngày một lần cân, khối lượng tính bằng gam |
| `periodichealth-service/menstrualcycle/summary/{ngày}` | Tổng hợp: chu kỳ 28 ngày chứa ngày đó, mốc 03/10/2026 |

Cân nặng và chu kỳ là số tổng hợp suy ra từ ngày (spike chưa có số thật), cùng ngày luôn cho cùng payload.

## Tài khoản chỉ có Cirqa

Key trong `GARMIN_FAKE_CIRQA_KEYS` dùng cùng spike nhưng bỏ dữ liệu Cirqa không đo được: VO2 max trả
`[]`, tìm hoạt động bỏ buổi có `avgPower` (chi tiết của buổi đó trả 404), cân nặng rỗng, chu kỳ trả 204.

## Chế độ lỗi

Cú pháp: các mục cách nhau bởi dấu phẩy.

| Mục | Hành vi |
|---|---|
| `expire-after-token` | Key coi như hết hạn: token đã cấp bị 401, đổi token mới cũng bị 401 |
| `rate-limit=N` | N lời gọi kế tiếp trả 429 kèm `Retry-After` |
| `retry-after=S` | Số giây trong `Retry-After` (mặc định 60); `none` để không gửi header |
| `retry-after-date` | Gửi `Retry-After` dạng ngày giờ HTTP (bây giờ + S giây) thay cho số giây |
| `fail-after=N` | N lời gọi kế tiếp bình thường, sau đó đóng kết nối mọi lời gọi |
| `server-error-after=N` | N lời gọi kế tiếp bình thường, sau đó trả 503 |
| `overlap-activity` | Chế độ dữ liệu, không phải lỗi: sau mỗi buổi trong kết quả tìm hoạt động chèn một buổi `stop_watch` của "thiết bị thứ hai" (`activityId` + 1.000.000.000.000, `distance = 0`, bắt đầu sớm 2 phút, dài hơn 7 phút, giây theo vùng giữ nguyên). Dùng cho ca buổi tập trùng giờ (MT-40-14, MT-41) |
| `late-hr=YYYY-MM-DD` | Chế độ dữ liệu về muộn: `dailyHeartRate` của ngày đó trả bản khác spike (mọi mẫu ở nửa sau mảng, khoảng 12:00–24:00, tăng 1 nhịp/phút), ngày khác giữ nguyên. Tắt chế độ thì về bản spike. Dùng cho MT-46 |
| `drop-activity=YYYY-MM-DD` | Chế độ dữ liệu: tìm hoạt động bỏ mọi buổi có `startTimeLocal` thuộc ngày đó (giả lập xoá buổi trên Garmin Connect); kết hợp được với `overlap-activity` |
| `detail-error=ID` | Chi tiết buổi tập mã `ID` (`/activity-service/activity/ID`) luôn trả 500, lời gọi khác bình thường: giả lập một buổi lỗi cố định phía Garmin |
| `reset` | Bỏ chế độ (không kèm key: bỏ hết; kèm key: bỏ chế độ riêng của key) |

Đặt lúc chạy (chỉ nhận từ máy cục bộ). Có `key` thì chế độ chỉ áp cho key đó, key khác chạy bình thường:

```sh
curl -s -XPOST localhost:4639/__fake/mode -d '{"mode":"rate-limit=2,retry-after=120"}'
curl -s -XPOST localhost:4639/__fake/mode -d '{"mode":"expire-after-token","key":"fake-key-owner-0000000000000001"}'
curl -s -XPOST localhost:4639/__fake/mode -d '{"mode":"overlap-activity"}'   # chèn buổi trùng giờ
curl -s -XPOST localhost:4639/__fake/mode -d '{"mode":"rate-limit=100,retry-after=20,retry-after-date","key":"fake-key-owner-0000000000000001"}'
curl -s -XPOST localhost:4639/__fake/mode -d '{"mode":"late-hr=2026-11-10,drop-activity=2026-11-10"}'   # hôm kia đổi
curl -s localhost:4639/__fake/mode            # chế độ hiện tại và bộ đếm
curl -s localhost:4639/__fake/requests        # lời gọi gần nhất (giờ, đường dẫn, mã, mã key)
curl -s -XDELETE localhost:4639/__fake/requests
```

Log và trang quản trị chỉ ghi mã key (8 ký tự đầu SHA-256), không bao giờ ghi key hay token.
