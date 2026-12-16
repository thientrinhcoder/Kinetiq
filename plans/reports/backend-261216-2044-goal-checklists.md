# Backend: bảng kiểm liều tập tuần và ba mục tiêu thể lực

Ngày 16/12/2026 · Nhánh `claude/brave-hamilton-5e1677` · Đặc tả: `plans/261216-1942-hr-zone-goals-and-guidance/phase-03-goal-checklists.md`
· Trạng thái: xong, chưa push.

## Commit

| Commit | Nội dung |
|---|---|
| `7f78b34` | feat(contracts): `TrainingChecklist*`, lý do `vo2max_due`, `build_load`, `facts.checklist?`, `WeeklySummary.checklist?` |
| `dd65b12` | feat(scoring): `trainingChecklist()`, nhánh Biohacking/Tăng cường của `zoneGuidance`, kê 4 × 4, dòng giờ kết thúc, nhắc sức mạnh |
| `339248b` | fix(scoring): VO2max của bảng kiểm làm tròn 0,1 |
| `8d3d197` | feat(agent,worker): đọc môn, giờ, thời lượng, giờ ngủ, VO2max; tổng kết tuần và dòng Telegram |
| `27a9335` | chore(api): sinh lại `openapi.json` |
| `cfa1de5` | docs(spec): §10.2, §10.5a, §10.10, §13, §14 |

Không đổi DB schema, không đụng `apps/web` (typecheck và test web vẫn xanh, không cần sửa fixture).

## Hợp đồng cho frontend (`@kinetiq/contracts`)

```ts
TRAINING_CHECKLIST_CODES = ["intensity_minutes", "zone2_minutes", "zone2_long_sessions",
                            "vo2max_sessions", "strength_sessions", "hard_late_sessions"]
TRAINING_CHECKLIST_ITEMS: Record<TrainingGoal, readonly TrainingChecklistCode[]>
  // maintain, improve: ["intensity_minutes", "strength_sessions"]
  // biohack: ["zone2_minutes", "zone2_long_sessions", "vo2max_sessions", "strength_sessions", "hard_late_sessions"]

TrainingChecklistItem = { code: TrainingChecklistCode, done: int ≥ 0, target: int ≥ 0, unit: "min" | "session", met: boolean }
TrainingChecklist = {
  goal: TrainingGoal,
  weekStart: "YYYY-MM-DD",          // Thứ Hai
  items: TrainingChecklistItem[],   // đúng thứ tự TRAINING_CHECKLIST_ITEMS[goal]
  vo2max: { value: number | null, trend: "up" | "flat" | "down" | "unknown" },
}
// hard_late_sessions: target 0, met khi done = 0 (giới hạn trên). Mục khác met khi done ≥ target.
// Hàm: trainingChecklistUnit(code), trainingChecklistMet(code, done, target).

ZoneGuidance.reason thêm "vo2max_due" | "build_load"
RecommendationFacts.checklist?: TrainingChecklist | null   // GET /api/today → recommendation.facts.checklist
WeeklySummary.checklist?: TrainingChecklist | null         // GET /api/me/weekly-summaries
```

Dòng cũ không có `checklist` vẫn parse. Với `biohack`, `zoneGuidance.targetPct`/`actualPct` vẫn có (web không hiện bảng %).

Nhãn tiếng Việt dùng lại được từ `@kinetiq/scoring`:

- `TRAINING_CHECKLIST_LABELS`: Phút cường độ · Vùng 2 · Buổi vùng 2 dài · Buổi VO2max · Buổi sức mạnh · Buổi nặng sát giờ ngủ.
- `VO2_TREND_LABELS`: `up` "đang tăng", `flat` "ổn định", `down` "đang giảm", `unknown` `null` (không nêu xu hướng).
- `zoneGuidanceTodayLine(g, checklist)`, `zoneGuidanceNextWeekLine(g, checklist)`: truyền thêm `checklist` để Biohacking
  nói theo liều tập.

## Hành vi

- `trainingChecklist()` (`packages/scoring/src/recommend/training-checklist.ts`): tuần Thứ Hai tới ngày xem; vùng là số
  giây Garmin; buổi dài ≥ 45 phút và ≥ 50% vùng 2; VO2max ≥ 10 phút vùng 5; sức mạnh theo `sportKind = "strength"`;
  buổi nặng sát giờ ngủ: ≥ 10 phút vùng 4–5 và giấc ngủ chính đầu tiên bắt đầu sau khi buổi kết thúc (trong 24 giờ)
  cách < 3 giờ. VO2max gần nhất trong 28 ngày, xu hướng bằng `vo2Trend` của trạng thái tập luyện.
- `zoneGuidance`: an toàn trước (giữ sức/đỏ → 1, ACWR > 1,3 → `load_high`, vàng → `yellow`); Biohacking có bảng kiểm:
  chưa có buổi VO2max và hôm qua không có buổi nặng → 5 `vo2max_due`; vùng 2 hay buổi dài chưa đạt → 2 `base_deficit`;
  còn lại → 2 `balanced`. Tăng cường ACWR < 0,8 → 2 `build_load`. Còn lại theo phân bố như trước.
- Kê bài: vùng 5 `… 40–45 phút vùng 5 (…): khởi động 10 phút, 4 hiệp × 4 phút, nghỉ 3 phút vùng 1–2 giữa hiệp`; Biohacking
  vùng 2 45–60 phút; `build_load` vùng 2 75–90 phút `để kéo tải tập lên dần`.
- Bản sáng thêm: `Kết thúc trước 19:30 để không ảnh hưởng giấc ngủ` (bắt buộc, khi `vo2max_due`, buổi vẫn vùng 5 sau lớp
  an toàn, có giờ nên đi ngủ); `Nói chuyện được thành câu, thở bằng mũi` (Biohacking vùng 2); `Tuần này còn thiếu 1 buổi
  sức mạnh` (mọi mục tiêu, Thứ Sáu–Chủ nhật, không giữ sức).

## Mẫu đầu ra

Bản sáng, Biohacking, Thứ Sáu 11/12 dải xanh, giờ ngủ 22:30 (test `advice.test.ts`):

```
Chạy bộ 40–45 phút vùng 5 (169–188 nhịp/phút): khởi động 10 phút, 4 hiệp × 4 phút, nghỉ 3 phút vùng 1–2 giữa hiệp
Kết thúc trước 19:30 để không ảnh hưởng giấc ngủ
Mục tiêu Biohacking: tuần này chưa có buổi VO2max; hôm nay 4 × 4 phút vùng 5
Tuần này còn thiếu 1 buổi sức mạnh
```

Hôm qua có buổi nặng: `Chạy bộ 45–60 phút vùng 2 (119–138 nhịp/phút) để xây nền hiếu khí`, `Mục tiêu Biohacking: vùng 2
tuần này 30/180 phút, buổi vùng 2 dài 0/3; hôm nay ưu tiên vùng 2`, `Nói chuyện được thành câu, thở bằng mũi`.

Tổng kết tuần 07/12 với mục tiêu biohack, chạy hàm thuần trên dữ liệu thật đọc từ `kinetiq-postgres` (không ghi DB;
thói quen và cảnh báo tính lại từ lệch nền để rỗng trong lần chạy này, nên hai dòng đó khác bản thật):

```
Tổng kết tuần 07/12–13/12/2026

Hồi phục trung bình 68% (tuần trước 57%, +11)
Giấc ngủ trung bình 81 điểm (tuần trước 81, bằng)
HRV trung bình 55 ms (tuần trước 53 ms, +2 ms)
Tổng Strain 51,8
Phút cường độ 122/150 (còn 28)
Theo vùng tim: Z1 80 · Z2 54 · Z3 36 · Z4 25 · Z5 7 phút
Liều tập tuần này (Biohacking):
Z2 54/180 phút: chưa đạt
Buổi Z2 dài 0/3: chưa đạt
Buổi VO2max 0/1: chưa đạt
Buổi sức mạnh 1/2: chưa đạt
Buổi nặng sát giờ ngủ 0: đạt
VO2max 54,5 (đang tăng)
Tuần sau (mục tiêu Biohacking): thêm buổi hiệp ngắn Z5, tuần này chưa có buổi VO2max
Ngày đã ghi nhật ký: 0/7
Thói quen: chưa có thói quen nào liên quan rõ
Cảnh báo: không có

Xem trong Kinetiq, mục Nhật ký.
```

`checklist` khớp đúng ví dụ của đặc tả (54/180, 0/3, 0/1, 1/2, 0, VO2max 54,5). Bản sáng Biohacking trên dải và ACWR thật:
09/12 (75,5 xanh, ACWR 1,00), 11/12 (68,7 xanh, 0,77), 12/12 (93,3 xanh, 1,04), 15/12 (85,1 xanh, 0,82) đều `vo2max_due`
vì tuần chưa có buổi ≥ 10 phút vùng 5. Ngày 15/12 xu hướng VO2max `unknown`: hai lần đo trong 28 ngày (08/12, 13/12) cách
nhau dưới 7 ngày.

Hồ sơ người dùng không bị đổi: không có dòng `profiles` nào được ghi. Sao lưu trước khi chạy:
`/private/tmp/claude-501/s/994028678954/scratchpad/kinetiq-before-checklist.dump` (884.644 byte).

## Kiểm thử

- `pnpm -r typecheck`: sạch. `pnpm -r lint`: 0 lỗi, 1 cảnh báo có sẵn ở `apps/web` (không đụng tới).
- `pnpm -r test`: contracts 113, db 21, sources 40, scoring 312, agent 38, worker 97, api 299, web 639, garmin-fake 1, đều qua.
- `recommend:demo`: 89 ca, 0 FAIL.
- Test mới: `training-checklist.test.ts` (15: tuần thật, từng mục kể cả biên 45 phút/50%/9 phút/3 giờ, ba mục tiêu, lỗi đầu
  vào), `zone-guidance.test.ts` (+14: `vo2max_due`, `base_deficit`, `balanced`, `build_load`, an toàn đứng trước, câu sáng và
  tuần), `prescription.test.ts` (+3), `advice.test.ts` (+5: 4 × 4 và giờ kết thúc, vùng 2 kèm câu tự kiểm, nhắc sức mạnh),
  `build-weekly-summary.test.ts` (+3: tuần thật Biohacking, bộ kiểm số của tin, Duy trì), `weekly-message.test.ts` (+2),
  contracts (+4), API `recommend-input.test.ts` (+2).

## Lệch so với đặc tả

- Câu buổi 4 × 4 dài hơn câu cũ (thêm khởi động và nghỉ vùng 1–2); một kỳ vọng cũ ở `prescription.test.ts` được sửa theo.
- Dòng `Tuần này còn thiếu … buổi sức mạnh` áp cho cả ba mục tiêu (bảng kiểm nào cũng có mục sức mạnh), không áp ở ngày
  giữ sức (ốm, cảnh báo, đỏ, chuỗi Strain cao).
- `build_load` kê vùng 2 75–90 phút (đặc tả chỉ nói "buổi dài hơn"); tham số `RECOMMEND.zoneGuidance.buildLoadSessionMin`.
- Biohacking `balanced` cũng kê vùng 2 45–60 phút như `base_deficit`.
- Biohacking thiếu bảng kiểm (không xảy ra ở luồng thật) thì theo phân bố như trước, để test và dữ liệu cũ không đổi.
- Tin Telegram dùng `Z2` thay cho `Vùng 2` và chữ `đạt` / `chưa đạt` thay cho `✓/✗` (tin không dùng ký hiệu; số dính chữ
  không bị bộ kiểm số đọc). Mục `intensity_minutes` không lặp trong khối bảng kiểm vì đã có dòng `Phút cường độ`.
- Thứ tự dòng tuỳ chọn của bản sáng Biohacking: dòng vùng tim, câu tự kiểm, nhắc sức mạnh, rồi dòng phút cường độ.
- Không chạy được `advice:run`/`weekly:run` vì không đọc được `DATABASE_URL` (tệp `.env` của repo chính bị chặn); kiểm tra
  dữ liệu thật bằng hàm thuần trên số đọc qua `docker exec … psql`.

## Câu hỏi còn mở

- Có muốn nhắc buổi sức mạnh chỉ cho Biohacking (đặc tả đặt dòng này dưới mục Biohacking) thay vì cả ba mục tiêu không?
