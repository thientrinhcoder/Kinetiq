# Review: nhánh `feat/stress-training-readiness` (HEAD `8a50d83`)

Ngày 13/12/2026. Phạm vi: `git diff origin/main...HEAD`, 15 commit, bỏ qua ảnh và evidence. Chỉ đọc, không sửa
code, không chạy migration, không ghi DB.

## Đã chạy để kiểm

| Lệnh | Kết quả |
|---|---|
| `pnpm -r typecheck` | sạch cả 9 gói |
| `pnpm -r lint` | 0 lỗi; 1 cảnh báo ở `apps/web/src/components/garmin/garmin-key-form.tsx:114`, có từ trước, ngoài diff |
| `pnpm --filter @kinetiq/{scoring,contracts,sources,worker,api,web,db} test` | đều xanh (scoring 209 test đạt; phần lớn file của worker, api, db là `it.todo`, kiểu này đã có từ trước) |
| Sinh lại OpenAPI từ `buildOpenApiDocument()` (qua vitest, ghi ra scratchpad) rồi so với `apps/api/openapi.json` | giống hệt |
| Chuỗi `prevId` của snapshot 0013 → 0019, `scores_kind_check` và cột `hrv_status` trong snapshot 0019 | khớp với SQL và `health.ts` |

Đã đối chiếu với đặc tả (§7, §10.5, §16, §19, §20) và có test vector trong code: Readiness 65,631 / 65,241; EWMA
47,966 / ACWR 1,084; bảng luật và biên §19.5; ổn định nhãn 2 ngày. `STRESS.motionReserve` (0,30) là tham số riêng,
`stress.ts` không import `strain.ts` và không đọc `STRAIN`; `trimpMinReserve` chỉ dùng ở `strain.ts:80`. Đạt
quy tắc chủ dự án đã chốt.

## Nghiêm trọng

Không có phát hiện nào ở mức này.

## Cần sửa

### 1. Deploy beta tính lại lịch sử 1.6.0 khi các cột mới còn null; chuẩn hoá lại sau đó không tính lại điểm

Mức độ: cần sửa. Đã xác minh bằng đọc kỹ `apps/worker/src/main.ts:81-95`,
`apps/worker/src/scores/history-recompute.ts:70-84`, `apps/worker/src/sync/renormalize.ts` (không gọi tính lại) và
`docs/deployment-beta.md:131-135` (diff này không sửa tệp đó).

- Migration 0014 và 0018 thêm `activities.training_load` và `daily_metrics.hrv_status`, mọi dòng cũ là null.
  Đồng bộ định kỳ chỉ kéo 3 ngày (`SYNC_WINDOW_DAYS = 3`, `apps/worker/src/handlers/sync-user.ts:11`), nên dòng
  cũ chỉ có giá trị sau khi chạy `renormalize` bằng tay cho từng người và từng khoảng. `daily_vo2max` thì chỉ có
  dữ liệu sau khi gọi lại Garmin.
- Lúc worker khởi động, nó xếp ngay job tính lại lịch sử 1.6.0 (`startHistoryRecomputeOnBoot`). Lúc đó DB beta
  chưa được chuẩn hoá lại.
- Kịch bản: deploy lên beta → `drizzle-kit migrate` → worker khởi động → tính lại toàn bộ lịch sử 1.6.0.
  - Mọi buổi cũ không có `training_load` nên `resolveSessionLoad` lấy TRIMP buổi. Trạng thái tập luyện của cả lịch
    sử tính theo TRIMP và mang cờ `trimp_fallback_used`. Theo §19.6, nhãn của hai nguồn chỉ trùng nhau ở 46% số ngày.
  - `hrv_status` null nên luật 2 (ACWR > 1,3 và HRV xấu) và luật 3 không bao giờ bắt được HRV xấu.
  - VO2 max luôn ở mức "không rõ".
  - Thời gian hồi phục và ACWR của Sẵn sàng tập cũng tính theo TRIMP.
- Sau đó người vận hành chạy `renormalize`. Lệnh này không xếp lại tính điểm. `startHistoryRecompute` thì bỏ qua
  mọi người đã có điểm 1.6.0 (`countScoresAtVersion > 0` trả `has-scores`). Kết quả: lịch sử sai giữ nguyên cho tới
  khi ai đó chạy `scores-recompute-all -- --force`, và không có tài liệu nào nói phải làm vậy.
- Đề xuất:
  - Thêm runbook vào `docs/deployment-beta.md` cho lần deploy này: (a) `renormalize` mọi người trên toàn khoảng có
    `raw_payloads`, (b) backfill VO2 max nếu cần, (c) `scores-recompute-all -- --force`.
  - Hoặc cho lệnh `renormalize` xếp `recompute-scores` cho các ngày nó đổi (`changedPhysiologicalDays` đã có sẵn).

### 2. Ngày đánh dấu tính lại cho Trạng thái tập luyện ít hơn phạm vi bị ảnh hưởng thật

Mức độ: cần sửa ở phần chú thích và hằng số; ảnh hưởng thực tế thấp. Đã xác minh bằng đọc kỹ và tính tay.

- `apps/worker/src/sync/changed-days.ts:9-11,39,142-168`: `TRAINING_FORWARD_DAYS = 27`, với lý do
  "ACWR 28 ngày, cửa sổ VO2 max 28 ngày, phát lại nhãn 14 ngày". Lý do này sai ở hai chỗ:
  - EWMA không có cửa sổ, nên tải của ngày d còn nằm trong mãn tính mãi về sau. Trọng số ở ngày d + 28 là
    (2/29) × (27/29)^28 ≈ 0,0093.
  - Một lần đo VO2 max ở ngày d làm đổi xu hướng VO2 của các ngày d … d + 27. Nhãn hiển thị phát lại 14 ngày,
    nên nhãn của các ngày tới d + 40 có thể đổi theo.
- Kịch bản: chạy `sync-once` hoặc đồng bộ lại thủ công một khoảng cũ, thêm một buổi tải 150 ở ngày d = hôm nay − 30.
  Ở hôm nay − 2 (= d + 28), mãn tính tăng khoảng 1,4. Nếu C ≈ 40 thì ACWR giảm khoảng 3,4%: ACWR 1,02 thành
  0,985, nhãn thô đổi từ "Hiệu quả" sang "Duy trì". Nhưng ngày đó không được đánh dấu tính lại nên dòng đã lưu
  vẫn sai. Đồng bộ định kỳ (cửa sổ 3 ngày, `through` = hôm nay) không gặp lỗi này, vì ngày đổi luôn nằm trong 27
  ngày gần nhất.
- ACWR của Strain từ 1.6.0 cũng dùng chuỗi liền 112 ngày, nhưng đổi mẫu nhịp tim ở ngày d chỉ đánh dấu d và d + 1.
  Ngày d + 2 trở đi giữ `strain.components.load` và Strain mục tiêu cũ, trừ khi chính ngày đó cũng đổi (đồng bộ
  định kỳ gần như luôn đổi ngày hôm nay nên ít gặp).
- Đề xuất: khi `through` có giá trị, mở rộng mọi seed (buổi tập, VO2, HRV, mẫu nhịp tim) tới `through`, hoặc ít
  nhất tới 40 ngày cho VO2. Sửa chú thích cho khớp. Thêm test: VO2 đổi ở d thì d + 40 vẫn được đánh dấu.

## Nhỏ

### 3. Dòng `stress` vẫn được ghi khi cửa sổ thức không có mẫu nào

Đã xác minh bằng đọc kỹ.

- `packages/scoring/src/score-day.ts` (bước 9, `stressRow.samples.length > 0`) kết hợp với
  `apps/worker/src/scores/stress-input.ts:52-60`. `samples` gồm cả mẫu của giấc ngủ đêm trước và lề ±5 phút.
  §16.2 lại ghi "chỉ có dòng khi cửa sổ có ít nhất một mẫu nhịp tim".
- Kịch bản: người dùng chỉ đeo đồng hồ lúc ngủ và tháo ra khi dậy. Dòng `stress` vẫn được ghi với `value` null,
  `coverage` 0, cờ `low_wear_coverage` và có `sleepAvg`. Không làm hỏng gì: Readiness bỏ ngày `avg` null, và API
  hiển thị được `value` null. Nhưng code lệch spec.
- Đề xuất: đếm mẫu trong `[window.start, window.end)` thay vì `samples.length`, hoặc sửa spec để cho phép dòng chỉ
  có `sleepAvg`.

### 4. Mỗi lần tính lại đọc 113–140 ngày bằng truy vấn tuần tự

Đã xác minh bằng đọc kỹ `apps/worker/src/scores/score-store.ts:196-199`.

- Vòng `readStrainInput` giờ chạy từ `hrFrom` (ngày nhỏ nhất − 112) thay cho − 31. Mỗi ngày là một transaction
  với 3 truy vấn, chạy tuần tự.
- Một job đồng bộ chỉ tính lại hôm nay tăng từ khoảng 32 lên 113 transaction. Người dùng mới chưa có dữ liệu cũ
  cũng phải chạy đủ 112 ngày trống.
- Về CPU: mỗi ngày tính `buildStrainTrimpSeries`, gồm 113 lần `computeDayStrain` và `computeBaseline` cho từng
  ngày. `buildTrainingChain` cũng bị dựng hai lần, một trong `scoreTrainingStatusDay` và một trong
  `scoreReadinessDay`.
- Chưa phải lỗi với quy mô gia đình. Đề xuất: đọc gộp `hr_samples`, `activities` và `sleeps` của cả khoảng bằng
  một truy vấn mỗi bảng; dựng chuỗi tải một lần cho mỗi ngày rồi truyền cho cả hai chỉ số.

### 5. Rollback riêng API về image cũ sẽ gây lỗi 500 ở `/api/today` và `/api/scores`

Đã xác minh bằng đọc `origin/main:apps/api/src/scores/score-day.ts`.

- API cũ chọn phiên bản bằng `pickAlgoVersion(..., "1.2.0")`. Ngày chỉ có dòng 1.6.0 (ngày mới đồng bộ sau
  deploy) thì nó chọn 1.6.0, rồi gặp dòng `kind = 'stress'`: `ScoreKindSchema.parse` ném lỗi, trả 500.
- Thứ tự deploy hiện tại (migrate → api → web → worker) tránh được lỗi này khi tiến lên.
  `docs/deployment-beta.md` ("Rollback API hoặc web") thì cho phép đổi riêng digest của API.
- Đề xuất: ghi chú trong tài liệu rằng rollback qua commit này phải rollback cả worker, và các ngày chỉ có dòng
  1.6.0 chỉ hết lỗi khi worker cũ tính lại.
- Web cũ cũng không đọc được `TodayResponse` mới: enum `MetricTileKey` 9 giá trị, `facts` bỏ `caffeineCutoff` và
  `dinnerCutoff`. Vì vậy web và API phải đi cùng nhau.

### 6. Endpoint tuỳ chọn `fitness-age` nuốt lỗi mà không để lại dấu vết

Đã xác minh bằng đọc kỹ `packages/sources/src/garmin/personal-api-adapter.ts:232-238` và `throwForStatus`.

- Mọi mã 4xx trừ 401, 403 của bước đổi token và 429, cùng mọi mã 5xx và lỗi mạng, đều thành
  `UPSTREAM_UNAVAILABLE`, rồi bị bỏ qua mà không ghi log.
- Nếu Garmin đổi đường dẫn và trả 404 vĩnh viễn, ô Tuổi thể lực đứng mãi ở số cũ với `asOfDate` cũ, và không ai
  biết. 401 và 429 vẫn dừng cả lần kéo: đúng thiết kế.
- `vo2max` không được đánh dấu `optional`. Nếu `maxmet` cũng hay trả 504 như `fitness-age` (báo cáo probe mới đo
  `fitness-age`), cả lần đồng bộ sẽ hỏng. Điểm này là nghi ngờ, chưa có số liệu.
- Đề xuất: ghi một dòng log có cấu trúc (endpoint, mã lỗi, không có key) khi bỏ qua; cân nhắc đánh dấu `vo2max`
  là tuỳ chọn.

### 7. Phần mô tả về tính tất định trong `recompute-scores.ts` đã cũ

Đã xác minh bằng đọc.

- `packages/scoring/src/recompute-scores.ts:5-6` vẫn ghi rằng `scoreDay` "chỉ dùng dữ liệu trong [D − 31, D + 1]
  và không đọc điểm đã lưu". Từ nhánh này, `scoreDay` đọc 112 + 28 ngày và đọc `stress` đã lưu qua
  `stressHistory`. Chú thích trong `RecomputeScoresDeps.load` cũng còn ghi "[ngày nhỏ nhất − 31, …]".
- Không phải lỗi chạy. Nhưng người sửa sau có thể dựa vào đó mà cắt bớt khoảng đọc. Đề xuất: sửa chú thích.

## Đã kiểm, không thấy lỗi

- **RLS** của `daily_vo2max` và `daily_fitness_age`: có ENABLE và FORCE, đủ 4 policy, đúng cột `user_id`, theo đúng
  mẫu 0010. Cột mới của `daily_metrics` và `activities` nằm trong policy theo dòng đã có. `isolation:check` đã gieo
  dữ liệu B vào hai bảng mới và băm 14 bảng qua `HEALTH_TABLES`. `rls:check` đọc từ catalog nên tự phủ bảng mới.
- **Ba endpoint mới** (`/api/stress|training-status|readiness/:date`): chỉ lấy mã người dùng từ phiên, lọc
  `user_id` ở mọi truy vấn kể cả khi người gọi là Admin, kiểm ngày bằng `ScoreDatePipe`, và nằm sau guard toàn cục
  (xác thực, chặn đổi mật khẩu, giới hạn tần suất). `components` hỏng thì ném lỗi (500), không trả dữ liệu sai.
- **Migration**: mọi cột mới cho phép null nên CHECK mới không làm hỏng dòng cũ. Mỗi lần nới
  `scores_kind_check` đều DROP rồi ADD trong cùng một migration. Journal có idx 14–19 với `when` tăng dần.
  `normalize` kẹp giá trị trước khi ghi (`intIn`, `nonNegative`, `positive`, `ageYears`) nên không vi phạm CHECK.
- **API mới**: `scoreDayFromStoredRows` và màn Hôm nay lọc bỏ ba kind mới (`inScoreDay`) trước khi chọn phiên bản
  và parse, nên `/api/scores` và `/api/today` không vỡ vì dòng `stress`.
- **Công thức**:
  - Dấu của f_X: z dương cho điểm thấp, đúng.
  - Mốc thức dậy mặc định là 04:00 giờ Việt Nam (`Date.parse(D) − 7h + 4h`).
  - ACWR của Readiness tính đến cuối D − 1, bỏ buổi tập sau giờ dậy.
  - Nền stress 28 ngày lấy đúng `[D − 29, D − 2]`; khoảng đọc `stressHistoryRange` khớp.
  - VO2 đọc từ ngày nhỏ nhất − 40, đủ cho 14 ngày phát lại cộng cửa sổ 28 ngày.
  - Dải theo số đã làm tròn (`readinessBandOf`, `stressBandOf`).
  - `mondayOf` và `daysLeftInWeek` đều tính theo UTC trên chuỗi ngày, nên không lệch múi giờ.
- **Worker**: `recomputeScores` đưa điểm stress vừa tính vào nền của ngày sau trong cùng lần chạy. Job tính lại
  lịch sử chạy từng lô 14 ngày tăng dần và nối tiếp nhau. Thiếu dữ liệu thì trả `null` hoặc bỏ thành phần, không
  ném lỗi.

## Theo dõi kế hoạch

- `plans/261213-1020-stress-training-readiness/plan.md` vẫn ghi `status: pending`, dù code của phase 01–04 đã có
  trong nhánh. Đề nghị người điều phối cập nhật trạng thái; reviewer không sửa tệp kế hoạch.

## Câu hỏi còn mở

1. Lần deploy beta này có chạy `renormalize` cho toàn bộ lịch sử trước khi worker khởi động không, hay sẽ chạy
   `scores-recompute-all -- --force` sau?
2. Garmin `maxmet/daily` có trả 5xx thất thường như `fitness-age` không? Nếu có, nên để `vo2max` là endpoint tuỳ chọn.
