# Báo cáo: lời khuyên theo khung giờ, sinh buổi sáng, lớp lọc an toàn, API hồ sơ an toàn

Nhánh `feat/e8-daily-advice`, đã gộp `feat/e8-recommendations` (gồm luồng tổng kết tuần). Trạng thái: xong.

## Kết quả

- `GET /api/today` có thêm trường `advice` (`DayAdvice`) theo khung giờ. Trường `recommendation` giữ nguyên.
- Worker sinh bản sáng sau lượt đồng bộ trước tin sáng. Bản này upsert vào `recommendations`. Khi có cảnh báo khuyên đi
  khám hoặc dấu hiệu ốm, worker upsert thêm `proactive_alerts` kèm `message_text`.
- Có `ANTHROPIC_API_KEY` thì Claude viết lại lời. Bản do Claude viết phải qua hợp đồng, bộ kiểm số và danh sách chữ cấm;
  trượt bước nào thì dùng bản luật. Thiếu khoá thì `source = 'rules'` và không gọi mạng.
- Thêm `GET` và `PUT /api/me/agent-profile`. `PUT` xoá bản sáng đã lưu của hôm nay, nên màn Hôm nay dựng lại bài tập theo
  hồ sơ mới ngay lần đọc sau.
- Cảnh báo mới `rhr_very_high` và `spo2_low` (§9). `temp_high` ghi vào `skipped` với lý do "Chưa có số đo nhiệt độ da".

## Route

| Route | Ghi chú |
|---|---|
| `GET /api/today?date=YYYY-MM-DD&window=morning\|training\|evening` | `window` bỏ trống là khung hiện tại. Khung chưa tới thì 400, `details[0].path = "window"`. Ngày đã qua chỉ có `evening`. |
| `GET /api/me/agent-profile` | Chưa lưu thì trả mặc định với `updatedAt: null` |
| `PUT /api/me/agent-profile` | Thay cả hồ sơ. Trường lạ, ghi chú 81 ký tự, hoặc `pregnant` với hồ sơ nam thì 400 |

## Ví dụ thật (DB thử `kinetiq_e8_advice`, admin, ngày 12/12/2026)

Khung `morning` (giờ giả 07:30, đọc bản worker đã lưu, `source = rules`):

```
headline: "Hồi phục tốt: tập vừa đến cao", availableWindows: ["morning"]
training   ["Buổi chất lượng theo môn quen 45–60 phút vùng 4 (151–169 nhịp/phút)", "Còn thiếu 125 phút cường độ để đạt 300 phút tuần này"]
           chip: Hồi phục 93% · Tải 7/28 ngày 1,04 · Strain mục tiêu 13,7–16,7 · Cường độ tuần 175/300 phút
nutrition  ["Uống khoảng 3.125 ml nước", "Ăn bữa có tinh bột và đạm 1–2 giờ trước buổi tập", …]  chip: Nước 3.125 ml · Cân nặng 67,5 kg · Mỗi kg 30 ml
sleep      ["Đi ngủ lúc 22:30 để đủ 8g30p", "Nợ ngủ 1g33p: lên giường sớm hơn 30 phút trong 3 đêm tới", …]
recovery   ["Chưa cần ngày nghỉ; giữ nhịp sinh hoạt như hôm qua"]  chip: HRV đêm qua 64 ms · Nền HRV 54 ms · Nhịp tim nghỉ 46 bpm · Nền 52 bpm
stress     ["Căng thẳng hôm qua thấp, chưa cần bài thở riêng"]
habits     ["Chưa có thói quen nào đủ dữ liệu để thấy liên quan. Ghi nhật ký tối nay để bắt đầu so sánh"]
```

Khung `training` (giờ giả 16:30): `headline` là "Còn 2,5 Strain nữa là tới mục tiêu". `prescription.strainSoFar` bằng
11,2, khớp `scores.strain.value` 11,2 của cùng phản hồi. Các chip là `Strain đã đạt 11,2`, `Strain mục tiêu 13,7–16,7`
và `Còn thiếu 2,5`.

Khung `evening` (giờ giả 21:30):

- `headline`: "Strain 11,2, dưới mục tiêu 13,7". `sections` rỗng, `prescription` null.
- `summary`:
  - Số trong ngày: `steps` 6442, `intensityWeek` 175/300 (còn 125), `stressAvg` 47, `energyNow` 42, `journal` "missing",
    `bedtime` "22:30".
  - `activities`: Strength Training lúc 09:17, 93 phút, Strain 8,2; Quan 2 Walking lúc 17:30, 17 phút, Strain 0,7.

Các ca biên khác:

- Lúc 06:30 ngày 13/12, `date=2026-12-13` trả `advice.date = 2026-12-12`, khung `evening`. Gọi kèm `window=morning` thì
  nhận 400 "Chưa tới khung buổi sáng: khung này mở từ 07:00.".
- Lúc 07:30, gọi `window=evening` thì nhận 400 "Chưa tới khung tổng kết tối: khung này mở từ 21:00.".
- Ngày 11/12 chỉ có `evening`: headline "Strain 1,2, dưới mục tiêu 11,7", `bedtime` null.

Tin Telegram dựng từ bản sáng đã lưu (`renderMorningMessage`), hiện chưa gửi:

```
Sáng 12/12/2026 · Hồi phục 93%
Hồi phục tốt: tập vừa đến cao

Hoạt động: Buổi chất lượng theo môn quen 45–60 phút, vùng 4 (151–169 nhịp/phút), Strain mục tiêu 13,7–16,7. Còn thiếu 125 phút cường độ để đạt 300 phút tuần này.
Dinh dưỡng và nước: Uống khoảng 3.125 ml nước. …
…
Viết theo luật. Không thay lời khuyên của bác sĩ.
```

Cảnh báo chủ động được thử trên DB thử. Tôi tạm đặt SpO2 hai đêm 11/12 và 12/12 thành 89 và 88, rồi chạy job hai lần.
Kết quả có 1 dòng `recommendations` và 1 dòng `proactive_alerts` (`spo2_low`). Headline đã lưu là "Nên kiểm tra SpO2 với
bác sĩ", Strain mục tiêu tối đa 8. `message_text` của dòng cảnh báo:

```
Kinetiq · 12/12/2026
Nên kiểm tra với bác sĩ: SpO2 khi ngủ 89% → 88% hai đêm liền, dưới mức 90%.
Đồng hồ đo ở cổ tay có sai số; hôm nay chỉ vận động nhẹ.
```

Sau khi thử, tôi trả số SpO2 về 97 và 98, xoá dòng cảnh báo tạm và chạy lại job.

Hồ sơ an toàn được thử qua API ở giờ giả 07:30:

- `PUT` với thuốc chẹn beta, tăng huyết áp và đầu gối trả 200. `GET` sau đó trả đúng hồ sơ vừa lưu.
- Màn Hôm nay dựng lại bản sáng có 3 dòng `safety`. Bài tập đổi thành `Đạp xe` 45–60 phút, gắng sức 5–6/10, vùng 3.
- Ghi chú 81 ký tự trả 400 "Ghi chú chấn thương dài 1–80 ký tự.".
- Tôi tạm tạo hồ sơ giới tính nam. Gửi `pregnant` trả 400 "Hồ sơ giới tính nam không đặt được thai kỳ". Sau đó tôi xoá
  dòng tạm và đặt lại hồ sơ mặc định.

## QA ép khung giờ thế nào

- Tham số `window` cho phép xem lại khung đã tới. Ví dụ lúc 21:30, `window=morning` trả bản sáng.
- Biến `KINETIQ_NOW` giả giờ server, ví dụ `KINETIQ_NOW=2026-12-12T16:30:00+07:00 pnpm --filter @kinetiq/api start`.
  - Biến chỉ có hiệu lực khi `NODE_ENV` khác `production`. Giá trị sai dạng bị bỏ qua.
  - Giờ giả áp cho cả ngày mặc định của `date` và khung hiện tại.

## Chạy job buổi sáng bằng tay

```
pnpm --filter @kinetiq/worker advice:run -- --user <email hoặc id> --date 2026-12-12 [--print]
```

- Lệnh upsert theo khoá tự nhiên, nên chạy lại không thêm dòng.
- Mặc định lệnh chỉ in nguồn, lý do dùng bản luật và mã cảnh báo. `--print` in thêm lời khuyên và chữ tin ra màn hình,
  không ghi log.

Khi chạy theo lịch, lượt `sync-user` trước tin sáng xếp job `generate-advice` với id cố định `<user>:<ngày>:morning`.
Lượt trước tin sáng là `runTrigger = morning`, hoặc lượt mốc cố định trùng mốc tin sáng, ví dụ tin 06:15 với mốc 06:00.
Job chờ `recompute-scores` của cùng lượt bằng cách ném lỗi và được thử lại sau 30 giây, tối đa 10 lần. Môi trường đang chạy
cần chạy `queue:migrate` một lần để tạo hàng đợi `generate-advice`.

## Kiểm chứng

- `pnpm -r build`, `typecheck`, `lint` và `test` đều trả mã 0. `lint` còn 1 cảnh báo có sẵn ở web. Số test qua: scoring
  240, agent 31, worker 82, api 292, contracts 101.
- DB thử `kinetiq_e8_advice`:
  - Tạo bằng `CREATE DATABASE … OWNER kinetiq_owner` và cấp quyền bằng `grant-app-privileges.sql`. Không dùng `db:setup`.
  - Migrate 0000–0023 (24 migration).
  - Dữ liệu chép từ `kinetiq` bằng `pg_dump --data-only`. DB `kinetiq` chỉ bị đọc và vẫn 23 migration.
- `isolation:check` trên cổng 5212: 107 route, 253 lượt, tất cả đạt.
  - `GET /api/me/agent-profile`: A nhận 200 với hồ sơ mặc định, không thấy hồ sơ của B. Khách nhận 401.
  - `PUT /api/me/agent-profile`: thân mang mã của B nhận 400. Khách nhận 401.
  - Lượt RLS: A thấy 0 dòng `agent_profiles`, `recommendations` và `proactive_alerts` của B.
- Mọi tiến trình API thử đã tắt; cổng 5212 trống.

## Sửa ngoài danh sách tệp (cần điều phối biết)

- Mã đọc dữ kiện dùng chung được chuyển sang `apps/worker/src/advice/`, xuất từ `@kinetiq/worker`, để worker và API cùng
  `facts`. Các tệp API sau giờ chỉ xuất lại mã từ worker hoặc gọi `readDayFacts`:
  - `today/today-reads.ts`, `metric-tiles.ts`, `today-activities.ts`, `recommend-input.ts`, `intensity-week.ts`,
    `today-derived.ts`;
  - `scores/score-day.ts`;
  - `metrics/derived-days.ts`; `readStressSummaries` vẫn ở API.
  - Test cũ không phải sửa.
- `apps/worker/src/handlers/sync-user.ts`: handler gọi `queueMorningAdvice` sau mỗi lượt. Lỗi ở bước này chỉ ghi log,
  không làm hỏng lượt đồng bộ.
- `apps/worker/package.json`: thêm lệnh `advice:run`. `packages/agent/package.json`: thêm `zod`.
- `packages/scoring/src/recommend/prescription.ts`: xuất `activityName`.
- Tệp dùng chung chỉ được thêm dòng: `queues.ts`, `handlers/index.ts`, `me.module.ts`, `isolation-rules.ts`.
- `Dockerfile` không sửa vì nhánh tích hợp đã có dòng `packages/agent`.

## Ghi chú

- Không tìm thấy skill `claude-api` trong máy. Bộ viết theo mẫu `apps/api/src/me/lab-extract-claude.reader.ts`: dùng
  `output_config.format` dạng `json_schema`, hạn 30 giây, thử lại 1 lần, xử lý `stop_reason`. Chưa gọi Claude thật
  (MT-E8-API-09 hoãn vì không có khoá).
- Log của bộ viết và của job chỉ có mã người, ngày, nguồn, lý do và mã HTTP hoặc mã Postgres. Không log `message` của
  lỗi truy vấn, vì lỗi đó kèm tham số.
- `boxing` chưa có tên môn tiếng Việt trong `sportLabel`, nên nhãn bài tập là "Buổi chất lượng theo môn quen". Cần thêm
  tên môn ở bảng môn của scoring.
- Lớp lọc an toàn cho Strain mục tiêu `{min: 12, max: 12}` khi có bệnh tim mạch. Đây là hành vi sẵn có, nên xem lại cách
  hiển thị "12–12".
- Chú thích ở `packages/scoring/src/baseline-deviation.ts` nói chưa có `rhr_very_high`; câu này nay đã cũ.
- `stress-energy-demo.ts` và `recommend-demo.ts` của scoring in danh sách `skipped`. Danh sách này nay có thêm
  `temp_high`.
