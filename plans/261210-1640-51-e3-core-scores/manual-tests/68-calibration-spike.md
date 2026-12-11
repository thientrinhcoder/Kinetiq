# Manual test #68: hiệu chỉnh điểm trên 30 ngày dữ liệu Garmin thật

Phạm vi: lệnh `sources:connect-from-env`, `backfill:run`, `sync:once`, `scores:recompute`, và lệnh mới
`scores:calibration` (`apps/worker/src/scripts/score-calibration-report.ts`). Kết quả đọc ở
[docs/spikes/score-calibration-30d.md](../../../docs/spikes/score-calibration-30d.md).

**Dùng Garmin thật** (`https://personal.connectapi.garmin.com`), không dùng máy chủ giả lập. Key chỉ đi qua
`sources:connect-from-env`; không in, không chép, không commit. Evidence chỉ chứa lệnh, số đếm và số tổng
hợp: không có chuỗi số đo, HRV, nhịp tim hay giấc ngủ theo ngày.

## Chuẩn bị

Lệnh viết cho **zsh/bash**, chạy ở gốc worktree. Postgres Docker `kinetiq-postgres` cổng 5433; `.env` gốc,
`apps/api/.env`, `apps/worker/.env` trỏ `kinetiq_e3_real` và **không** đặt `GARMIN_PERSONAL_API_BASE_URL`.

```bash
export EV=plans/261210-1640-51-e3-core-scores/evidence/68-spike
mkdir -p "$EV"
pnpm install && pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
pnpm build >/dev/null && pnpm --filter @kinetiq/worker queue:migrate
pa() { docker exec -i kinetiq-postgres psql -U postgres -d kinetiq_e3_real -X "$@"; }
w() { pnpm --silent --filter @kinetiq/worker "$@" 2>&1 | grep -v -e '^\$ ' -e ' build' -e '^Scope' -e '^\.\./'; }
pa -c "insert into \"user\"(id,name,email,email_verified) values ('spike-owner','Chủ dự án (thử)','owner@kinetiq.test',true) on conflict do nothing" \
   -c "insert into profiles(user_id,birth_year,sex) values ('spike-owner',1988,'unspecified') on conflict do nothing"
```

Hồ sơ thử dùng năm sinh 1988 và giới `unspecified` làm giá trị tạm; đổi hồ sơ sẽ đổi Strain (HRmax, hệ số `b`).

## Các ca

### MT-68-01 Kết nối key thật

```bash
( set -a; source "/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/tools/garmin-spike/.env"; set +a
  pnpm --silent --filter @kinetiq/api sources:connect-from-env -- --email owner@kinetiq.test 2>&1 \
  | grep -v -e '^\$ ' -e 'build' -e '^Scope' -e '^\.\./' -e ERR_PNPM -e 'Exit status' -e '^/' ) | tee "$EV/MT-68-01-connect.txt"
```

Mong đợi: `ok=true errorCode=null status=active`; đầu ra không chứa key (`grep -F` key trong `plans docs apps`
không ra file nào).

### MT-68-02 Nạp lịch sử 28 ngày gần nhất

```bash
w backfill:run -- --user spike-owner | tee "$EV/MT-68-02-backfill-28d.txt"
```

Mong đợi: dòng đầu `Nguồn garmin: https://personal.connectapi.garmin.com`, kết thúc `Xong: 28/28 ngày`.

### MT-68-03 Nạp sâu hơn bằng `sync:once`, mỗi khúc 7 ngày

`backfill:run` chỉ nạp 28 ngày, nên các khúc cũ hơn nạp bằng `sync:once` (khoảng tối đa 30 ngày/lần; dùng 7
ngày cho nhẹ nguồn). Tám khúc, từ 2026-11-07…13 lùi tới 2026-09-19…25:

```bash
for r in "2026-11-07 2026-11-13" "2026-10-31 2026-11-06" "2026-10-24 2026-10-30" "2026-10-17 2026-10-23" \
         "2026-10-10 2026-10-16" "2026-10-03 2026-10-09" "2026-09-26 2026-10-02" "2026-09-19 2026-09-25"; do
  set -- $r; echo "== $1 … $2"; w sync:once -- --user spike-owner --from $1 --to $2 | grep -v '^Job recompute'
done | sed 's/spike-owner/<user>/' | tee "$EV/MT-68-03-load-older.txt"
pa -At -c "select 'daily_metrics|'||count(*)||'|'||min(metric_date)||'|'||max(metric_date)||'|có HRV '||count(hrv_night_avg_ms)||'|có BB max '||count(body_battery_max) from daily_metrics" \
  | tee "$EV/MT-68-03-counts.txt"
```

Mong đợi: mỗi khúc `succeeded`, `exit=0`; `daily_metrics` 84 dòng, 2026-09-19 … 2026-12-11 (≥ 58 ngày).
Không có worker chạy nên các job `recompute-scores` xếp trong lúc nạp ở lại hàng đợi; điểm do MT-68-04 tính.

### MT-68-04 Tính lại điểm toàn khoảng

```bash
w scores:recompute -- --user spike-owner --from 2026-09-19 --to 2026-12-11 | sed 's/spike-owner/<user>/' | tee "$EV/MT-68-04-recompute.txt"
pa -At -c "select kind||'|'||algo_version||'|'||count(*)||'|'||coalesce(string_agg(distinct confidence, ','),'') from scores group by kind, algo_version order by kind" \
  | tee "$EV/MT-68-04-score-counts.txt"
```

Mong đợi: `ngay_tinh_lai 84`, `dong_xoa 0`; `algo_version` toàn `1.1.0`; Hồi phục ít hơn Giấc ngủ và Strain vì 7
ngày đầu nền HRV còn học và ngày thiếu HRV chưa có dòng (xem ghi chú nullable trong báo cáo).

### MT-68-05 Chạy báo cáo, chạy lại cho cùng đầu ra

```bash
w scores:calibration -- --user spike-owner > "$EV/MT-68-05-report-run1.txt"
w scores:calibration -- --user spike-owner --energy "$PWD/plans/261210-1640-51-e3-core-scores/reports/cam-nhan.csv" > "$EV/MT-68-05-report-run2.txt"
diff "$EV/MT-68-05-report-run1.txt" "$EV/MT-68-05-report-run2.txt" && echo SAME
```

Mong đợi: đầu ra chỉ có số tổng hợp (số ngày, tỷ lệ dải, trung vị, Spearman, đạt/lệch), dòng đầu
`Người dùng: <đã che>`; `SAME` vì file `cam-nhan.csv` mẫu chưa điền cột năng lượng nên chỉ tiêu cảm nhận bị bỏ
qua. Số ngày đủ cả ba loại ≥ 30.

### MT-68-06 Cửa sổ 30 ngày gần nhất

```bash
w scores:calibration -- --user spike-owner --from 2026-11-12 --to 2026-12-11 | tee "$EV/MT-68-06-report-last30.txt"
```

Mong đợi: 30 ngày, đủ cả ba loại 29 ngày (một ngày thiếu HRV).

### MT-68-07 Quét rò rỉ

```bash
grep -rlF -f <(grep '^GARMIN_PERSONAL_API_KEY_OWNER=' "/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/tools/garmin-spike/.env" | cut -d= -f2- | tr -d "\"'") plans docs apps/worker/src; echo "exit=$?"
grep -rc spike-owner "$EV" | grep -v ':0$'
```

Mong đợi: `exit=1` (không file nào chứa key); không file evidence nào chứa mã người dùng thật.

## Kết quả lần chạy của agent phát triển

Chạy ngày 11/12/2026. Database `kinetiq_e3_real`, Garmin thật. 7/7 ca đạt.

| Ca | Kết quả | Evidence |
|---|---|---|
| MT-68-01 | Đạt: `ok=true status=active` | `MT-68-01-connect.txt` |
| MT-68-02 | Đạt: 28/28 ngày (14/11–11/12), 4 khúc | `MT-68-02-backfill-28d.txt` |
| MT-68-03 | Đạt: 8 khúc `succeeded`; 84 ngày (19/09–11/12), có HRV 76, Body Battery 84 | `MT-68-03-load-older.txt`, `MT-68-03-counts.txt` |
| MT-68-04 | Đạt: 84 ngày, 229 dòng (recovery 69, sleep 76, strain 84) | `MT-68-04-recompute.txt`, `MT-68-04-score-counts.txt` |
| MT-68-05 | Đạt: 69 ngày đủ cả ba loại; hai lần chạy giống hệt (`SAME`, cùng SHA-1) | `MT-68-05-report-run1.txt`, `MT-68-05-report-run2.txt` |
| MT-68-06 | Đạt: 30 ngày, 29 ngày đủ ba loại | `MT-68-06-report-last30.txt` |
| MT-68-07 | Đạt: không file nào chứa key, không mã người dùng thật | (kết quả ghi ở đây) |
