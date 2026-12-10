# Manual test #41: gộp dữ liệu hai thiết bị của cùng một người (BE)

AC: khoảng thời gian trùng không bị tính Strain hai lần. Quy tắc:
[docs/garmin-multi-device-rules.md](../../../docs/garmin-multi-device-rules.md) (mục 4.3, 4.4, 5, 8).
Phạm vi: `packages/sources/src/garmin/merge-devices.ts` (`mergeHrSamples`, `selectPrimaryActivities`,
`primaryZoneWeights`, `strainInputForDay`, `napUnionSeconds`, `physiologicalDayWindow`), `normalizeGarmin`
dùng `mergeHrSamples`, lệnh `strain-input:show` của `apps/worker`, chế độ `overlap-activity` của
`tools/garmin-fake`. Công thức Strain (TRIMP, thang 0–21) thuộc E3; #41 chứng minh AC bằng **đầu vào**
Strain: ngày có mẫu nhịp tim chỉ dùng `hr_samples`, ngày không có mẫu chỉ dùng giây theo vùng của bản
ghi chính.

Agent phát triển chạy thử 08/12/2026 trên nhánh `feat/e2-be-merge`, database `kinetiq_e2_merge`, máy
chủ giả lập cổng 4642: MT-41-01 … MT-41-08 **đạt** (kết quả ghi ở từng ca). Agent QA chạy lại và lưu
evidence vào `evidence/41/MT-41-NN.txt` (lệnh và đầu ra đã lọc). **Không gọi Garmin thật**: `sync:once`
phải in `Nguồn garmin: http://127.0.0.1:<cổng giả lập>`; thấy địa chỉ khác thì dừng ngay.

**Dữ liệu cá nhân.** `strain-input:show` in giờ bắt đầu, thời lượng và giây theo vùng của buổi tập thật
trong spike. Evidence chỉ giữ dòng đếm (lọc bằng `grep` như trong từng ca) và kết quả so sánh
`bằng`/`KHÁC`; không chép bảng buổi tập hay số giây vào evidence.

## Chuẩn bị

- Gốc worktree, `pnpm install` xong, Postgres Docker `kinetiq-postgres` cổng **5433** (không dùng 5432).
- `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ tới database luồng QA (`kinetiq_e2_qa`);
  `apps/api/.env` có `KINETIQ_ENCRYPTION_KEY` dev. Luồng phát triển dùng `kinetiq_e2_merge`.
- `apps/worker/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT` (thêm dòng, không
  ghi đè tệp).
- Cổng giả lập QA **4661** (luồng phát triển: 4642). `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.

```bash
export DB=kinetiq_e2_qa FAKE_PORT=4661
export K1=fake-key-mt41-owner-000000000000001 K2=fake-key-mt41-other-000000000000002
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
pnpm --filter "@kinetiq/worker^..." build && pnpm --filter @kinetiq/worker queue:migrate
grep -q GARMIN_PERSONAL_API_BASE_URL apps/worker/.env || \
  printf 'GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:%s\n' $FAKE_PORT >> apps/worker/.env
psql_admin() { docker exec kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
# Truy vấn dưới RLS như worker: role kinetiq_app, ngữ cảnh người dùng $1; $3 = commit để ghi
as_user() { psql_admin -Atc "begin; set local role kinetiq_app; select set_config('app.user_id','$1',true), set_config('app.role','member',true); $2; ${3:-rollback};" | tail -n +3; }
w() { pnpm --filter @kinetiq/worker "$@" > /tmp/mt41.out 2>&1; c=$?; grep -v '^\$ \|build\|^\.\./\|Scope\|^> ' /tmp/mt41.out; echo "exit=$c"; }
# Chỉ dòng đếm của strain-input:show, đủ cho evidence
show() { w strain-input:show -- --user "$1" --date "$2" | grep -E '^(Khoảng|Buổi tập|Nguồn|exit)'; }
# Tổng giây theo vùng (dòng "Tổng" khi dự phòng, dòng "Tham khảo" khi có mẫu nhịp tim); chỉ dùng để so sánh
zone_total() { w strain-input:show -- --user "$1" --date "$2" | grep -E '^(Tổng|Tham khảo)' | sed 's/.*tổng //'; }
```

Hai người dùng thử và key thử (của máy chủ giả lập, không phải key Garmin), như MT-37:

```bash
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt41-owner','Người thử MT-41','mt41-owner@kinetiq.test',true),
  ('mt41-other','Người khác MT-41','mt41-other@kinetiq.test',true) on conflict do nothing"
WORKER_PKG="$PWD/apps/worker/package.json" node --env-file=apps/api/.env --input-type=module -e '
import { createRequire } from "node:module";
const db = await import(createRequire(process.env.WORKER_PKG).resolve("@kinetiq/db"));
const key = db.loadEncryptionKey();
const { db: conn, pool } = db.createDatabase(process.env.KINETIQ_DATABASE_URL);
for (const [userId, apiKey] of [["mt41-owner", process.env.K1], ["mt41-other", process.env.K2]]) {
  await db.withUserContext(conn, { userId, role: "member" }, (tx) => db.saveSourceKey(tx, { userId, source: "garmin", apiKey }, key));
  const back = await db.withUserContext(conn, { userId, role: "member" }, (tx) => db.readSourceKey(tx, { userId, source: "garmin" }, key));
  console.log(userId, "đọc lại khớp:", back?.apiKey === apiKey, "status:", back?.status);
}
await pool.end();'
```

Mong đợi: hai dòng `… đọc lại khớp: true status: unverified`.

Terminal riêng cho máy chủ giả lập (dừng bằng Ctrl+C ở cuối, hoặc `kill <PID>` nếu chạy nền):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT \
GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$K1,$K2" pnpm --filter @kinetiq/garmin-fake start 2>&1 | tee /tmp/kinetiq-mt41-fake.log
```

`strain-input:show` build lại các gói phụ thuộc mỗi lần (vài giây). Ngày sinh lý 2026-11-12 của spike
có một buổi tập (`indoor_cardio`, không quãng đường, có giây theo vùng); 2026-11-14 có hai buổi
(`boxing`, `strength_training`), không chồng nhau.

## Các ca

### MT-41-01 Dữ liệu spike qua giả lập, chế độ mặc định: không loại buổi nào

```bash
w sync:once -- --user mt41-owner --from 2026-10-16 --to 2026-11-14
for d in $(seq 0 29 | xargs -I{} date -j -v+{}d -f %F 2026-10-16 +%F); do
  w strain-input:show -- --user mt41-owner --date $d | grep -E '^Buổi tập' | sed "s/^/$d /"
done | tee /tmp/mt41-01.txt
grep -c 'bị loại vì trùng: 0' /tmp/mt41-01.txt; grep -vc 'bị loại vì trùng: 0' /tmp/mt41-01.txt
```

(`date -j -v` là cú pháp macOS; Linux dùng `date -d "2026-10-16 +{} day" +%F`.)

Mong đợi: `sync:once` `succeeded`, `activities 18`; 30 dòng, dòng đếm cuối in `30` rồi `0` (không ngày
nào có buổi bị loại); tổng cột "Buổi tập" qua 30 ngày là 18; mọi ngày có buổi tập đều có nguồn
`hr_samples` (kiểm thêm: `grep -c 'Nguồn: hr_samples'` trên cùng vòng lặp với `^Nguồn` thay `^Buổi tập`).

Kết quả agent phát triển: **đạt**. 14 ngày có buổi tập (11 ngày 1 buổi, 31/10 và
14/11 2 buổi, 10/11 3 buổi), tổng 18 buổi, 18 bản ghi chính, 0 buổi bị loại; không ngày nào rơi vào dự
phòng.

### MT-41-02 Ngày có mẫu nhịp tim: nguồn `hr_samples`, buổi tập không cộng thêm

```bash
w sync:once -- --user mt41-owner --from 2026-11-10 --to 2026-11-14
show mt41-owner 2026-11-12
zone_total mt41-owner 2026-11-12 > /tmp/mt41-zone-truoc.txt
```

Mong đợi: `Khoảng: 2026-11-12 … → 2026-11-13 …` (đầu và cuối là "giờ dậy");
`Buổi tập: 1 · bản ghi chính: 1 · bị loại vì trùng: 0`; `Nguồn: hr_samples · 721 mẫu hợp lệ …`; dòng
"Giây theo vùng của buổi tập KHÔNG vào Strain ngày". `exit=0`.

Kết quả agent phát triển: **đạt**, đúng các dòng trên.

### MT-41-03 Chèn buổi trùng giờ (chế độ `overlap-activity`): buổi phụ bị loại, đầu vào Strain không đổi

```bash
curl -s -XPOST localhost:$FAKE_PORT/__fake/mode -d '{"mode":"overlap-activity"}' | jq .global.overlapActivity
w sync:once -- --user mt41-owner --from 2026-11-10 --to 2026-11-14 | grep -E 'Nguồn|activities|succeeded|exit'
as_user mt41-owner "select count(*), count(distinct source_activity_id),
  count(*) filter (where activity_type = 'stop_watch' and source_activity_id::bigint >= 1000000000000) from activities"
show mt41-owner 2026-11-12
zone_total mt41-owner 2026-11-12 > /tmp/mt41-zone-sau.txt
cmp -s /tmp/mt41-zone-truoc.txt /tmp/mt41-zone-sau.txt && echo "tổng giây vùng: bằng" || echo "tổng giây vùng: KHÁC"
show mt41-owner 2026-11-14
```

Mong đợi:

- `true`; `sync:once` `succeeded`, `activities 12`; SQL in `12|12|6` (bảng có cả buổi gốc lẫn bản chèn).
- 2026-11-12: `Buổi tập: 2 · bản ghi chính: 1 · bị loại vì trùng: 1`; nguồn vẫn
  `hr_samples · 721 mẫu hợp lệ` (số mẫu và số giây có nhịp tim như MT-41-02); `tổng giây vùng: bằng`.
- Bảng buổi tập (không chép vào evidence): một buổi `chính`, một buổi `phụ (trùng <id>)`. Bản chèn dài
  hơn 7 phút và buổi gốc không có quãng đường, nên theo thứ tự ưu tiên (quãng đường → giây theo vùng →
  thời lượng → id) bản `stop_watch` là bản ghi chính, `indoor_cardio` là buổi phụ. Với buổi có quãng
  đường (ví dụ `running`), buổi gốc là bản ghi chính (MT-40-14).
- 2026-11-14: `Buổi tập: 4 · bản ghi chính: 2 · bị loại vì trùng: 2`.

Kết quả agent phát triển: **đạt**, đúng các dòng trên.

### MT-41-04 Ngày không có mẫu nhịp tim: dự phòng chỉ dùng vùng của bản ghi chính

Vẫn ở chế độ `overlap-activity`. Xoá mẫu nhịp tim của ngày sinh lý 2026-11-12 (giờ lấy từ dòng `Khoảng`
của MT-41-02), xem đầu vào, rồi khôi phục bằng `renormalize`:

```bash
KHOANG=$(w strain-input:show -- --user mt41-owner --date 2026-11-12 | grep '^Khoảng')
S=$(echo "$KHOANG" | sed -E 's/^Khoảng: ([0-9-]+ [0-9:]+) → ([0-9-]+ [0-9:]+).*/\1/')
E=$(echo "$KHOANG" | sed -E 's/^Khoảng: ([0-9-]+ [0-9:]+) → ([0-9-]+ [0-9:]+).*/\2/')
as_user mt41-owner "delete from hr_samples where user_id='mt41-owner' and ts >= '$S+07' and ts < '$E+07'" commit
show mt41-owner 2026-11-12
zone_total mt41-owner 2026-11-12 > /tmp/mt41-zone-dp-chen.txt
cmp -s /tmp/mt41-zone-truoc.txt /tmp/mt41-zone-dp-chen.txt && echo "dự phòng có chèn: bằng" || echo "dự phòng có chèn: KHÁC"
```

Mong đợi: `DELETE 721`; `Buổi tập: 2 · bản ghi chính: 1 · bị loại vì trùng: 1`;
`Nguồn: activities (dự phòng, nhãn "Chỉ tính buổi tập") · không có mẫu nhịp tim hợp lệ trong ngày`;
bảng hệ số chỉ có **một** dòng (bản ghi chính, hệ số 1); `dự phòng có chèn: bằng` (tổng giây vùng bằng
tổng của một buổi, không gấp đôi).

Kết quả agent phát triển: **đạt**.

### MT-41-05 `renormalize --compare` vẫn thoát 0

```bash
w renormalize -- --user mt41-owner --from 2026-11-10 --to 2026-11-14 --compare | grep -E 'KHÁC|Giống|exit'   # lần 1: khôi phục mẫu đã xoá
w renormalize -- --user mt41-owner --from 2026-11-10 --to 2026-11-14 --compare | grep -E 'KHÁC|Giống|exit'   # lần 2
```

Mong đợi: lần 1 `KHÁC ở: hr_samples`, `exit=1` (đúng: MT-41-04 đã xoá mẫu, renormalize ghi lại 721 mẫu
từ bản thô); lần 2 `Giống hệt: …`, `exit=0`. Gộp hai thiết bị chạy lúc đọc nên chuẩn hoá lại vẫn tất
định, kể cả khi bảng có buổi chèn.

Kết quả agent phát triển: **đạt** (lần 1 `KHÁC ở: hr_samples` exit 1, lần 2 exit 0). Trước khi xoá mẫu,
`renormalize --compare` ở chế độ chèn cũng in `Giống hệt`, exit 0.

### MT-41-06 Tắt chế độ: về lại một buổi, dự phòng cho cùng tổng giây vùng

```bash
curl -s -XPOST localhost:$FAKE_PORT/__fake/mode -d '{"mode":"reset"}' | jq .global.overlapActivity
w sync:once -- --user mt41-owner --from 2026-11-10 --to 2026-11-14 | grep -E 'activities|exit'
as_user mt41-owner "select count(*) from activities"
w renormalize -- --user mt41-owner --from 2026-11-10 --to 2026-11-14 --compare | grep -E 'activities:|KHÁC|Giống|exit'
w renormalize -- --user mt41-owner --from 2026-11-10 --to 2026-11-14 --compare | grep -E 'KHÁC|Giống|exit'
as_user mt41-owner "delete from hr_samples where user_id='mt41-owner' and ts >= '$S+07' and ts < '$E+07'" commit
show mt41-owner 2026-11-12
zone_total mt41-owner 2026-11-12 > /tmp/mt41-zone-dp-goc.txt
cmp -s /tmp/mt41-zone-dp-chen.txt /tmp/mt41-zone-dp-goc.txt && echo "dự phòng gốc = dự phòng có chèn: bằng" || echo "KHÁC"
w renormalize -- --user mt41-owner --from 2026-11-10 --to 2026-11-14 | grep exit
```

Mong đợi: `false`; `sync:once` ghi `activities 6` nhưng bảng vẫn **12** dòng (đồng bộ chỉ upsert, không
xoá buổi đã biến mất khỏi Garmin; xem lưu ý trong báo cáo `be-merge`); `renormalize --compare` lần 1
`KHÁC ở: activities` (12 → 6 dòng), lần 2 `Giống hệt`, exit 0; sau khi xoá mẫu:
`Buổi tập: 1 · bản ghi chính: 1 · bị loại vì trùng: 0`, nguồn `activities`; `… bằng`.

Kết quả agent phát triển: **đạt**.

### MT-41-07 RLS: người khác không thấy dữ liệu

```bash
show mt41-other 2026-11-12
```

Mong đợi: `Buổi tập: 0 · bản ghi chính: 0 · bị loại vì trùng: 0`, `Nguồn: không có …`, `exit=0`.

Kết quả agent phát triển: **đạt**.

### MT-41-08 Lỗi tham số

```bash
w strain-input:show -- --user mt41-owner --date 12/11/2026
w strain-input:show -- --user mt41-owner
w strain-input:show -- --user mt41-owner --date 2026-11-12 --from 2026-11-10
```

Mong đợi: lần lượt `Ngày "12/11/2026" phải có dạng YYYY-MM-DD. Cách dùng: …`, `Thiếu tham số. Cách
dùng: …`, `Unknown option '--from'`; cả ba `exit=1`, không in chuỗi kết nối database. Ngày không có thật
(`2026-02-30`) cũng bị từ chối như ngày sai dạng.

Kết quả agent phát triển: **đạt**.

## Dọn dẹp

Dừng máy chủ giả lập (Ctrl+C hoặc `kill <PID>`), kiểm `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.
Xoá dữ liệu thử nếu cần: `psql_admin -c "delete from \"user\" where id like 'mt41-%'"` (xoá dây chuyền).

## Kết quả chạy thử (agent phát triển, 08/12/2026)

Xem [reports/be-merge-report.md](../reports/be-merge-report.md), mục Kiểm chứng.
