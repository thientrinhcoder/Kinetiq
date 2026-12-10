# Manual test #53, #54: duyệt đặc tả và ca biên (PO)

AC #53: đặc tả §2–§11 có checklist duyệt, chủ dự án ký; mọi thay đổi theo §12. AC #54: mỗi ca biên (đêm
thiếu dữ liệu, ngủ trưa, ca đêm, lệch múi giờ khi đi xa, đổi thiết bị) có quy tắc và ví dụ trong đặc tả.

Tài liệu kiểm: [`docs/health-metrics-formula-spec.md`](../../../docs/health-metrics-formula-spec.md)
mục 3.2, [`reports/po-spec-signoff.md`](../reports/po-spec-signoff.md). Đối chiếu bằng hàm thật:
`physiologicalDayWindow`, `napUnionSeconds` (`packages/sources/src/garmin/merge-devices.ts`),
`normalizeGarmin` (`packages/sources/src/garmin/normalize.ts`) và hằng số
`packages/scoring/src/params/v1.ts`. Công thức điểm (đợt 3) chưa có, nên phần điểm so bằng phép tính từ
hằng số v1.ts; khi đợt 3 merge, chạy lại MT-54-02 … MT-54-06 bằng hàm Hồi phục, Giấc ngủ của
`packages/scoring` và so với cột "Mong đợi".

Agent PO chạy thử 10/12/2026 trên nhánh `feat/e3-po-spec`: mọi ca **đạt** với kết quả ghi trong từng ca.
Agent QA chạy lại, lưu `evidence/53-54/MT-<story>-NN.txt` (lệnh và đầu ra). Không dùng dữ liệu thật,
không cần database hay mạng: mọi dữ liệu là payload giả dựng trong lệnh, số đo là số minh hoạ.

## Chuẩn bị

- Gốc worktree, Node ≥ 22.18 (chạy được tệp `.ts` trực tiếp), `pnpm install` xong.
- Build gói nguồn cho `normalizeGarmin`: `pnpm --filter "@kinetiq/sources..." build`.
- Nạp hai hàm trợ giúp vào shell (chạy từ gốc worktree):

```bash
P='const m = await import("./packages/sources/src/garmin/merge-devices.ts");
const v1 = await import("./packages/scoring/src/params/v1.ts");
const vn = (s) => new Date(s + "+07:00");
const vnHM = (d) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
const isMain = (end) => { const h = ((end.getTime() + 7 * 3600e3) % 86400e3) / 3600e3; const w = v1.PHYSIOLOGICAL_DAY.mainSleepEndWindow; return h >= w.fromHour && h <= w.toHour; };
const win = (d, a, b) => { const r = m.physiologicalDayWindow(d, a, b); return vnHM(r.start) + " → " + vnHM(r.end); };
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

`isMain` là cách hiểu khung 03:00–14:00 tính cả hai đầu (câu hỏi Q6 của checklist duyệt); `win` in
ngày sinh lý theo giờ Việt Nam. `vnHM` cộng 7 giờ cố định vì Việt Nam không có giờ mùa hè.

## Các ca #53

### MT-53-01: tham số §11 khớp `params/v1.ts`

Bước:

```bash
chk 'const { BASELINE: B, RECOVERY: R, SLEEP: S, STRAIN: T, TARGET_STRAIN: G, LOAD: L, ALGO_VERSION } = v1;
console.log(ALGO_VERSION, B.windowDays, B.provisionalMinDays, B.fullMinDays, JSON.stringify(B.sigmaFloor));
console.log(JSON.stringify(R.weights), R.k, R.c, JSON.stringify(R.bands));
console.log(JSON.stringify(S.baseNeedMinutes), JSON.stringify(S.strainBonus), JSON.stringify(S.sleepDebt), S.napDeductionMax, S.fallAsleepMinutes);
console.log(T.trimpMinReserve, JSON.stringify(T.trimpB), JSON.stringify(T.scale));
console.log(G.centerBase, G.centerPerRecovery, G.halfRange, L.acuteDays, L.chronicDays);'
sed -n '/^## 11\. Bảng tham số/,/^## 12\./p' docs/health-metrics-formula-spec.md
```

Mong đợi: năm dòng đầu là

```
1.1.0 28 7 14 {"lnHrv":0.08,"restingHr":1.5,"respiration":0.3,"skinTemp":0.15}
{"hrv":0.5,"restingHr":0.25,"sleep":0.15,"respiration":0.1} 1 0.25 {"greenMin":67,"yellowMin":34}
{"teen":510,"adult":450,"senior":420} {"perPointAbove":4,"threshold":10,"max":44} {"weights":[0.5,0.3,0.2],"max":60} 90 15
0.3 {"male":1.92,"female":1.67,"unspecified":1.8} {"a":6.5,"c":25,"max":21}
4 0.12 1.5 7 28
```

và từng số trùng dòng tương ứng của bảng §11 (dấu phẩy thập phân trong đặc tả). Một số lệch là **không
đạt**.

### MT-53-02: phiên bản 1.1.0, không đổi tham số

Bước:

```bash
grep -n 'algo_version` 1.1.0\|^## 11. Bảng tham số v1.1.0' docs/health-metrics-formula-spec.md
grep -n '^| 1.1.0 (làm rõ) | 10/12/2026 | PATCH' docs/health-metrics-formula-spec.md
diff <(git show 4eeb872:docs/health-metrics-formula-spec.md | sed -n '/^## 11\. /,/^## 12\./p') \
  <(sed -n '/^## 11\. /,/^## 12\./p' docs/health-metrics-formula-spec.md) && echo "§11 không đổi"
grep -n 'v1.0.0\|1.1.0' plans/261210-1640-51-e3-core-scores/reports/po-spec-signoff.md | head -5
```

Mong đợi: dòng 3 vẫn ghi `algo_version` 1.1.0 và tiêu đề §11 "v1.1.0"; có đúng một dòng changelog
"1.1.0 (làm rõ)" ngày 10/12/2026; lệnh thứ ba in `§11 không đổi`; checklist có đoạn ghi chú AC "v1.0.0"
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
`maxHeartRate`), còn `maxHeartRateUsed` thuộc `heart-rate-zones`: đây là bằng chứng của Q1.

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

Hai dòng 66,6 và 33,4 cho dải khác nhau: khớp Q4. `today.ts` dùng số nguyên. Đặc tả §2.5 có đoạn bổ sung
"chờ chủ dự án duyệt" chọn cột "dải số hiển thị":

```bash
grep -n 'chờ chủ dự án duyệt' docs/health-metrics-formula-spec.md
```

Mong đợi: ba dòng: §2.5 (Hồi phục 66,5 hiện `67%`, dải xanh), §6.3 (ranh giới mức Strain) và dòng changelog §14.

### MT-53-06: ranh giới mức Strain (bổ sung chờ duyệt)

Bước:

```bash
sed -n '/^### 6.3 Thang 0–21/,/^### 6.4/p' docs/health-metrics-formula-spec.md
chk 'const lv = (x) => { const r = Math.round(x * 10) / 10; return r < 6 ? "Ít vận động" : r < 10 ? "Nhẹ" : r < 14 ? "Vừa" : r < 18 ? "Cao" : "Rất cao"; };
for (const t of [15, 50, 112, 250, 600]) { const st = Math.min(21, 6.5 * Math.log(1 + t / 25)); console.log(t, st.toFixed(1), lv(st)); }
for (const x of [5.94, 5.96, 9.79, 11.046, 17.96]) console.log(x, lv(x));'
```

Mong đợi: bảng bổ sung có năm mức `< 6,0`, `6,0 – < 10,0`, `10,0 – < 14,0`, `14,0 – < 18,0`, `≥ 18,0`;
năm giá trị mẫu cho `3.1 Ít vận động`, `7.1 Nhẹ`, `11.1 Vừa`, `15.6 Cao`, `20.9 Rất cao` (trùng bảng mẫu);
`5.94 Ít vận động`, `5.96 Nhẹ`, `9.79 Nhẹ`, `11.046 Vừa`, `17.96 Rất cao` (5,96 hiện 6,0 và 17,96 hiện
18,0, nên mức xét trên số đã làm tròn).

### MT-53-05: cấu trúc checklist ký duyệt

Bước:

```bash
f=plans/261210-1640-51-e3-core-scores/reports/po-spec-signoff.md
for s in '2.1' '2.2' '2.3' '2.4' '2.5' '3 ' '3.1' '3.2' '4.1' '4.2' '4.3' '4.4' '5.1' '5.2' '5.3' '5.4' \
  '6.1' '6.2' '6.3' '6.4' '6.5' '7 ' '8 ' '9 ' '10 ' '11 '; do grep -q "^| $s" "$f" || echo "thiếu mục $s"; done
grep -c '^\*\*Q[0-9]*\.' "$f"
grep -n 'Người duyệt: ____ · Ngày: ____' "$f"
```

Mong đợi: không in "thiếu mục"; 20 câu hỏi Q; dòng ký còn để trống. Mỗi Q có ít nhất một ví dụ có số
hoặc ngày cụ thể (đọc lướt).

## Các ca #54

Mỗi ca kiểm ba thứ: (1) đặc tả có quy tắc, ví dụ giờ Việt Nam, điểm nào tính, nhãn; (2) hàm hoặc dữ
liệu mẫu cho đúng mốc giờ trong ví dụ; (3) phép tính điểm khớp ví dụ.

### MT-54-01: mục 3.2 đúng chỗ và đủ ca

Bước:

```bash
grep -n '^## \|^### \|^#### ' docs/health-metrics-formula-spec.md | sed -n '/3.1 Kiểm tra/,/^.*## 4\./p'
grep -c 'Thiếu HRV đêm qua\|Chưa có giấc ngủ chính đêm qua\|Thiếu dữ liệu đeo\|Đang học cơ thể bạn' docs/health-metrics-formula-spec.md
```

Mong đợi: thứ tự `### 3.1 Kiểm tra hợp lệ`, `### 3.2 Ca biên`, `#### 3.2.1 Đêm thiếu dữ liệu`,
`#### 3.2.2 Ngủ trưa`, `#### 3.2.3 Ca đêm`, `#### 3.2.4 Lệch múi giờ khi đi xa`, `#### 3.2.5 Đổi thiết bị
giữa chừng`, `#### 3.2.6 Đối chiếu với code hiện có`, rồi `## 4.`. Số dòng có nhãn ≥ 10. Đọc từng mục
3.2.1–3.2.5: mỗi mục có bảng quy tắc (cột điểm hoặc cột "Điểm bị ảnh hưởng") và ít nhất một khối ví dụ
với ngày tháng năm, giờ Việt Nam.

### MT-54-02: đêm không đeo

Dữ liệu: `sleep-daily` ngày 18/12/2026 có `sleepTimeSeconds = null`, ngủ trưa 2.400 giây.

Bước:

```bash
norm 'show(s.normalizeGarmin([row("a", "2026-12-18", { calendarDate: "2026-12-18", sleepTimeSeconds: null, napTimeSeconds: 2400 })]));'
chk 'console.log("18/12:", win("2026-12-18", null, vn("2026-12-19T06:30:00")));
console.log("17/12:", win("2026-12-17", vn("2026-12-17T05:20:00"), null));'
```

Mong đợi:

```
sleeps []
daily [{"d":"2026-12-18","napSec":2400}]
18/12: 2026-12-18 04:00 → 2026-12-19 06:30
17/12: 2026-12-17 05:20 → 2026-12-18 04:00
```

Không có bản `sleeps` nên ngày 18/12 không có giấc ngủ chính: Hồi phục "Thiếu HRV đêm qua", Giấc ngủ
"Chưa có giấc ngủ chính đêm qua", Strain từ 04:00 (khớp ví dụ 3.2.1). Ngủ trưa 40 phút nằm ở
`daily_metrics` và trừ vào nhu cầu đêm 18→19/12.

### MT-54-03: giấc ngủ chính dưới 180 phút

Dữ liệu: 17/12/2026 ngủ 02:30–05:20, ngủ thực 160 phút.

Bước:

```bash
chk 'const end = vn("2026-12-17T05:20:00");
console.log("giấc chính:", isMain(end), "dưới 180:", 160 < v1.VALIDITY.mainSleepMinMinutes, "Giấc ngủ %:", pct(160, v1.SLEEP.baseNeedMinutes.adult), "dải Thiếu:", 160 / v1.SLEEP.baseNeedMinutes.adult * 100 < v1.SLEEP.bands.sufficientMin);
console.log("ngày 17/12:", win("2026-12-17", end, null));'
```

Mong đợi: `giấc chính: true dưới 180: true Giấc ngủ %: 35.6 dải Thiếu: true`, ngày 17/12 bắt đầu
`05:20`. Khớp ví dụ "giấc ngắn" ở 3.2.1: Giấc ngủ 36%, Hồi phục không tính, nhãn "Thiếu HRV đêm qua".

### MT-54-04: ngủ trưa dài hơn giấc ngủ chính

Dữ liệu: 15/12/2026 giấc chính 00:30–03:10 (ngủ thực 155 phút), ngủ trưa 13:00–16:30.

Bước:

```bash
chk 'const main = { start: vn("2026-12-15T00:30:00"), end: vn("2026-12-15T03:10:00") };
const nap = { start: vn("2026-12-15T13:00:00"), end: vn("2026-12-15T16:30:00") };
const napMin = m.napUnionSeconds([nap], main) / 60;
console.log("03:10 chính:", isMain(main.end), "16:30 chính:", isMain(nap.end), "ngủ trưa phút:", napMin);
console.log("Giấc ngủ 15/12 %:", pct(155, v1.SLEEP.baseNeedMinutes.adult), "nhu cầu đêm 15→16/12:", v1.SLEEP.baseNeedMinutes.adult - Math.min(napMin, v1.SLEEP.napDeductionMax));'
```

Mong đợi: `03:10 chính: true 16:30 chính: false ngủ trưa phút: 210`, `Giấc ngủ 15/12 %: 34.4 nhu cầu
đêm 15→16/12: 360`. Khớp ví dụ 3.2.2 (34%, trừ 90 phút).

### MT-54-05: ca đêm, ngủ 08:00–15:30

Dữ liệu: `sleep-daily` 15/12/2026 Garmin ghi giấc 08:00–15:30, ngủ thực 420 phút.

Bước:

```bash
norm 'show(s.normalizeGarmin([row("b", "2026-12-15", { calendarDate: "2026-12-15", sleepStartTimestampGMT: vnMs("2026-12-15T08:00:00"), sleepEndTimestampGMT: vnMs("2026-12-15T15:30:00"), sleepTimeSeconds: 25200, napTimeSeconds: 0 })]));'
chk 'console.log("15:30 chính:", isMain(vn("2026-12-15T15:30:00")));
console.log("đúng 3.2:", win("2026-12-15", null, vn("2026-12-16T06:30:00")));
console.log("nếu truyền 15:30:", win("2026-12-15", vn("2026-12-15T15:30:00"), vn("2026-12-16T06:30:00")));
console.log("nhu cầu đêm 15→16/12:", v1.SLEEP.baseNeedMinutes.adult - Math.min(420, v1.SLEEP.napDeductionMax));'
```

Mong đợi:

```
sleeps [{"d":"2026-12-15","start":"2026-12-15T01:00:00.000Z","end":"2026-12-15T08:30:00.000Z","asleepMin":420,"napSec":0}]
daily []
15:30 chính: false
đúng 3.2: 2026-12-15 04:00 → 2026-12-16 06:30
nếu truyền 15:30: 2026-12-15 15:30 → 2026-12-16 06:30
nhu cầu đêm 15→16/12: 360
```

Chuẩn hoá vẫn lưu giấc này vào `sleeps` ngày 15/12 (đúng vai trò lưu trữ); tầng tính điểm phải coi nó
là ngủ trưa và truyền `null` cho `physiologicalDayWindow`. Dòng "nếu truyền 15:30" là hành vi người gọi
hiện tại, khớp chỗ lệch ghi ở 3.2.6 và Q2.

### MT-54-06: ngủ hai đoạn

Dữ liệu: (a) 16/12/2026 ngủ 08:00–12:00 (240 phút) và 17:00–19:30 (150 phút); (b) đêm 16→17/12 Garmin
tách 21:30–00:30 và 02:00–06:00 (240 phút).

Bước:

```bash
chk 'console.log("a: 12:00 chính:", isMain(vn("2026-12-16T12:00:00")), "19:30 chính:", isMain(vn("2026-12-16T19:30:00")), "ngày 16/12:", win("2026-12-16", vn("2026-12-16T12:00:00"), null), "Giấc ngủ %:", pct(240, 450));
const need = v1.SLEEP.baseNeedMinutes.adult - Math.min(180, v1.SLEEP.napDeductionMax); const sp = 240 / need * 100;
console.log("b: 06:00 chính:", isMain(vn("2026-12-17T06:00:00")), "00:30 chính:", isMain(vn("2026-12-17T00:30:00")), "nhu cầu:", need, "Giấc ngủ %:", sp.toFixed(2), "hiển thị:", Math.round(sp), "dải Thiếu:", sp < v1.SLEEP.bands.sufficientMin);'
```

Mong đợi: `a: 12:00 chính: true 19:30 chính: false ngày 16/12: 2026-12-16 12:00 → 2026-12-17 04:00
Giấc ngủ %: 53.3`; `b: 06:00 chính: true 00:30 chính: false nhu cầu: 360 Giấc ngủ %: 66.67 hiển thị: 67
dải Thiếu: true`. Khớp hai ví dụ ở 3.2.3.

### MT-54-07: biên khung 03:00–14:00

Bước:

```bash
chk 'for (const t of ["02:59:59", "03:00:00", "14:00:00", "14:00:01"]) console.log(t, isMain(vn("2026-12-20T" + t)));'
```

Mong đợi: `02:59:59 false`, `03:00:00 true`, `14:00:00 true`, `14:00:01 false`. Đây là cách hiểu đề xuất
ở Q6; nếu chủ dự án chọn khác thì sửa `isMain` và ghi lại kết quả.

### MT-54-08: lệch múi giờ khi đi xa

Dữ liệu: bốn giấc ở bảng 3.2.4; một bản `sleep-daily` giả ở San Francisco (chuỗi GMT không hậu tố, như
Garmin trả).

Bước:

```bash
chk 'for (const [noi, gioVn] of [["Tokyo 23:30–06:30", "2026-12-20T04:30:00"], ["Paris 23:00–07:00", "2026-12-20T13:00:00"], ["Paris 00:30–08:30", "2026-12-20T14:30:00"], ["San Francisco 23:00–07:00", "2026-12-20T22:00:00"]]) console.log(noi, "dậy giờ VN", gioVn.slice(11, 16), "chính:", isMain(vn(gioVn)));
console.log("ngày 20/12 ở San Francisco:", win("2026-12-20", null, null));
console.log("Honolulu dậy 07:00 20/12 =", vnHM(new Date("2026-12-20T07:00:00-10:00")), "giờ VN");'
norm 'show(s.normalizeGarmin([row("c", "2026-12-20", { calendarDate: "2026-12-20", sleepStartTimestampGMT: "2026-12-20T07:00:00.0", sleepEndTimestampGMT: "2026-12-20T15:00:00.0", sleepTimeSeconds: 27000 })]));'
```

Mong đợi: Tokyo `04:30 chính: true`, Paris `13:00 chính: true`, Paris `14:30 chính: false`, San
Francisco `22:00 chính: false`; ngày 20/12 `2026-12-20 04:00 → 2026-12-21 04:00`; Honolulu
`2026-12-21 00:00 giờ VN`; chuẩn hoá cho `sleeps` ngày `2026-12-20`, `end` `2026-12-20T15:00:00.000Z`
(22:00 giờ Việt Nam). Khớp bảng và hạn chế ở 3.2.4.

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
grep -n '"missing_hrv"\|"main_sleep_too_short"\|"low_wear_coverage"\|"activities_only"\|"provisional"' packages/scoring/src/types.ts
grep -n 'no_main_sleep\|device_changed' packages/scoring/src/types.ts || echo "chưa có cờ cho hai nhãn mới"
grep -n 'ACTIVITIES_ONLY_LABEL = "Chỉ tính buổi tập"' packages/sources/src/garmin/merge-devices.ts
```

Mong đợi: năm cờ đầu có; lệnh hai in `chưa có cờ cho hai nhãn mới` (khớp Q18, chờ chủ dự án duyệt câu
chữ); nhãn "Chỉ tính buổi tập" trùng hằng số trong code.

## Kết quả agent PO chạy thử (10/12/2026)

| Ca | Kết quả |
|---|---|
| MT-53-01 … MT-53-06 | Đạt |
| MT-54-01 … MT-54-10 | Đạt; MT-54-05 và MT-54-10 xác nhận hai chỗ lệch đã ghi (Q2, Q18), không phải lỗi của tài liệu |
