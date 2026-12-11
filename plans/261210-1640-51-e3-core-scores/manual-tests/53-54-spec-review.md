# Manual test #53, #54: duyệt đặc tả và ca biên (PO)

AC #53: đặc tả §2–§11 có checklist duyệt, chủ dự án ký; mọi thay đổi theo §12. AC #54: mỗi ca biên (đêm
thiếu dữ liệu, ngủ trưa, ca đêm, lệch múi giờ khi đi xa, đổi thiết bị) có quy tắc và ví dụ trong đặc tả.

Tài liệu kiểm: [`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md)
mục 2.1, 3.2, [`reports/po-spec-signoff.md`](../reports/po-spec-signoff.md). Đối chiếu bằng hàm thật:
`physiologicalDayWindow`, `napUnionSeconds` (`packages/sources/src/garmin/merge-devices.ts`),
`normalizeGarmin` (`packages/sources/src/garmin/normalize.ts`) và hằng số
`packages/scoring/src/params/v1.ts`. Công thức điểm (đợt 3) chưa có, nên phần điểm so bằng phép tính từ
hằng số v1.ts; khi đợt 3 merge, chạy lại MT-54-02 … MT-54-07 bằng hàm Hồi phục, Giấc ngủ, Strain của
`packages/scoring` và so với cột "Mong đợi".

**Cập nhật 11/12/2026** theo quyết định của chủ dự án: giấc ngủ chính là dòng `sleeps` Garmin chọn, gắn
vào ngày dậy ở bất kỳ giờ nào (bỏ khung 03:00–14:00, Q2); Strain ngày D cắt ở `sleep_start` của dòng
`sleeps` ngày D + 1 (Q12); dải theo số đã làm tròn (Q4); biên ACWR (Q5); mức Strain (Q20); hằng `ALERTS`
(Q13); cờ `no_main_sleep`, `device_changed` (Q18). Ca biên khung 03:00–14:00 cũ đã thay bằng ca cửa sổ
Strain (MT-54-07).

Agent PO chạy thử 11/12/2026 trên nhánh `feat/e3-po-spec` (đã merge `feat/e3-core-scores`): mọi ca
**đạt** với kết quả ghi trong từng ca. Agent QA chạy lại, lưu `evidence/53-54/MT-<story>-NN.txt` (lệnh và
đầu ra). Không dùng dữ liệu thật, không cần database hay mạng: mọi dữ liệu là payload giả dựng trong
lệnh, số đo là số minh hoạ.

## Chuẩn bị

- Gốc worktree, Node ≥ 22.18 (chạy được tệp `.ts` trực tiếp), `pnpm install` xong.
- Build gói nguồn cho `normalizeGarmin`: `pnpm --filter "@kinetiq/sources..." build`.
- Nạp hai hàm trợ giúp vào shell (chạy từ gốc worktree):

```bash
P='const m = await import("./packages/sources/src/garmin/merge-devices.ts");
const v1 = await import("./packages/scoring/src/params/v1.ts");
const vn = (s) => new Date(s + "+07:00");
const vnHM = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
const sleepDate = (end) => vnHM(end).slice(0, 10);
const win = (d, wake, nextWake) => { const r = m.physiologicalDayWindow(d, wake, nextWake); return vnHM(r.start) + " → " + vnHM(r.end); };
const strainWin = (d, wake, nextSleepStart) => { const r = m.physiologicalDayWindow(d, wake, null); return vnHM(r.start) + " → " + vnHM(nextSleepStart ?? r.end); };
const pct = (a, b) => (a / b * 100).toFixed(1);'
chk() { node --input-type=module -e "$P
$1" 2>&1 | grep -v -i warning; }
N='const s = await import("@kinetiq/sources");
const vnMs = (x) => Date.parse(x + "+07:00");
const row = (id, date, p) => ({ id, endpoint: "sleep-daily", windowStart: date, windowEnd: date, payload: p, fetchedAt: "2026-12-21T09:00:00Z" });
const show = (o) => { console.log("sleeps", JSON.stringify(o.sleeps.map((x) => ({ d: x.sleepDate, start: x.sleepStart, end: x.sleepEnd, asleepMin: x.asleepSeconds / 60, napSec: x.napSeconds })))); console.log("daily", JSON.stringify(o.dailyMetrics.map((x) => ({ d: x.metricDate, napSec: x.napSeconds })))); };'
norm() { (cd apps/worker && node --input-type=module -e "$N
$1" 2>&1 | grep -v -i warning); }
```

`sleepDate` là ngày Việt Nam của giờ dậy (cách gắn `sleep_date`, §2.1); `win` in ngày sinh lý
`[dậy D, dậy D + 1)` theo giờ Việt Nam; `strainWin` in cửa sổ Strain `[dậy D, giờ đi ngủ đêm D)` theo §2.1,
thiếu giờ đi ngủ thì tới 04:00 ngày D + 1. `vnHM` cộng 7 giờ cố định vì Việt Nam không có giờ mùa hè.

## Các ca #53

### MT-53-01: tham số §11 khớp `params/v1.ts`

Bước:

```bash
chk 'const { BASELINE: B, RECOVERY: R, SLEEP: S, STRAIN: T, TARGET_STRAIN: G, LOAD: L, ALGO_VERSION } = v1;
console.log(ALGO_VERSION, B.windowDays, B.provisionalMinDays, B.fullMinDays, JSON.stringify(B.sigmaFloor));
console.log(JSON.stringify(R.weights), R.k, R.c, JSON.stringify(R.bands));
console.log(JSON.stringify(S.baseNeedMinutes), JSON.stringify(S.strainBonus), JSON.stringify(S.sleepDebt), S.napDeductionMax, S.fallAsleepMinutes);
console.log(T.trimpMinReserve, JSON.stringify(T.trimpB), JSON.stringify(T.scale));
console.log(G.centerBase, G.centerPerRecovery, G.halfRange, L.acuteDays, L.chronicDays);
console.log(JSON.stringify(v1.ALERTS));'
sed -n '/^## 11\. Bảng tham số/,/^## 12\./p' docs/health-metrics-formula-spec.md
```

Mong đợi: năm dòng đầu là

```
1.1.0 28 7 14 {"lnHrv":0.08,"restingHr":1.5,"respiration":0.3,"skinTemp":0.15}
{"hrv":0.5,"restingHr":0.25,"sleep":0.15,"respiration":0.1} 1 0.25 {"greenMin":67,"yellowMin":34}
{"teen":510,"adult":450,"senior":420} {"perPointAbove":4,"threshold":10,"max":44} {"weights":[0.5,0.3,0.2],"max":60} 90 15
0.3 {"male":1.92,"female":1.67,"unspecified":1.8} {"a":6.5,"c":25,"max":21}
4 0.12 1.5 7 28
{"hrvLowStreak":{"zMax":-1,"days":3},"rhrHighStreak":{"sigmaMultiplier":2,"minDeltaBpm":5,"days":3},"respHigh":{"deltaBrpm":1.5,"nights":2},"tempHigh":{"deltaC":0.5,"nights":2},"illnessSigns":{"minSigns":2},"rhrVeryHigh":{"deltaBpm":10,"days":3},"spo2Low":{"belowPct":90,"nights":2}}
```

và từng số trùng dòng tương ứng của bảng §11 (dấu phẩy thập phân trong đặc tả). Dòng cuối là `ALERTS`
(thêm 11/12/2026 theo Q13), từng số trùng bảng §9: −1,0 · 3 ngày; 2σ, 5 nhịp · 3 ngày; 1,5 · 2 đêm;
0,5 °C · 2 đêm; 2 dấu hiệu; +10 · 3 ngày; < 90% · 2 đêm. Một số lệch là **không
đạt**.

### MT-53-02: phiên bản 1.1.0, không đổi tham số

Bước:

```bash
grep -n 'algo_version` 1.1.0\|^## 11. Bảng tham số v1.1.0' docs/health-metrics-formula-spec.md
grep -n '^| 1.1.0 (làm rõ) |' docs/health-metrics-formula-spec.md | cut -c1-40
diff <(git show 4eeb872:docs/health-metrics-formula-spec.md | sed -n '/^## 11\. /,/^## 12\./p') \
  <(sed -n '/^## 11\. /,/^## 12\./p' docs/health-metrics-formula-spec.md) && echo "§11 không đổi"
grep -n 'v1.0.0\|1.1.0' plans/261210-1640-51-e3-core-scores/reports/po-spec-signoff.md | head -5
```

Mong đợi: dòng 3 vẫn ghi `algo_version` 1.1.0 và tiêu đề §11 "v1.1.0"; có đúng hai dòng changelog
"1.1.0 (làm rõ)", ngày 10/12/2026 và 11/12/2026 (dòng 11/12 nêu lý do không tăng `algo_version`: chưa có
điểm nào được lưu); lệnh thứ ba in `§11 không đổi`; checklist có đoạn ghi chú AC "v1.0.0"
đổi thành 1.1.0 theo quyết định 10/12/2026.

### MT-53-03: cột chuẩn hoá cho đầu vào §3

Bước:

```bash
for c in sleep_start sleep_end asleep_seconds deep_seconds rem_seconds awake_count nap_seconds \
  hrv_night_avg_ms resting_hr_bpm avg_respiration_brpm avg_spo2_pct max_hr_bpm \
  hr_zone_1_seconds distance_m avg_hr_bpm strength weight; do
  printf '%-22s %s\n' "$c" "$(grep -c "\"$c" packages/db/src/schema/health.ts)"; done
grep -n 'maxHrBpm: \[' packages/sources/src/garmin/normalize.ts
grep -n 'maxHeartRate' docs/garmin-connect-data-catalog.md | head -3
```

Mong đợi: mọi cột từ `sleep_start` tới `avg_hr_bpm` có số ≥ 1; `strength` và `weight` là 0 (khớp ❌ ở
§3, §6.4 của checklist, Q14). `max_hr_bpm` lấy từ `heart-rate-daily` (nhịp cao nhất trong ngày
`maxHeartRate`), còn `maxHeartRateUsed` thuộc `heart-rate-zones`. Theo Q1 (đã quyết 11/12/2026), HRmax
lấy `maxHeartRateUsed`; kiểm thêm:

```bash
grep -n 'maxHeartRateUsed\|nhịp cao nhất 28 ngày\|Không\*\* dùng nhịp cao nhất' docs/health-metrics-formula-spec.md | cut -c1-90
grep -n 'max_hr_bpm' plans/261210-1640-51-e3-core-scores/plan.md | cut -c1-120
```

Mong đợi: §3 (dòng `profile.{hr_max…}` và chú thích `**`) và §6.1 nêu chuỗi `maxHeartRateUsed` →
`208 − 0,7 × tuổi` → nhịp cao nhất 28 ngày kèm `default_profile_used`; `plan.md` chỉ còn nhắc
`max_hr_bpm` trong câu "không dùng … làm HRmax".

### MT-53-04: dải màu theo số thực và số hiển thị

Bước:

```bash
chk 'const b = v1.RECOVERY.bands; const band = (x) => x >= b.greenMin ? "xanh" : x >= b.yellowMin ? "vàng" : "đỏ";
for (const x of [66.6, 67, 33.4, 33.6]) console.log(x, "hiển thị", Math.round(x), "dải số thực", band(x), "dải số hiển thị", band(Math.round(x)));'
grep -n 'score100 = z.number().int()' packages/contracts/src/today.ts
```

Mong đợi:

```
66.6 hiển thị 67 dải số thực vàng dải số hiển thị xanh
67 hiển thị 67 dải số thực xanh dải số hiển thị xanh
33.4 hiển thị 33 dải số thực vàng dải số hiển thị đỏ
33.6 hiển thị 34 dải số thực vàng dải số hiển thị vàng
```


Hai dòng 66,6 và 33,4 cho dải khác nhau. Q4 đã quyết 11/12/2026: dùng cột "dải số hiển thị", khớp
`today.ts` (số nguyên). Kiểm đặc tả:

```bash
grep -n 'duyệt 11/12/2026' docs/health-metrics-formula-spec.md | cut -c1-70
grep -c 'chờ chủ dự án duyệt' docs/health-metrics-formula-spec.md
```

Mong đợi: lệnh đầu in bốn dòng: §2.1 (cắt Strain ở giờ đi ngủ), §2.5 (Hồi phục 66,5 hiện `67%`, dải
xanh), §6.3 (ranh giới mức Strain), §7 (biên ACWR); lệnh hai in `1` (chỉ còn trong dòng changelog
10/12/2026, ghi lịch sử).

### MT-53-05: cấu trúc checklist ký duyệt

Bước:

```bash
f=plans/261210-1640-51-e3-core-scores/reports/po-spec-signoff.md
for s in '2.1' '2.2' '2.3' '2.4' '2.5' '3 ' '3.1' '3.2' '4.1' '4.2' '4.3' '4.4' '5.1' '5.2' '5.3' '5.4' \
  '6.1' '6.2' '6.3' '6.4' '6.5' '7 ' '8 ' '9 ' '10 ' '11 '; do grep -q "^| $s" "$f" || echo "thiếu mục $s"; done
grep -c '^\*\*Q[0-9]*\.' "$f"
grep -c '^\*\*Đã quyết 11/12/2026\.\*\*' "$f"
grep -n 'Người duyệt: ____ · Ngày: ____' "$f"
```

Mong đợi: không in "thiếu mục"; 20 câu hỏi Q; 8 dòng "Đã quyết 11/12/2026" (Q1, Q2, Q4, Q5, Q12, Q13,
Q18, Q20); dòng ký còn để trống. Mỗi Q có ít nhất một ví dụ có số hoặc ngày cụ thể (đọc lướt).

### MT-53-06: ranh giới mức Strain và biên ACWR (duyệt 11/12/2026)

Bước:

```bash
sed -n '/^### 6.3 Thang 0–21/,/^### 6.4/p' docs/health-metrics-formula-spec.md
sed -n '/^| ACWR | Nhãn |/,/^Biên duyệt/p' docs/health-metrics-formula-spec.md
chk 'const lv = (x) => { const r = Math.round(x * 10) / 10; return r < 6 ? "Ít vận động" : r < 10 ? "Nhẹ" : r < 14 ? "Vừa" : r < 18 ? "Cao" : "Rất cao"; };
for (const t of [15, 50, 112, 250, 600]) { const st = Math.min(21, 6.5 * Math.log(1 + t / 25)); console.log(t, st.toFixed(1), lv(st)); }
for (const x of [5.94, 5.96, 9.79, 11.046, 17.96]) console.log(x, lv(x));
const b = v1.LOAD.bands; const ac = (x) => x < b.decreasingBelow ? "Tải đang giảm" : x <= b.optimalMax ? "Tối ưu" : x <= b.highMax ? "Cao" : "Tăng quá nhanh";
for (const x of [0.79, 0.8, 1.3, 1.31, 1.5, 1.51]) console.log("ACWR", x, ac(x));'
```

Mong đợi: bảng §6.3 có năm mức `< 6,0`, `6,0 – < 10,0`, `10,0 – < 14,0`, `14,0 – < 18,0`, `≥ 18,0`;
năm giá trị mẫu cho `3.1 Ít vận động`, `7.1 Nhẹ`, `11.1 Vừa`, `15.6 Cao`, `20.9 Rất cao`;
`5.94 Ít vận động`, `5.96 Nhẹ`, `9.79 Nhẹ`, `11.046 Vừa`, `17.96 Rất cao`. Bảng §7 ghi `0,8 ≤ ACWR ≤ 1,3`
Tối ưu, `1,3 < ACWR ≤ 1,5` Cao; dòng ACWR: `0.79 Tải đang giảm`, `0.8 Tối ưu`, `1.3 Tối ưu`, `1.31 Cao`,
`1.5 Cao`, `1.51 Tăng quá nhanh`.

## Các ca #54

Mỗi ca kiểm ba thứ: (1) đặc tả có quy tắc, ví dụ giờ Việt Nam, điểm nào tính, nhãn; (2) hàm hoặc dữ
liệu mẫu cho đúng mốc giờ trong ví dụ; (3) phép tính điểm khớp ví dụ.

### MT-54-01: mục 3.2 đúng chỗ và đủ ca

Bước:

```bash
grep -n '^## \|^### \|^#### ' docs/health-metrics-formula-spec.md | sed -n '/3.1 Kiểm tra/,/^.*## 4\./p'
grep -c 'Thiếu HRV đêm qua\|Chưa có giấc ngủ chính đêm qua\|Thiếu dữ liệu đeo\|Đang học cơ thể bạn' docs/health-metrics-formula-spec.md
grep -n '03:00–14:00' docs/health-metrics-formula-spec.md | cut -c1-60
grep -n 'Gia đình không làm ca đêm\|gia đình không làm ca đêm' docs/health-metrics-formula-spec.md | cut -c1-60
```

Mong đợi: thứ tự `### 3.1 Kiểm tra hợp lệ`, `### 3.2 Ca biên`, `#### 3.2.1 Đêm thiếu dữ liệu`,
`#### 3.2.2 Ngủ trưa`, `#### 3.2.3 Ca đêm và ngủ ban ngày`, `#### 3.2.4 Lệch múi giờ khi đi xa`,
`#### 3.2.5 Đổi thiết bị giữa chừng`, `#### 3.2.6 Đối chiếu với code hiện có`, rồi `## 4.`. Số dòng có
nhãn ≥ 10. `03:00–14:00` chỉ còn ở dòng changelog 11/12/2026 (ghi việc bỏ khung này); không dòng nào
dùng khung này làm quy tắc. Lệnh cuối in ít nhất hai dòng (đầu §3.2 và §3.2.3; ở §2.1 câu này bị xuống
dòng nên grep không bắt). Đọc từng mục 3.2.1–3.2.5: mỗi mục có bảng quy tắc
và ít nhất một khối ví dụ với ngày tháng năm, giờ Việt Nam.

### MT-54-02: đêm không đeo

Dữ liệu: `sleep-daily` ngày 18/12/2026 có `sleepTimeSeconds = null`, ngủ trưa 2.400 giây; đêm 18→19/12
đi ngủ 22:45.

Bước:

```bash
norm 'show(s.normalizeGarmin([row("a", "2026-12-18", { calendarDate: "2026-12-18", sleepTimeSeconds: null, napTimeSeconds: 2400 })]));'
chk 'console.log("ngày 18/12:", win("2026-12-18", null, vn("2026-12-19T06:30:00")));
console.log("Strain 18/12:", strainWin("2026-12-18", null, vn("2026-12-18T22:45:00")));
console.log("Strain 17/12:", strainWin("2026-12-17", vn("2026-12-17T05:20:00"), null));'
```

Mong đợi:

```
sleeps []
daily [{"d":"2026-12-18","napSec":2400}]
ngày 18/12: 2026-12-18 04:00 → 2026-12-19 06:30
Strain 18/12: 2026-12-18 04:00 → 2026-12-18 22:45
Strain 17/12: 2026-12-17 05:20 → 2026-12-18 04:00
```

Không có dòng `sleeps` ngày 18/12 nên đây là trường hợp duy nhất dùng mốc 04:00: Hồi phục "Thiếu HRV
đêm qua", Giấc ngủ "Chưa có giấc ngủ chính đêm qua" (cờ `no_main_sleep`), Strain từ 04:00 tới giờ đi
ngủ (khớp ví dụ 3.2.1). Ngủ trưa 40 phút nằm ở `daily_metrics` và trừ vào nhu cầu đêm 18→19/12.

### MT-54-03: giấc ngủ chính dưới 180 phút

Dữ liệu: 17/12/2026 ngủ 02:30–05:20, ngủ thực 160 phút.

Bước:

```bash
chk 'const end = vn("2026-12-17T05:20:00");
console.log("sleep_date:", sleepDate(end), "dưới 180:", 160 < v1.VALIDITY.mainSleepMinMinutes, "Giấc ngủ %:", pct(160, v1.SLEEP.baseNeedMinutes.adult), "dải Thiếu:", Math.round(160 / v1.SLEEP.baseNeedMinutes.adult * 100) < v1.SLEEP.bands.sufficientMin);
console.log("ngày 17/12:", win("2026-12-17", end, null));'
```

Mong đợi: `sleep_date: 2026-12-17 dưới 180: true Giấc ngủ %: 35.6 dải Thiếu: true`, ngày 17/12
`2026-12-17 05:20 → 2026-12-18 04:00`. Khớp ví dụ "giấc ngắn" ở 3.2.1: Giấc ngủ 36%, Hồi phục không
tính, nhãn "Thiếu HRV đêm qua".

### MT-54-04: ngủ trưa dài hơn giấc ngủ chính

Dữ liệu: 15/12/2026 Garmin chọn giấc 00:30–03:10 (ngủ thực 155 phút), ngủ trưa 13:00–16:30.

Bước:

```bash
chk 'const main = { start: vn("2026-12-15T00:30:00"), end: vn("2026-12-15T03:10:00") };
const nap = { start: vn("2026-12-15T13:00:00"), end: vn("2026-12-15T16:30:00") };
const napMin = m.napUnionSeconds([nap], main) / 60;
console.log("sleep_date giấc chính:", sleepDate(main.end), "ngủ trưa phút:", napMin);
console.log("Giấc ngủ 15/12 %:", pct(155, v1.SLEEP.baseNeedMinutes.adult), "nhu cầu đêm 15→16/12:", v1.SLEEP.baseNeedMinutes.adult - Math.min(napMin, v1.SLEEP.napDeductionMax));'
```

Mong đợi: `sleep_date giấc chính: 2026-12-15 ngủ trưa phút: 210`, `Giấc ngủ 15/12 %: 34.4 nhu cầu đêm
15→16/12: 360`. Khớp ví dụ 3.2.2 (34%, trừ 90 phút; vai giấc chính theo Garmin, không theo độ dài).

### MT-54-05: ngủ ban ngày 08:00–15:30

Dữ liệu: `sleep-daily` 15/12/2026 Garmin ghi giấc 08:00–15:30, ngủ thực 420 phút; dậy ngày 14/12 lúc
06:10, dậy ngày 16/12 lúc 06:30.

Bước:

```bash
norm 'show(s.normalizeGarmin([row("b", "2026-12-15", { calendarDate: "2026-12-15", sleepStartTimestampGMT: vnMs("2026-12-15T08:00:00"), sleepEndTimestampGMT: vnMs("2026-12-15T15:30:00"), sleepTimeSeconds: 25200, napTimeSeconds: 0 })]));'
chk 'const end = vn("2026-12-15T15:30:00");
console.log("sleep_date:", sleepDate(end), "Giấc ngủ %:", pct(420, v1.SLEEP.baseNeedMinutes.adult), "hiển thị:", Math.round(420 / v1.SLEEP.baseNeedMinutes.adult * 100), "Tối ưu:", Math.round(420 / 450 * 100) >= v1.SLEEP.bands.optimalMin);
console.log("ngày 15/12:", win("2026-12-15", end, vn("2026-12-16T06:30:00")));
console.log("Strain 14/12:", strainWin("2026-12-14", vn("2026-12-14T06:10:00"), vn("2026-12-15T08:00:00")));'
```

Mong đợi:

```
sleeps [{"d":"2026-12-15","start":"2026-12-15T01:00:00.000Z","end":"2026-12-15T08:30:00.000Z","asleepMin":420,"napSec":0}]
daily []
sleep_date: 2026-12-15 Giấc ngủ %: 93.3 hiển thị: 93 Tối ưu: true
ngày 15/12: 2026-12-15 15:30 → 2026-12-16 06:30
Strain 14/12: 2026-12-14 06:10 → 2026-12-15 08:00
```

Theo Q2, giấc Garmin chọn là giấc ngủ chính dù kết thúc 15:30: Giấc ngủ 15/12 = 93%, Hồi phục tính nếu
có HRV, ngày 15/12 bắt đầu 15:30, Strain 14/12 kéo tới 08:00 ngày 15/12. Khớp ví dụ 3.2.3.

### MT-54-06: ngủ hai đoạn

Dữ liệu: (a) 16/12/2026 ngủ 08:00–12:00 (240 phút, Garmin chọn) và 17:00–19:30 (150 phút); (b) đêm
16→17/12 Garmin chọn 02:00–06:00 (240 phút), đoạn 21:30–00:30 là ngủ trưa.

Bước:

```bash
chk 'console.log("a: ngày 16/12:", win("2026-12-16", vn("2026-12-16T12:00:00"), null), "Giấc ngủ %:", pct(240, 450));
const need = v1.SLEEP.baseNeedMinutes.adult - Math.min(180, v1.SLEEP.napDeductionMax); const sp = 240 / need * 100;
console.log("b: sleep_date:", sleepDate(vn("2026-12-17T06:00:00")), "nhu cầu:", need, "Giấc ngủ %:", sp.toFixed(2), "hiển thị:", Math.round(sp), "dải Thiếu:", Math.round(sp) < v1.SLEEP.bands.sufficientMin);'
```

Mong đợi: `a: ngày 16/12: 2026-12-16 12:00 → 2026-12-17 04:00 Giấc ngủ %: 53.3`; `b: sleep_date:
2026-12-17 nhu cầu: 360 Giấc ngủ %: 66.67 hiển thị: 67 dải Thiếu: true`. Khớp hai ví dụ ở 3.2.3.

### MT-54-07: cửa sổ Strain cắt ở giờ đi ngủ

Dữ liệu: ngày 08/12/2026 dậy 05:05, đi ngủ 22:40, dậy ngày 09/12 lúc 05:50.

Bước:

```bash
chk 'console.log("Strain 08/12:", strainWin("2026-12-08", vn("2026-12-08T05:05:00"), vn("2026-12-08T22:40:00")));
console.log("ngày sinh lý 08/12:", win("2026-12-08", vn("2026-12-08T05:05:00"), vn("2026-12-09T05:50:00")));
console.log("Strain 08/12 khi thiếu 09/12:", strainWin("2026-12-08", vn("2026-12-08T05:05:00"), null));'
grep -n 'sleep_start` của dòng `sleeps` ngày D + 1' docs/health-metrics-formula-spec.md | cut -c1-60
```

Mong đợi:

```
Strain 08/12: 2026-12-08 05:05 → 2026-12-08 22:40
ngày sinh lý 08/12: 2026-12-08 05:05 → 2026-12-09 05:50
Strain 08/12 khi thiếu 09/12: 2026-12-08 05:05 → 2026-12-09 04:00
```

Strain ngắn hơn ngày sinh lý đúng phần giấc ngủ đêm (22:40–05:50), theo Q12. Lệnh grep in ít nhất một
dòng (§2.1 hoặc bảng 3.2.6). `physiologicalDayWindow` vẫn trả ngày sinh lý tới giờ dậy
D + 1; tầng tính Strain (#63) phải cắt thêm ở giờ đi ngủ (ghi ở 3.2.6).

### MT-54-08: lệch múi giờ khi đi xa

Dữ liệu: các giấc ở bảng 3.2.4; một bản `sleep-daily` giả ở San Francisco (chuỗi GMT không hậu tố, như
Garmin trả).

Bước:

```bash
chk 'for (const [noi, gioVn] of [["Tokyo", "2026-12-20T04:30:00"], ["Paris 00:30–08:30", "2026-12-20T14:30:00"], ["San Francisco", "2026-12-20T22:00:00"]]) console.log(noi, "dậy giờ VN", gioVn.slice(11, 16), "sleep_date:", sleepDate(vn(gioVn)));
console.log("Honolulu dậy 06:30 20/12 → sleep_date", sleepDate(new Date("2026-12-20T06:30:00-10:00")), "; dậy 07:30 21/12 → sleep_date", sleepDate(new Date("2026-12-21T07:30:00-10:00")));
console.log("ngày 21/12 VN:", win("2026-12-21", null, new Date("2026-12-21T07:30:00-10:00")));'
norm 'show(s.normalizeGarmin([row("c", "2026-12-20", { calendarDate: "2026-12-20", sleepStartTimestampGMT: "2026-12-20T07:00:00.0", sleepEndTimestampGMT: "2026-12-20T15:00:00.0", sleepTimeSeconds: 27000 })]));'
```

Mong đợi:

```
Tokyo dậy giờ VN 04:30 sleep_date: 2026-12-20
Paris 00:30–08:30 dậy giờ VN 14:30 sleep_date: 2026-12-20
San Francisco dậy giờ VN 22:00 sleep_date: 2026-12-20
Honolulu dậy 06:30 20/12 → sleep_date 2026-12-20 ; dậy 07:30 21/12 → sleep_date 2026-12-22
ngày 21/12 VN: 2026-12-21 04:00 → 2026-12-22 00:30
sleeps [{"d":"2026-12-20","start":"2026-12-20T07:00:00.000Z","end":"2026-12-20T15:00:00.000Z","asleepMin":450,"napSec":null}]
daily []
```

Tokyo, Paris, San Francisco đều có giấc ngủ chính và điểm (khớp bảng 3.2.4 sau Q2). Honolulu: ngày Việt
Nam 21/12 không có dòng `sleeps`, nên không có Hồi phục, Giấc ngủ và dùng mốc 04:00, khớp hạn chế ở 3.2.4.

### MT-54-09: đổi thiết bị giữa chừng

Dữ liệu: đổi thiết bị phát hiện ngày 15/01/2027, mọi đêm sau đó hợp lệ; nền chỉ dùng các đêm từ 15/01.

Bước:

```bash
chk 'const st = (n) => n < v1.BASELINE.provisionalMinDays ? "learning" : n < v1.BASELINE.fullMinDays ? "provisional" : "full";
const d0 = Date.parse("2027-01-15");
for (const d of ["2027-01-15", "2027-01-21", "2027-01-22", "2027-01-28", "2027-01-29"]) { const n = Math.round((Date.parse(d) - d0) / 864e5); console.log(d, "n =", n, st(n)); }'
grep -n 'sleepNeed.deviceId' docs/garmin-multi-device-rules.md docs/health-metrics-formula-spec.md
```

Mong đợi: `2027-01-15 n = 0 learning`, `2027-01-21 n = 6 learning`, `2027-01-22 n = 7 provisional`,
`2027-01-28 n = 13 provisional`, `2027-01-29 n = 14 full`, khớp ví dụ 3.2.5 ("0/14 ngày", Tạm tính 22/01,
đầy đủ 29/01). Điều kiện phát hiện trong 3.2.5 trùng mục 7 của quy tắc nhiều thiết bị (cùng
`sleepNeed.deviceId`, 28 ngày, ít nhất 7 ngày có dữ liệu).


### MT-54-10: nhãn trong đặc tả và cờ trong code

Bước:

```bash
grep -n '"no_main_sleep"\|"device_changed"' packages/scoring/src/types.ts packages/contracts/src/scores.ts
grep -n 'no_main_sleep:\|device_changed:' apps/web/src/lib/scores/explain.ts
grep -n '`no_main_sleep`\|`device_changed`' docs/health-metrics-formula-spec.md | cut -c1-60
grep -n 'ACTIVITIES_ONLY_LABEL = "Chỉ tính buổi tập"' packages/sources/src/garmin/merge-devices.ts
```

Mong đợi: hai cờ có ở cả `types.ts` và `scores.ts` (Q18, đã quyết 11/12/2026); `explain.ts` có lời
"Chưa có giấc ngủ chính đêm qua" cho `no_main_sleep` và lời đổi thiết bị cho `device_changed`; đặc tả
nhắc `no_main_sleep` ở 3.2.1 và `device_changed` ở 3.2.5; nhãn "Chỉ tính buổi tập" trùng hằng số trong
code.

## Kết quả agent PO chạy thử (11/12/2026)

| Ca | Kết quả |
|---|---|
| MT-53-01 … MT-53-06 | Đạt |
| MT-54-01 … MT-54-10 | Đạt |
