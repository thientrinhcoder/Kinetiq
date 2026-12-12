# Manual test #224: lưu chuỗi Căng thẳng theo ngày và nền 28 ngày (BE)

AC: dữ liệu về muộn làm chuỗi ngày đó được tính lại. Luồng `be-derived` của
[phase-02](../phase-02-chart-lib-api-derived-screens.md); báo cáo [be-derived-report.md](../reports/be-derived-report.md).
Phạm vi: migration `0015_derived_days.sql` (bảng `derived_days`, RLS), job `recompute-derived` xếp sau
`recompute-scores`, lệnh `derived:recompute`. Không có API hay UI (luồng khác đọc bảng này).

Agent phát triển chạy thử 12/12/2026 trên `kinetiq_e5_derived`, máy chủ giả lập cổng 4943: MT-224-01 …
MT-224-07 **đạt** (kết quả ghi ở từng ca). Agent QA chạy lại trên database và cổng của luồng QA, lưu
`evidence/224/MT-224-NN.txt` (lệnh và đầu ra). Evidence không chép số đo sức khoẻ: chỉ số dòng, ngày,
`computed_at`, băm, trạng thái. **Không gọi Garmin thật**: lệnh đồng bộ phải in
`Nguồn garmin: http://127.0.0.1:<cổng giả lập>`.

## Chuẩn bị

- Gốc worktree, `pnpm install --frozen-lockfile`, Postgres Docker `kinetiq-postgres` cổng **5433**.
- `.env` gốc (có `KINETIQ_DATABASE_OWNER_URL` và `KINETIQ_DATABASE_URL` trỏ `kinetiq_e5_qa`),
  `apps/api/.env`, `apps/worker/.env` (`KINETIQ_DATABASE_URL`, `KINETIQ_ENCRYPTION_KEY`,
  `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:$FAKE_PORT`), quyền 600, không in giá trị.
- Key thử của máy chủ giả lập (chuỗi thử, không phải key Garmin): `K1=fake-key-mt224-owner-000000000001`.

```bash
export DB=kinetiq_e5_qa FAKE_PORT=4961 FAKE=http://127.0.0.1:4961 K1=fake-key-mt224-owner-000000000001
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d "$DB" -X "$@"; }
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \|^\.\./\|Scope\|\.env not found'; }
mkdir -p data/db-backups
pnpm --filter @kinetiq/db db:setup
pnpm --filter @kinetiq/db migrate && pnpm --filter @kinetiq/worker queue:migrate && pnpm build >/dev/null
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values ('mt224-owner','Người thử MT-224','mt224-owner@kinetiq.test',true) on conflict do nothing"
```

Lưu key thử bằng `saveSourceKey` như khối "Người dùng thử" của
[81-garmin-fields.md](./81-garmin-fields.md) (thay `mt81-owner` bằng `mt224-owner`, key `$K1`).

Terminal riêng cho máy chủ giả lập (dừng bằng Ctrl+C ở cuối):

```bash
GARMIN_FAKE_PORT=$FAKE_PORT GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$K1" pnpm --filter @kinetiq/garmin-fake start
```

Terminal riêng cho worker (dừng bằng Ctrl+C ở cuối): `pnpm --filter @kinetiq/worker start`. Mong đợi dòng
`[worker] đã chạy, … hàng đợi: …, recompute-derived`.

Ảnh chụp `computed_at` (lưu vào tệp tạm ngoài repo, `MT=$(mktemp -d)`):

```bash
snap() { psql_admin -At -F'|' -c "select metric_date, kind, computed_at, md5(summary::text||series::text) from derived_days where user_id='mt224-owner' order by kind, metric_date" > "$MT/$1.txt"; }
diffsnap() { python3 -I -c '
import sys
r=lambda p:{tuple(l.split("|")[:2]):l.split("|")[2:] for l in open(p).read().split("\n") if l}
b,a=r(sys.argv[1]),r(sys.argv[2])
for k in sorted(a):
  if a[k][0]!=b.get(k,[None])[0]: print("computed_at đổi:",k[0],k[1],"nội dung đổi" if a[k][1]!=b.get(k,[0,0])[1] else "nội dung giữ")
print("tổng dòng",len(b),len(a))' "$MT/$1.txt" "$MT/$2.txt"; }
```

## Các ca

| Mã | Bước | Dữ liệu | Kết quả mong đợi |
|---|---|---|---|
| MT-224-01 | Sao lưu rồi migration: `docker exec kinetiq-postgres pg_dump -U postgres -Fc "$DB" > data/db-backups/$DB-before-0015-$(date +%y%m%d-%H%M).dump`; `pnpm --filter @kinetiq/db migrate`; `psql_admin -Atc "select relrowsecurity, relforcerowsecurity from pg_class where relname='derived_days'"`; `psql_admin -Atc "select policyname, cmd from pg_policies where tablename='derived_days' order by 1"`; `pnpm --filter @kinetiq/db rls:check` | Database có dữ liệu 0014 | Tệp dump có kích thước > 0 (thư mục `data/` đã gitignore); `t\|t`; bốn policy `derived_days_delete\|DELETE`, `_insert\|INSERT`, `_select\|SELECT`, `_update\|UPDATE`; `rls:check` dòng cuối `RLS phủ đủ 18 bảng cá nhân …`, thoát 0. Lần chạy dev: dump 464.779 byte, `t\|t`, bốn policy, 18 bảng |
| MT-224-02 | `w sync:once -- --user mt224-owner --from 2026-10-16 --to 2026-11-14`; chờ log worker có `recompute-scores: … xếp recompute-derived <id>` rồi `recompute-derived: job <id> xong 2026-10-16…<hôm nay>` | 30 ngày spike | Worker in lần lượt `recompute-scores … xong 59 ngày` và `recompute-derived … xong`; không dòng `lỗi` hay `không hợp lệ`. `psql_admin -Atc "select kind, count(*), min(metric_date), max(metric_date) from derived_days where user_id='mt224-owner' group by kind order by 1"` trả `energy\|30\|2026-10-16\|2026-11-14` và `stress\|30\|2026-10-16\|2026-11-14` (ngày sau 14/11 không có mẫu nên không có dòng, không ghi 0) |
| MT-224-03 | Kiểm dạng dòng: `psql_admin -Atc "select count(*) filter (where jsonb_typeof(summary)='object' and jsonb_typeof(series)='array' and carry is null and summary ? 'avg' and summary ? 'durations' and not summary ? 'series' and not summary ? 'calibration'), count(*) filter (where jsonb_array_length(series) > 0), count(*) filter (where (summary->>'coveragePct')::numeric < 60) , count(*) filter (where (summary->>'lowWear')::boolean) from derived_days where user_id='mt224-owner' and kind='stress'"` | Như trên | `30\|30\|n\|n` (hai số cuối bằng nhau: `lowWear` đúng khi và chỉ khi độ phủ dưới 60%); mỗi dòng `{...summary, calibration, series}` qua `StressDaySchema` (worker đã kiểm trước khi ghi; ngày không qua thì log `không hợp lệ` và không ghi) |
| MT-224-04 | Giai đoạn hiệu chỉnh theo §2.2: `psql_admin -Atc "select metric_date, calibration->>'stage', calibration->>'daysCollected' from derived_days where user_id='mt224-owner' and kind='stress' order by 1 limit 8"` | Nền nhịp nghỉ bắt đầu từ 0 | Ngày đầu `learning\|0`, `daysCollected` tăng theo số đêm có nhịp nghỉ; `learning` khi dưới 7 (giao diện ghi `Tạm tính`), `provisional` 7–13, `full` từ 14 |
| MT-224-05 | **Dữ liệu về muộn (AC)**: `snap before`; `curl -s -XPOST $FAKE/__fake/mode -d '{"mode":"late-hr=2026-11-05"}'`; `w sync:once -- --user mt224-owner --from 2026-11-05 --to 2026-11-05`; chờ worker in `recompute-derived: job … xong 2026-11-05…`; `snap after`; `diffsnap before after`; tắt chế độ: `curl -s -XPOST $FAKE/__fake/mode -d '{"mode":""}'` | `dailyHeartRate` ngày 05/11 đổi (mẫu dồn về nửa sau ngày) | `sync:once` in `Ngày đổi (1): 2026-11-05`. Căng thẳng: chỉ một dòng `computed_at đổi: 2026-11-05 stress nội dung đổi` (ngày 06/11 được tính lại vì phần đêm nhưng nội dung giữ nguyên nên không ghi). Năng lượng: `2026-11-05 energy` … `2026-11-14 energy` đổi (10 dòng). Không dòng nào trước 05/11 đổi; `tổng dòng 60 60`. Lần chạy dev: đúng 11 dòng như trên |
| MT-224-06 | Cách ly RLS: `psql_admin -At -c "begin; set local role kinetiq_app; select set_config('app.user_id','nguoi-khac',true), set_config('app.role','member',true); select count(*) from derived_days; update derived_days set computed_at=now(); select set_config('app.user_id','mt224-owner',true); select count(*) from derived_days; rollback;"` | 60 dòng của `mt224-owner` | Người khác đọc `0`, `UPDATE 0`; chính chủ đọc `60`. `pnpm --filter @kinetiq/api isolation:check` (API cổng của luồng QA) có dòng `UserContextService(A): derived_days của <B> … ĐẠT A thấy 0 dòng của B; B tự thấy 1 dòng`, tổng `0 trượt` (lần chạy dev: 162/162 đạt) |
| MT-224-07 | Lệnh dev: `w derived:recompute -- --user mt224-owner@kinetiq.test --from 2026-10-15`; rồi `w derived:recompute -- --user khong-co@kinetiq.test --from 2026-10-15; echo $?`; rồi `w derived:recompute -- --user mt224-owner --from 2026-13-01; echo $?` | Như trên | Lần 1 in `Khoảng tính 2026-10-16 … <hôm nay>` và bảng `stress` `ngay_co_so 30`, `dong_ghi 0` (nội dung không đổi nên không ghi lại), `energy` `ngay_co_so 30`, `dong_ghi 30`; thoát 0. Lần 2 in `Không tìm thấy người dùng "khong-co@kinetiq.test".`, thoát 1. Lần 3 in lỗi ngày `phải có dạng YYYY-MM-DD`, thoát 1 |
| MT-224-08 | Giấc ngủ trưa (kiểm sau khi merge luồng thêm `day_series` loại `nap`): đồng bộ ngày có giấc trưa, `w derived:recompute -- --user mt224-owner --from <ngày>`; đọc `summary->'durations'` và `series` của ngày đó | Một giấc trưa 13:00–13:40 | Các bước 13:00–13:38 có giá trị `null` trong `series`, `gaps` có khoảng `sleep` 780–820; thời gian dải lúc thức không tính 40 phút này. Chưa có dòng `nap` thì như không ngủ trưa |

Cuối kịch bản: Ctrl+C worker và máy chủ giả lập; `lsof -i :$FAKE_PORT -sTCP:LISTEN` không in gì.
