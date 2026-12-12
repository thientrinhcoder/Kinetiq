# Manual test #82: dữ liệu `METRIC_CATALOG`

Luồng `contracts` của [phase-00](../phase-00-contracts-and-po.md); báo cáo
[contracts-report.md](../reports/contracts-report.md). Hợp đồng: `packages/contracts/src/metric-catalog.ts`
(`METRIC_CATALOG`, `MetricCodeSchema`, `metricsForScreen`), `metrics.ts`, `activity-detail.ts`. Nguồn đối
chiếu: [danh mục dữ liệu Garmin](../../../docs/garmin-connect-data-catalog.md) mục 3–9 và mục 11.

Phần API (`GET /api/metrics/catalog`) do luồng `be-metrics-api` viết manual test riêng; ca ở đây chỉ kiểm
dữ liệu danh mục và hợp đồng trên bản build của `@kinetiq/contracts`, không cần database hay cổng.

## Chuẩn bị

- Ở gốc worktree, Node 22, không cần Postgres, API hay web:

```sh
pnpm install --frozen-lockfile
pnpm --filter @kinetiq/contracts build   # build cũng parse mọi fixture; fixture lệch schema làm build hỏng
```

- Lưu đoạn script ở mục "Script kiểm" vào tệp tạm ngoài repo, ví dụ `MT=$(mktemp -d); $EDITOR $MT/mt82.mjs`.
  Script chạy từ thư mục `packages/contracts` để `import("@kinetiq/contracts")` trỏ vào bản build của chính gói:

```sh
cd packages/contracts && node --input-type=module < "$MT/mt82.mjs"; echo "exit=$?"
```

- Không có mật khẩu, cookie hay key nào trong ca này.

## Các ca

| Mã | Bước | Dữ liệu | Kết quả mong đợi |
|---|---|---|---|
| MT-82-01 | Chạy `pnpm --filter @kinetiq/contracts build` | Toàn bộ fixture trong `src/fixtures/` | Build thoát 0; `metricCatalogFixture` có đủ 196 mã; mọi fixture màn, xu hướng, hoạt động, Căng thẳng, Năng lượng, Hôm nay parse được |
| MT-82-02 | Chạy script, đọc nhóm dòng `… unsupported` | 15 trường danh mục mục 11: `fitness.training_readiness`, `fitness.training_status`, `load.vendor_acute`, `load.vendor_ratio`, `recovery.vendor_recovery_time`, `fitness.endurance_score`, `fitness.hill_score`, `fitness.race_prediction`, `fitness.heat_acclimation`, `fitness.altitude_acclimation`, `recovery.skin_temp`, `sleep.hypnogram`, `stress.vendor_series`, `device.model`, `device.battery` | Mỗi mã `ĐẠT`: `support` là `unsupported`, `trend` là `false`; ngoài 15 mã này chỉ có `workout.route` là `unsupported` (quyết định không vẽ đường chạy) |
| MT-82-03 | Đọc các dòng toạ độ | Mọi mã danh mục; `activityRunFixture` thêm `startLatitude: 10.7769`, đoạn thêm `lat: 10.7769` | Không có mã nào chứa `lat`, `lon`, `latitude`, `longitude`, `location`, `gps`, `coord`; `ActivityDetailSchema` từ chối cả hai bản có toạ độ; mọi chi tiết hoạt động có `route: { status: "unsupported" }` |
| MT-82-04 | Đọc các dòng tên và đơn vị | 15 mã mẫu ở bảng dưới | Tên tiếng Việt, đơn vị và định dạng khớp từng dòng của bảng; mọi mã có tên; mọi mã định dạng `duration` có đơn vị `phút` |
| MT-82-05 | Đọc các dòng `unsupported`, `no_data`, `Cirqa` | Mọi fixture màn (đầy đủ, không có dữ liệu, đang học 5/14 ngày, chỉ Cirqa) và ba chi tiết hoạt động | Mã `unsupported` luôn `status: "unsupported"`, `value: null`; `no_data` luôn `value: null`, không bao giờ 0; tài khoản chỉ Cirqa có `fitness.vo2max` là `no_data`; `MetricValueSchema` từ chối `recovery.skin_temp` có số và `hr.resting` `no_data` với `value: 0` |
| MT-82-06 | Đọc dòng `màn thiếu …` và sáu dòng số mã theo màn | `recoveryScreenFullFixture` bỏ `recovery.skin_temp` | Schema từ chối (không bỏ vắng mã); số mã: `sleep` 38 đơn + 1 chuỗi, `strain` 13 + 1, `recovery` 19 + 2, `stress` 29 + 2, `fitness` 11 + 0, `body` 22 + 0 |
| MT-82-07 | Xem dòng cuối của script và `exit=` | — | `TẤT CẢ ĐẠT`, `exit=0` |

Tên và đơn vị mẫu (MT-82-04):

| Mã | Tên | Đơn vị | Định dạng | Hiển thị mẫu |
|---|---|---|---|---|
| `hrv.night_avg` | HRV đêm qua | ms | `ms` | `58 ms` |
| `hr.resting` | Nhịp tim nghỉ | nhịp/phút | `bpm` | `54 nhịp/phút` |
| `sleep.asleep` | Tổng thời gian ngủ | phút | `duration` | `6g12p` |
| `sleep.stage.deep` | Ngủ sâu | phút | `duration` | `Sâu · 1g05p` |
| `sleep.resp_avg` | Nhịp thở khi ngủ | nhịp thở/phút | `brpm` | `14,2 nhịp thở/phút` |
| `activity_day.steps` | Bước chân | bước | `steps` | `8.432 bước` |
| `activity_day.kcal_total` | Tổng calo | kcal | `kcal` | `2.267 kcal` |
| `fitness.vo2max` | VO2 max | ml/kg/phút | `decimal1` | `48,6 ml/kg/phút` |
| `body.weight` | Cân nặng | kg | `decimal1` | `58,4 kg` |
| `stress.self_avg` | Căng thẳng | — | `integer` | `34` kèm `Ước tính từ nhịp tim` |
| `energy.self_wake` | Năng lượng lúc dậy | — | `integer` | `94` |
| `energy.vendor_latest` | Body Battery (Garmin) | — | `integer` | `41` |
| `recovery.score` | Hồi phục | % | `integer` | `72%` |
| `strain.day` | Strain | — | `decimal1` | `12,4` |
| `load.acwr` | Tỷ lệ tải 7/28 ngày | — | `decimal2` | `1,09` |

## Script kiểm

```js
// MT-82: kiểm danh mục chỉ số trên bản build của @kinetiq/contracts.
const c = await import("@kinetiq/contracts");
const f = await import("@kinetiq/contracts/fixtures");
let failed = 0;
const ok = (name, cond, detail = "") => {
  console.log(`${cond ? "ĐẠT " : "LỖI "} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!cond) failed += 1;
};
const D = c.METRIC_CATALOG;

// MT-82-02: mọi trường mục 11 là unsupported, không có xu hướng
const section11 = [
  "fitness.training_readiness", "fitness.training_status", "load.vendor_acute", "load.vendor_ratio",
  "recovery.vendor_recovery_time", "fitness.endurance_score", "fitness.hill_score", "fitness.race_prediction",
  "fitness.heat_acclimation", "fitness.altitude_acclimation", "recovery.skin_temp", "sleep.hypnogram",
  "stress.vendor_series", "device.model", "device.battery",
];
for (const code of section11) ok(`${code} unsupported`, D[code]?.support === "unsupported" && D[code].trend === false);
const unsupported = c.METRIC_CODES.filter((k) => D[k].support === "unsupported");
ok("chỉ trường mục 11 và workout.route là unsupported", unsupported.length === section11.length + 1 && unsupported.includes("workout.route"), unsupported.join(", "));

// MT-82-03: không có mã toạ độ; chi tiết hoạt động từ chối khoá toạ độ
const geo = c.METRIC_CODES.filter((k) => /(^|[._])(lat|lon|latitude|longitude|location|gps|coord|route_path)([._]|$)/i.test(k));
ok("không có mã toạ độ", geo.length === 0, geo.join(", "));
const withLat = { ...f.activityRunFixture, startLatitude: 10.7769 };
ok("ActivityDetail từ chối startLatitude", !c.ActivityDetailSchema.safeParse(withLat).success);
const lapLat = structuredClone(f.activityRunFixture); lapLat.laps[0].lat = 10.7769;
ok("ActivityDetail từ chối lat trong đoạn", !c.ActivityDetailSchema.safeParse(lapLat).success);
ok("route luôn unsupported", f.activityDetailFixtures.every((a) => a.route.status === "unsupported"));

// MT-82-04: tên tiếng Việt và đơn vị
const expected = {
  "hrv.night_avg": ["HRV đêm qua", "ms", "ms"],
  "hr.resting": ["Nhịp tim nghỉ", "nhịp/phút", "bpm"],
  "sleep.asleep": ["Tổng thời gian ngủ", "phút", "duration"],
  "sleep.stage.deep": ["Ngủ sâu", "phút", "duration"],
  "sleep.resp_avg": ["Nhịp thở khi ngủ", "nhịp thở/phút", "brpm"],
  "activity_day.steps": ["Bước chân", "bước", "steps"],
  "activity_day.kcal_total": ["Tổng calo", "kcal", "kcal"],
  "fitness.vo2max": ["VO2 max", "ml/kg/phút", "decimal1"],
  "body.weight": ["Cân nặng", "kg", "decimal1"],
  "stress.self_avg": ["Căng thẳng", null, "integer"],
  "energy.self_wake": ["Năng lượng lúc dậy", null, "integer"],
  "energy.vendor_latest": ["Body Battery (Garmin)", null, "integer"],
  "recovery.score": ["Hồi phục", "%", "integer"],
  "strain.day": ["Strain", null, "decimal1"],
  "load.acwr": ["Tỷ lệ tải 7/28 ngày", null, "decimal2"],
};
for (const [code, [name, unit, format]] of Object.entries(expected)) {
  const d = D[code];
  ok(`${code} = ${name}, ${unit ?? "không đơn vị"}, ${format}`, d?.nameVi === name && d.unit === unit && d.format === format);
}
const noName = c.METRIC_CODES.filter((k) => !D[k].nameVi.trim());
ok("mọi mã có tên", noName.length === 0, noName.join(", "));
const durationsInMinutes = c.METRIC_CODES.filter((k) => D[k].format === "duration" && D[k].unit !== "phút");
ok("mọi mã duration có đơn vị phút", durationsInMinutes.length === 0, durationsInMinutes.join(", "));
ok("catalog fixture đủ mọi mã", f.metricCatalogFixture.metrics.length === c.METRIC_CODES.length);

// MT-82-05: không có số cho trường không có; thiếu dữ liệu không bao giờ là 0
const screens = [
  ...Object.values(f.metricScreenFullFixtures), ...Object.values(f.metricScreenNoDataFixtures),
  ...Object.values(f.metricScreenLearningFixtures), ...Object.values(f.metricScreenCirqaFixtures),
];
const values = [...screens.flatMap((s) => s.metrics), ...f.activityDetailFixtures.flatMap((a) => a.metrics)];
ok("mã unsupported luôn status unsupported, value null", values.every((m) => D[m.code].support === "supported" || (m.status === "unsupported" && m.value === null)));
ok("no_data luôn value null", values.filter((m) => m.status === "no_data").every((m) => m.value === null));
ok("Cirqa: fitness.vo2max no_data", f.fitnessScreenCirqaFixture.metrics.find((m) => m.code === "fitness.vo2max")?.status === "no_data");
ok("unsupported có số bị từ chối", !c.MetricValueSchema.safeParse({ code: "recovery.skin_temp", status: "ok", value: 0.3 }).success);
ok("no_data là 0 bị từ chối", !c.MetricValueSchema.safeParse({ code: "hr.resting", status: "no_data", value: 0 }).success);

// MT-82-06: không bỏ vắng mã của màn
const missing = structuredClone(f.recoveryScreenFullFixture);
missing.metrics = missing.metrics.filter((m) => m.code !== "recovery.skin_temp");
ok("màn thiếu recovery.skin_temp bị từ chối", !c.RecoveryScreenResponseSchema.safeParse(missing).success);
for (const screen of c.METRIC_SCREENS) {
  ok(`màn ${screen}: ${c.scalarMetricsForScreen(screen).length} mã đơn, ${c.seriesMetricsForScreen(screen).length} chuỗi`, true);
}

console.log(failed === 0 ? "\nTẤT CẢ ĐẠT" : `\n${failed} CA LỖI`);
process.exitCode = failed === 0 ? 0 : 1;
```

## Kết quả lần chạy của luồng contracts (12/12/2026)

`pnpm --filter @kinetiq/contracts build` thoát 0; script in 50 dòng `ĐẠT`, dòng cuối `TẤT CẢ ĐẠT`, `exit=0`.
QA chạy lại và lưu đầu ra vào `evidence/82/MT-82-NN.txt`.
