# Manual test #233: Năng lượng và Căng thẳng hôm qua trên `GET /api/today`, dữ kiện cho trợ lý

Luồng `be-today-spikes` trong [phase-03](../phase-03-screens-today-spikes.md); báo cáo
[be-today-spikes-report.md](../reports/be-today-spikes-report.md). Hợp đồng: `TodayResponseSchema`
(`energy`, `stressYesterday`), `StressEnergyFactsSchema` (`packages/contracts/src/today.ts`). Mã:
`apps/api/src/today/{today-derived,stress-energy-facts,build-today-summary}.ts`.

Quy tắc: ngày hôm nay `energy.current` là số hiện tại (mẫu gần nhất tới lần đồng bộ cuối); ngày đã qua là số
cuối ngày (`atBed`; chưa đóng ngày thì mẫu cuối), giao diện ghi `Số cuối ngày 09/12`. `stressYesterday` là
Căng thẳng TB của ngày liền trước ngày xem. `recommend()` nhận `stressDays` (35 ngày) và `energyToday`, nên
luật thở chậm và Năng lượng 14:00 (§10.6) hiện trong `recommendation`. Không có dòng thì `null`, không bao giờ 0.

## Chuẩn bị

- Postgres Docker `kinetiq-postgres` cổng 5433, database **`kinetiq_e5_today`**; API cổng **4927**; garmin-fake cổng **4947**.
  `.env` gốc và `apps/api/.env` trỏ `kinetiq_e5_today`; `apps/api/.env` có `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4947`
  (nếu thiếu dòng này, `PUT /api/sources/garmin` gọi Garmin thật bằng key giả: không được thiếu).
- Kiểm cổng trống (`lsof -ti :4927 -sTCP:LISTEN`, `:4947`); cổng bận thì dừng đúng tiến trình cũ.
- Mật khẩu và key thử sinh vào tệp tạm quyền 600 ngoài repo, thư mục riêng của lượt chạy (`T=$(mktemp -d)`), không in.

```sh
pnpm install --frozen-lockfile && pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate
pnpm build && pnpm --filter @kinetiq/worker queue:migrate
mkdir -p data/db-backups
docker exec kinetiq-postgres pg_dump -U postgres -Fc kinetiq_e5_today > data/db-backups/kinetiq_e5_today-before-seed.dump
umask 077; T=$(mktemp -d)
cat > $T/secrets.env <<EOT
ADMIN_EMAIL=admin.mt233@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_B_EMAIL=minhanh.mt233@kinetiq.local
EOT
set -a; . $T/secrets.env; set +a
API=http://localhost:4927
db()   { docker exec kinetiq-postgres psql -U postgres -d kinetiq_e5_today -tA -c "$1"; }
call() { curl -s -w "\nHTTP %{http_code}\n" -b "$T/$1.jar" -H "Origin: $API" "$API$2"; }
brief() { jq -c '{date, energy, stressYesterday, stress: .recommendation.facts.stress, e1400: .recommendation.facts.energy}'; }
```

- **Người A (Admin, 90 ngày seed, có dữ liệu tới hôm nay):** `pnpm --filter @kinetiq/api seed:admin` (biến
  `KINETIQ_SEED_ADMIN_*` từ `secrets.env`), `pnpm --filter @kinetiq/db seed:days -- --email $ADMIN_EMAIL --days 90 --seed 7 --end 2026-12-12`,
  `pnpm --filter @kinetiq/worker scores:recompute -- --user $AID --from 2026-09-14 --to 2026-12-12`,
  `pnpm --filter @kinetiq/worker derived:recompute -- --user $AID --from 2026-09-14`; đăng nhập vào `$T/admin.jar`.
- **Người B (16/10–14/11, qua garmin-fake):** máy chủ giả lập nền
  `GARMIN_FAKE_PORT=4947 GARMIN_FAKE_DATA_DIR=<repo gốc>/data/spike/owner GARMIN_FAKE_VALID_KEYS=fake-key-mt233-owner-000000000001 pnpm --filter @kinetiq/garmin-fake start`;
  API nền `pnpm --filter @kinetiq/api start`; Admin `POST /api/admin/users` (tên `Nguyễn Minh Anh`), mở link mời
  (`POST /api/auth/invite/accept`, token sau dấu `#`) vào `$T/b.jar`, thêm một dòng `passkey` thử bằng SQL như
  `isolation-check`, `PUT /api/sources/garmin` với key trên, rồi
  `sync:once -- --user $BID --from 2026-10-16 --to 2026-11-14` (phải in `Nguồn garmin: http://127.0.0.1:4947`),
  `scores:recompute --from 2026-10-15 --to 2026-11-14`, `derived:recompute --from 2026-10-15`.
- Chạy nhiều lệnh liên tiếp có thể chạm giới hạn tốc độ (429 `RATE_LIMITED`): chờ một phút hoặc đặt
  `KINETIQ_RATE_LIMIT_PER_MIN` lớn cho lượt chạy này.

## Ca kiểm

Cột "Lần chạy" là của agent phát triển ngày 12/12/2026 trên `kinetiq_e5_today`; agent QA chạy lại trên
database của luồng QA.

| Mã | AC | Bước | Kết quả mong đợi | Lần chạy |
|---|---|---|---|---|
| MT-233-01 | Hôm nay có số hiện tại | `call admin "/api/today" \| head -1 \| brief` | 200; `energy.current` là số hiện tại (không phải `atBed`, vì ngày chưa đóng): `atWake 100`, `band` khớp `current`, `charged`, `drained` ≥ 0, `calibration.stage "ready"`, `vendorBodyBattery` số nguyên 0–100, `updatedAt` là giờ đồng bộ cuối | Đạt: `current` 40,3 dải `low`, `charged` 28,4, `drained` 59,7, `vendorBodyBattery 61` |
| MT-233-02 | Ngày cũ: số cuối ngày | `call admin "/api/today?date=2026-12-10"`; `db "select summary->>'atBed' from derived_days where kind='energy' and metric_date='2026-12-10'"` | `energy.current` bằng đúng `atBed` của dòng đã lưu (không đổi theo giờ gọi) | Đạt: cả hai 64,73, dải `good` |
| MT-233-03 | Căng thẳng hôm qua | `call admin "/api/today"` | `stressYesterday` = `{avg, band, lowWear}` của dòng Căng thẳng ngày 11/12, `band` khớp `avg` làm tròn | Đạt: `avg` 28,0, `band low`, `lowWear false` |
| MT-233-04 | Ngày chưa có số: `null`, không 0 | `call admin "/api/today?date=2026-09-14"` (ngày đầu); `call b "/api/today"` (hôm nay, B chỉ có dữ liệu tới 14/11) | `energy null`, `stressYesterday null`, `recommendation` vẫn trả; không trường nào bằng 0 | Đạt cả hai |
| MT-233-05 | Luật thở chậm bật (§10.6) | `call admin "/api/today?date=2026-11-21"` | `facts.stress.triggered true`, `breathingWindow "peak_hour"`, `breathingAt "13:00"`; `items` có `Thở chậm 5 phút, khoảng 6 nhịp/phút, lúc 13:00` | Đạt |
| MT-233-06 | Luật Năng lượng 14:00 dưới 30 | Cùng phản hồi MT-233-05 | `facts.energy {at1400 ≈ 16,9, low true}`; `items` có `Năng lượng lúc 14:00 còn 17: nghỉ 10–20 phút` | Đạt |
| MT-233-07 | Luật không bật | `call admin "/api/today"` | `facts.stress.triggered false`, `breathingAt null`, `breathingWindow null`; `facts.energy {at1400 ≈ 60,1, low false}` | Đạt |
| MT-233-08 | Dữ liệu garmin-fake (B) | `call b "/api/today?date=2026-11-14"`; `call b "/api/today?date=2026-10-16"` | 14/11: `energy.current 5` (dải `depleted`), `stressYesterday.band "medium"`; 16/10: `calibration {stage calibrating, daysCollected 0}`, `stressYesterday null` (ngày liền trước chưa tính) | Đạt |
| MT-233-09 | Công cụ đọc `getStressEnergy(date)` chỉ trả dữ kiện | Chạy `getStressEnergy` (mô-đun biên dịch `stress-energy-facts.js` của `apps/api`) trong `withUserContext` của A cho 12/12, 21/11, 14/09 | Khoá đúng `date, stressYesterday, energy, breathing, energyAt1400`, không có câu văn; số trùng MT-233-01, 05, 06; 14/09 mọi trường `null` | Đạt |
| MT-233-10 | Ngày sai | `call admin "/api/today?date=2026-12-13"`; `?date=12-12-2026`; không cookie | 400 `VALIDATION_FAILED` (`Không xem được ngày trong tương lai.`); 400 sai dạng; 401 | Đạt |
| MT-233-11 | Cách ly người dùng | `pnpm --filter @kinetiq/api isolation:check` | Dữ liệu B có Căng thẳng hôm trước, Căng thẳng ngày xem và Năng lượng với số riêng của lượt chạy; A gọi `GET /api/today` với ngày B không thấy số nào; kết thúc `76 route, 180 lượt kiểm: 180 đạt, 0 trượt, 0 chưa phân loại`; `derived_days`: `A thấy 0 dòng của B; B tự thấy 3 dòng` | Đạt |
| MT-233-12 | Hợp đồng E4 vẫn parse | `pnpm --filter @kinetiq/contracts contracts:probe`; `pnpm test` | Phản hồi cũ không có `energy`, `stressYesterday` vẫn qua `TodayResponseSchema`; fixture Hôm nay E4 parse; probe `TẤT CẢ ĐẠT` | Đạt |
| MT-233-13 | OpenAPI | `pnpm build`; `git diff apps/api/openapi.json` | Sinh lại; `TodayResponse` đã có `energy`, `stressYesterday` từ đợt 0 nên không đổi; không thêm route | Đạt: không thay đổi |

## Dọn dẹp

Dừng API (`kill $(lsof -ti :4927 -sTCP:LISTEN)`) và garmin-fake (`kill $(lsof -ti :4947 -sTCP:LISTEN)`), kiểm
`lsof` hai cổng trống, xoá thư mục `$T`.
