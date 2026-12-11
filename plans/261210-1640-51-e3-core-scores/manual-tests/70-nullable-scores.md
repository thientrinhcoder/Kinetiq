# Manual test #70: `scores.value`, `scores.confidence` được null; PUT hồ sơ xếp tính lại 28 ngày

Phạm vi: migration `0011_scores_nullable_value_confidence`, `scoreDay` và `recomputeScores`
(`packages/scoring/src/score-day.ts`, `recompute-scores.ts`), `scoreDayFromRows`, `toScoreRow`,
`calibrationFor` (`apps/api/src/scores/`), màn `/diem/<ngày>/hoi-phuc`, và `PUT /api/me/profile`
(`apps/api/src/me/profile.service.ts`). Báo cáo: [reports/be-nullable-report.md](../reports/be-nullable-report.md).
Evidence: `evidence/70-nullable/MT-70-NN.txt|.png`, mỗi tệp ghi đầu vào rồi đầu ra; mã người dùng đã che.

Quy tắc ghi sau thay đổi (quyết định của chủ dự án, 11/12/2026):

- Hồi phục không tính được vì **thiếu HRV**, **giấc ngủ chính dưới 3 giờ** hoặc **không có giấc ngủ chính**: vẫn
  có dòng `recovery` với `value = null`, `confidence = null`, lý do ở `components.flags`.
- Nền HRV n < 7 mà không có lý do nào trong ba lý do trên: không có dòng `recovery` (màn hiện "Đang học cơ thể bạn").
- Giấc ngủ, Strain tính khi nền HRV n < 7: có điểm, `confidence = null`. Từ n >= 7 là `full` (không phát `provisional` cho hai loại này).
- CHECK `scores_value_range_check`, `scores_confidence_check` giữ nguyên (NULL là đạt).

Không gọi Garmin thật: máy chủ giả lập chạy ở `http://127.0.0.1:4768`. Evidence không chứa chuỗi số đo thô.

## Chuẩn bị

Lệnh viết cho **bash**, chạy ở gốc worktree. Postgres Docker `kinetiq-postgres` cổng **5433**, database
`kinetiq_e3_nullable`. Cổng: API **4761**, web **4765**, Garmin giả lập **4768** (cookie handoff của MT-70-06 dùng
tạm 4768 sau khi tắt giả lập). `.env` gốc, `apps/api/.env`, `apps/worker/.env` trỏ database này;
`apps/worker/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4768`. `apps/web/.env.local` có
`NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api` và `KINETIQ_API_URL=http://localhost:4761` (đặt trước `pnpm build`).

```bash
export DB=kinetiq_e3_nullable FAKE_PORT=4768
export EV=plans/261210-1640-51-e3-core-scores/evidence/70-nullable
export KA=fake-key-mt70-a-000000000000001 KB=fake-key-mt70-b-000000000000002   # key thử, không phải key Garmin
mkdir -p "$EV"
psql_admin() { docker exec -i kinetiq-postgres psql -U postgres -d $DB -X "$@"; }
as_user() { { echo "begin; set local role kinetiq_app;";
  echo "select set_config('app.user_id','$1',true), set_config('app.role','member',true) \g /dev/null";
  cat; echo "rollback;"; } | psql_admin -At | grep -vxE 'BEGIN|SET|ROLLBACK|SAVEPOINT'; }
w() { pnpm --filter @kinetiq/worker "$@" 2>&1 | grep -v '^\$ \| build\|^\.\./\|Scope\|^$\|^> '; echo "exit=${PIPESTATUS[0]}"; }
scores_md5() { as_user "$1" <<'SQL'
select count(*)||'|'||md5(string_agg(concat_ws('|', id, score_date, kind, algo_version, value::text, confidence,
  components::text, created_at::text), E'\n' order by score_date, kind, algo_version)) from scores;
SQL
}
```

Để thấy migration chạy trên bảng đã có dòng, tạo database ở trạng thái 0010: tạm bỏ mục 0011 khỏi
`packages/db/drizzle/meta/_journal.json` và dời tệp `0011_*.sql` ra ngoài, rồi:

```bash
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate     # tới 0010
psql_admin -c "insert into \"user\"(id,name,email,email_verified) values
  ('mt70-a','Nguyễn Thị Lan','mt70-a@kinetiq.test',true),
  ('mt70-b','Trần Minh Anh','mt70-b@kinetiq.test',true) on conflict do nothing"
psql_admin -c "insert into profiles(user_id,birth_year,sex) values ('mt70-a',1988,'female'),('mt70-b',1992,'male') on conflict do nothing"
psql_admin -c "insert into scores(user_id,score_date,kind,value,algo_version,confidence,components) values
  ('mt70-b','2026-11-10','sleep',82.5,'1.1.0','full','{\"flags\":[]}'),
  ('mt70-b','2026-11-10','recovery',64.2,'1.1.0','provisional','{\"flags\":[\"provisional\"]}'),
  ('mt70-b','2026-11-10','strain',9.4,'1.1.0','full','{\"flags\":[]}')"
# khôi phục journal và tệp 0011 (git checkout / chép lại), chưa migrate
```

Sau MT-70-01: `pnpm build && pnpm --filter @kinetiq/worker queue:migrate`, lưu key thử cho `mt70-a` (như
`manual-tests/66-recompute-scores.md`), chạy giả lập Garmin ở terminal riêng:

```bash
GARMIN_FAKE_PORT=$FAKE_PORT GARMIN_FAKE_DATA_DIR="/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/spike/owner" \
GARMIN_FAKE_VALID_KEYS="$KA,$KB" pnpm --filter @kinetiq/garmin-fake start
w backfill:run -- --user mt70-a --end-date 2026-11-14       # 28 ngày, vài phút
```

## Các ca

### MT-70-01 Migration 0011 trên database đã có dòng

```bash
pnpm --filter @kinetiq/db migrate
```

So cột `scores.value`, `scores.confidence` (`is_nullable`) và băm các dòng cũ trước, sau; thử chèn dòng null, dòng
`value = 150`, dòng `confidence = 'high'`.

Mong đợi: trước `NO`, sau `YES`; số dòng và băm của ba dòng cũ không đổi; hai CHECK còn nguyên; chèn null thành
công; `value = 150` bị `scores_value_range_check`, `confidence = 'high'` bị `scores_confidence_check` từ chối.

### MT-70-02 Tính lại 28 ngày trên dữ liệu giả lập

```bash
w scores:recompute -- --user mt70-a --from 2026-10-18 --to 2026-11-14
```

Mong đợi: `ngay_tinh_lai 28`, `dong_xoa 0`; có dòng `recovery` với `value` null (ngày thiếu HRV hoặc không có giấc
ngủ) kèm `confidence` null; dòng `recovery` có số mang `provisional` (nền 7–13) rồi `full`.

### MT-70-03 Ngày thiếu HRV lưu dòng `recovery` null kèm cờ `missing_hrv`

Xoá HRV đêm 08/11 của A (`update daily_metrics set hrv_night_avg_ms = null ...`), tính lại 28 ngày.

Mong đợi: dòng `recovery` 08/11 đổi từ có số (full) sang `value` null, `confidence` null, `flags = ["missing_hrv"]`,
`band` null, `cap` null; Giấc ngủ và Strain ngày đó vẫn có điểm `full`; mọi dòng `recovery` null đều mang ít nhất
một cờ lý do (`missing_hrv`, `main_sleep_too_short`, `no_main_sleep`).

### MT-70-04 Giấc ngủ và Strain `confidence` null khi nền còn học

Truy vấn `scores` của A theo `kind`, `confidence`.

Mong đợi: `sleep` 7 dòng và `strain` 8 dòng null, đều có số, ở các ngày trước khi đủ 7 đêm có HRV
(18–25/10); từ 26/10 là `full`; không dòng null nào mang cờ `provisional`.

### MT-70-05 `GET /api/scores/:date`

Tạo thành viên bằng Admin (`seed:admin`, `POST /api/admin/users`), đổi mật khẩu tạm, sao `scores`, `sleeps`,
`daily_metrics` của A sang thành viên đó (đặt `raw_payload_id` null), chạy API ở 4761 (`pnpm --filter @kinetiq/api start`).

```bash
curl -b A.jar http://localhost:4761/api/scores/2026-11-08
```

Mong đợi: `200`; `recovery` `{ value: null, band: null, cap: null, confidence: null, flags: ["missing_hrv"] }`,
`sleep`, `strain` có điểm `full`, `calibration` `full 14/14`. Ngày 09/11 (không có giấc ngủ): thêm `no_main_sleep`,
`sleep` null. Ngày 22/10: `calibration` `learning 4/14`, `recovery` không dòng, `sleep`, `strain` có điểm
`confidence` null. Ngày 07/11: `recovery` có số `green`. Thân không có `userId`, `id`, `createdAt`.

### MT-70-06 Màn `/diem/<ngày>/hoi-phuc` ở 402×874

Web ở 4765 (`pnpm --filter @kinetiq/web start -p 4765`), cookie phiên đưa vào Chrome headless bằng máy chủ
cookie-handoff như [69-scores-api.md](./69-scores-api.md); Chrome headless shell của Playwright:
`--window-size=402,874 --screenshot=...`.

Mong đợi, 08/11: vòng điểm hiện `—`, chip `Thiếu HRV đêm qua`; mục "Vì sao" ghi `Hôm nay không tính điểm vì thiếu HRV
đêm qua. Đeo đồng hồ khi ngủ để có điểm ngày mai.`; mục "Chất lượng dữ liệu" ghi `Thiếu HRV đêm qua, không tính Hồi
phục`; cuối màn `algo_version 1.1.0`. 09/11: chip `Thiếu HRV đêm qua · Chưa có giấc ngủ chính đêm qua`. 22/10:
`Đang học cơ thể bạn (4/14 ngày)`.

### MT-70-07 `PUT /api/me/profile` xếp job tính lại 28 ngày

```bash
curl -b A.jar -X PUT -H 'Content-Type: application/json' -H "Origin: http://localhost:4761" \
  -d '{"birthYear":1988,"sex":"female","sleepNeedBaseMin":480}' http://localhost:4761/api/me/profile
select data from pgboss.job where name='recompute-scores' and data->>'userId' = '<id>';
```

Worker không chạy nên job ở `created`. Mong đợi: `200`; đúng một job với `{ userId, dates }`, `dates` gồm 28 ngày liền
nhau tăng dần kết thúc ở hôm nay giờ Việt Nam (11/12/2026 lúc chạy, đầu 14/11/2026). Gửi `{"sleepNeedBaseMin":100}`
trả `400` và không thêm job. PUT lần hai xếp thêm một job (khoá theo lần gọi, không bị `short` bỏ).

### MT-70-08 Chạy lại cho cùng kết quả

`scores:recompute` 28 ngày hai lần liền rồi một ngày riêng (08/11), băm bảng `scores` của A (`scores_md5`, gồm `id`,
`created_at`).

Mong đợi: băm trước, sau lần 1, sau lần 2, sau ngày riêng đều bằng nhau (71 dòng); `dong_xoa 0`; dòng 08/11 vẫn
`value` null, `missing_hrv`.

## Dọn dẹp

Dừng API (4761), web (4765), giả lập (4768), cookie-handoff, mọi tiến trình do kịch bản này khởi động (kiểm
`lsof -i :4761 -i :4765 -i :4768`). Giữ database `kinetiq_e3_nullable`.
