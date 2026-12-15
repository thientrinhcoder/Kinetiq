# Tổng kết tuần và cảnh báo chủ động, 15/12/2026

Nhánh `feat/e8-weekly-summary`, commit cục bộ, chưa push. Phase:
[phase-06](../261215-1908-151-157-e8-recommendations-habit-impact/phase-06-weekly-summary.md). Trạng thái: xong, mọi cổng
xanh. Chưa gửi Telegram thật; `messageText` chỉ được dựng và lưu.

## Route mới

| Route | Ghi chú |
|---|---|
| `GET /api/me/weekly-summaries?limit=4` | `limit` 1–12, mặc định 4. Trả `WeeklySummaryListResponse`, tuần mới nhất ở đầu. Sai thì 400 `VALIDATION_FAILED`. |
| `GET /api/me/proactive-alerts?from=&to=` | Bắt buộc có `from` và `to`, `from` không sau `to`, tối đa 90 ngày. Trả `ProactiveAlertListResponse`, mới nhất trước. |
| `GET /api/me/notification-prefs` | `{ weeklySummaryTime: "21:00" }`; khi chưa có dòng cài đặt thì trả mặc định 21:00. |
| `PATCH /api/me/notification-prefs` | Thân strict `{ weeklySummaryTime }`, chỉ nhận giờ 18:00–23:30 theo bước 15 phút. Dùng lại `isJournalReminderTime` của contracts, tức đúng luật giờ nhắc nhật ký đã kiểm trong code. Trường lạ trả 400. |

Trước đây chưa có route cài đặt thông báo nào chung cho mọi loại tin. `PUT /api/me/journal/settings` chỉ ghi giờ nhắc nhật ký,
nên tôi thêm route mới. Hai schema `NotificationPrefs` và `PatchNotificationPrefsRequest` nằm ở
`apps/api/src/me/weekly-summaries-body.pipe.ts`, không ở contracts, vì contracts không thuộc phase này. OpenAPI đã khai báo cả
bốn route.

## Job tuần

- **Hàm thuần** `buildWeeklySummary` nằm ở `packages/agent/src/weekly/build-weekly-summary.ts`. `@kinetiq/agent` có thêm
  dependency `@kinetiq/scoring`.
  - Hàm gọi `habitImpacts`, lấy tối đa 2 thói quen `clear`, xếp theo |Δ| chia ngưỡng.
  - Hàm gọi `baselineDeviation` để lấy cảnh báo §9.
  - Ba trung bình được làm tròn tới số nguyên ngay trong `summary`.
  - Kết quả đi qua `WeeklySummarySchema`.
- **Chữ tin** do `renderWeeklySummary` ở `packages/agent/src/messages/weekly-message.ts` dựng, theo mẫu ở
  `docs/design/weekly-summary.md` mục 6.
- **Đọc DB** nằm ở `apps/worker/src/weekly/weekly-summary-store.ts`.
  - Đầu vào thói quen dùng lại `readHabitImpactInput`.
  - Giấc ngủ là Sleep Score của Garmin (`sleeps.vendor_score`), theo quyết định của điều phối. Hồi phục và Strain lấy từ
    `scores` theo `pickAlgoVersion`. HRV lấy từ `daily_metrics`.
  - Mọi truy vấn chạy trong `withUserContext` với role member.
  - Ghi bằng upsert theo `(user_id, week_start)`.
- **Lịch:** `runScheduleTick` thêm nhánh tuần `runWeeklySummaryTick`, chỉ chạy ở nhịp `morning` mỗi phút. Nhánh sáng giữ
  nguyên.
  - Ngày khác Chủ nhật thì trả ngay, không đọc DB.
  - Vào Chủ nhật, nhánh này lấy người dùng từ `list_sync_targets()`, rồi đọc giờ đặt và dòng đã có của từng người.
  - Hàm thuần `dueWeeklySummaries` (`schedule/weekly-slots.ts`) chọn ai đến hạn. Một người đến hạn khi đã qua giờ đặt
    (tính tới phút) và chưa có dòng của tuần. Nhờ vậy, worker lỡ nhịp vẫn bắt bù được trong cùng Chủ nhật; sang Thứ Hai
    thì không bù tuần cũ nữa.
- **Hàng đợi `weekly-summary`** (`queues.ts`): job id cố định từ khoá `<user>:<Thứ Hai>:weekly`. Handler ở
  `handlers/weekly-summary.ts`. Môi trường đang chạy phải chạy `queue:migrate` một lần để tạo hàng đợi này.

**Nguồn cảnh báo §9.** Tôi gộp hai nguồn: tính lại bằng `baselineDeviation` và đọc các dòng `proactive_alerts` của tuần.

- Lý do tính lại: `proactive_alerts` chỉ chứa `illness`, `rhr_very_high` và `spo2_low`, và luồng buổi sáng ghi bảng này từ
  nay về sau. Tuần đã qua và ba mã `hrv_low_streak`, `rhr_high_streak`, `resp_high` không có trong bảng.
- Lý do đọc thêm bảng: `baselineDeviation` hiện chưa sinh hai mã khuyên đi khám.
- Hai nguồn được gộp theo cặp (mã, ngày), nên một ngày không bị ghi hai lần.
- Kết quả khớp với lịch sử cảnh báo của màn Hồi phục. API trả `illness` ngày 06/12 và `resp_high`, `illness` của tháng 11;
  tổng kết tuần 30/11–06/12 có `illness (06/12)`, còn tuần 07/12–13/12 không có cảnh báo nào.

**Lệnh chạy tay** (đặt `KINETIQ_DATABASE_URL` trỏ DB thử trước khi chạy):

```
pnpm --filter @kinetiq/worker weekly:run -- --user <email hoặc id> --week 2026-12-07
```

Lệnh in `summary` và `messageText`, thoát mã 1 khi lỗi. Ví dụ tuần không bắt đầu Thứ Hai thì lệnh báo lỗi và nêu Thứ Hai
gần nhất.

## `messageText` thật, tuần 07/12–13/12/2026 (admin, DB `kinetiq_e8_weekly`)

```text
Tổng kết tuần 07/12–13/12/2026

Hồi phục trung bình 68% (tuần trước 57%, +11)
Giấc ngủ trung bình 81 điểm (tuần trước 81, bằng)
HRV trung bình 55 ms (tuần trước 53 ms, +2 ms)
Tổng Strain 51,8
Phút cường độ 206/300 (còn 94)
Ngày đã ghi nhật ký: 0/7
Thói quen: chưa có thói quen nào liên quan rõ
Cảnh báo: không có

Xem trong Kinetiq, mục Nhật ký.
```

Bảng trong tài liệu thiết kế ghi 69%, 44,1 và "chưa đủ số ngày". Bảng đó dựng lúc dữ liệu mới có tới 13/12. Bản chép sang DB
thử lúc 20:02 đã đồng bộ tới 15/12, và đã có đủ ngày 13/12:

- Hồi phục 1.8.0 có 6 ngày, trung bình 68,47.
- Strain 13/12 là 7,70.
- Phút cường độ 13/12 là 9 phút vừa và 11 phút mạnh.

Khi một ngày trong tuần chưa có số phút, `intensityWeek` vẫn là `null` và tin ghi `Phút cường độ: chưa đủ số ngày để tính`.
Có test cho cả hai trường hợp. Tuần 30/11–06/12 cho
`Hồi phục trung bình 57% (tuần trước 79%, −22)`, `Phút cường độ 54/300 (còn 246)` và
`Cảnh báo: Lưu ý Nhiều chỉ số cùng lệch nền (06/12)`.

## Manual test

| Mã | Kết quả |
|---|---|
| MT-E8-API-30 | Đạt. Chạy job cho tuần 07/12 sinh 1 dòng `weekly_summaries`, `messageText` khác rỗng. |
| MT-E8-API-31 | Đạt. Chạy lại vẫn 1 dòng cho tuần 07/12; `generated_at` là của lần sau. |
| MT-E8-API-32 | Đạt. `GET /api/me/weekly-summaries?limit=4` trả 200 với `["2026-12-07","2026-11-30"]`. `limit=13` trả 400. |
| MT-E8-API-33 | Đạt bằng test hàm thuần và bằng `runWeeklySummaryTick` trên DB thử với boss giả: Thứ Bảy 21:00 không ai đến hạn; Chủ nhật 20/12 21:00 có admin. Chủ nhật 13/12 không còn ai vì tuần đó đã có dòng. |
| MT-E8-API-34 | Đạt một phần. Route trả 200; DB thử chưa có dòng `proactive_alerts` vì luồng sáng chưa gộp, nên danh sách rỗng. Tôi chèn tạm một dòng `spo2_low` ngày 12/12: route trả đúng dòng đó, và tổng kết tuần có `Nên kiểm tra với bác sĩ: SpO2 khi ngủ thấp (12/12)`. Sau đó tôi xoá dòng tạm và chạy lại tổng kết. Phần đối chiếu với `scores` để phase kiểm chứng làm khi luồng sáng đã ghi bảng. |

`PATCH` giờ 20:00 trả 200 và lần `GET` sau trả 20:00. Giờ 23:45 trả 400 kèm câu tiếng Việt. Sau khi thử, tôi đặt lại 21:00.

## Kiểm chứng

- DB thử `kinetiq_e8_weekly`:
  - Tạo bằng `CREATE DATABASE … OWNER kinetiq_owner` và cấp quyền bằng `grant-app-privileges.sql`.
  - Migrate 0000–0023 (24 migration).
  - Dữ liệu chép từ `kinetiq` bằng `pg_dump --data-only`. DB `kinetiq` chỉ bị đọc và vẫn 23 migration.
- `isolation:check` trên cổng 5213: 105 route, 249 lượt, 249 đạt, 0 chưa phân loại.
  - Bốn route mới đều đạt: A nhận 200 hoặc 400 và không có dữ liệu của B; khách nhận 401.
  - Lượt kiểm RLS của `weekly_summaries` và `proactive_alerts` đạt.
- `pnpm -r build`, `typecheck`, `lint`, `test` đều trả mã 0.
  - `lint` báo 1 cảnh báo có sẵn ở web.
  - Số test qua: agent 11, worker 73, api 277.
- Tiến trình API thử (cổng 5213) đã tắt; cổng trống.

## Sửa ngoài danh sách tệp, hoặc ở tệp dùng chung (cần điều phối biết)

- **Chỉ thêm dòng** ở các tệp dùng chung: `handlers/index.ts`, `queues.ts`, `me.module.ts`, `isolation-rules.ts`,
  `openapi-document.ts`, `agent/src/index.ts`, `fan-out.ts`, `fan-out.test.ts`. Riêng ở `fan-out.ts`, dòng `return` của
  `runScheduleTick` có thêm trường `weekly`.
- `apps/worker/package.json`: thêm dependency `@kinetiq/agent` và script `weekly:run`.
- `packages/agent/package.json`: thêm dependency `@kinetiq/scoring`; `pnpm-lock.yaml` đổi theo.
- `Dockerfile`: thêm dòng `COPY packages/agent/package.json packages/agent/`, vì worker giờ phụ thuộc agent. Luồng sáng cũng
  sẽ cần đúng dòng này.
- `apps/api/openapi.json` do build sinh lại. Khi gộp với luồng sáng thì nên sinh lại thay vì giải xung đột bằng tay.
- `readDeviationDays` trong worker chép luật `deviationInputsFrom` của `apps/api/src/metrics/recovery-baselines.ts`. API chưa
  dùng lại được vì tệp đó không thuộc phase này. Cách gọn là để API import hàm này từ `@kinetiq/worker`, như đã làm với
  `readHabitImpactInput`.

## Câu hỏi còn mở

- Tin có hai số không lưu nguyên văn trong `summary`: chênh lệch với tuần trước (+11) và mẫu số `/7`. Cả hai theo mẫu thiết
  kế. Chênh lệch được tính trên hai số đã làm tròn trong `summary`, và test số được nới đúng cho hai loại này. Nếu muốn khắt
  khe hơn ("mọi số có nguyên văn"), cần sửa mẫu thiết kế.
- Câu thói quen và cảnh báo trong tin lệch nhẹ so với mẫu thiết kế:
  - Thói quen dùng nguyên câu "liên quan tới" của §10.7, không dùng dạng "trong 21 lần …".
  - Cảnh báo ghi "HRV thấp hơn mức nền", không ghi "3 ngày liền", để không có số ngoài `summary`.
  - Thiết kế cần xác nhận hai điểm này.
- Schema `NotificationPrefs` hiện ở API. Nếu web cần màn đặt giờ tổng kết tuần thì nên chuyển sang contracts.
