# Manual test #87: màn Giấc ngủ `/chi-so/giac-ngu`

Luồng `fe-sleep-strain`; báo cáo [fe-sleep-strain-report.md](../reports/fe-sleep-strain-report.md). Thiết kế:
`docs/design/metrics-sleep.md`. Mã: `apps/web/src/app/chi-so/giac-ngu/`, `apps/web/src/components/metrics/sleep/`.

## Chuẩn bị

- Postgres `kinetiq-postgres` cổng 5433, database `kinetiq_e5_fess`; API cổng 4924; web cổng 4935; garmin-fake cổng 4945.
  `.env` gốc và `apps/api/.env` trỏ `kinetiq_e5_fess`; `apps/web/.env.local` có `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api` và `KINETIQ_API_URL=http://localhost:4924`.
- Mật khẩu, key thử sinh vào tệp tạm quyền 600 ngoài repo, không in:

```sh
umask 077; MT=$(mktemp -d)
cat > $MT/secrets.env <<EOF2
ADMIN_EMAIL=admin.fess@kinetiq.local
ADMIN_PW=Kq$(openssl rand -base64 18 | tr -d '/+=')9a
MEMBER_A_EMAIL=lan.fess@kinetiq.local
MEMBER_C_EMAIL=bao.fess@kinetiq.local
K_OWNER=fake-key-fess-owner-$(openssl rand -hex 8)
EOF2
```

```sh
pnpm install --frozen-lockfile && pnpm build
pnpm --filter @kinetiq/db db:setup && pnpm --filter @kinetiq/db migrate && pnpm --filter @kinetiq/worker queue:migrate
KINETIQ_SEED_ADMIN_EMAIL=$ADMIN_EMAIL KINETIQ_SEED_ADMIN_NAME="Trịnh Quản Trị" KINETIQ_SEED_ADMIN_PASSWORD=$ADMIN_PW pnpm --filter @kinetiq/api seed:admin
GARMIN_FAKE_PORT=4945 GARMIN_FAKE_DATA_DIR=<repo gốc>/data/spike/owner GARMIN_FAKE_VALID_KEYS="$K_OWNER" pnpm --filter @kinetiq/garmin-fake start &
GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4945 pnpm --filter @kinetiq/api start &
```

- **Người A** (Trần Thị Lan, dữ liệu seed 90 ngày): admin tạo qua `POST /api/admin/users`, chấp nhận lời mời bằng token trong
  `invite.url` (không in token), thêm một dòng `passkey` bằng SQL như `isolation-check`; rồi
  `pnpm --filter @kinetiq/db seed:days -- --email $MEMBER_A_EMAIL --days 90 --seed 7 --end 2026-12-12` và
  `pnpm --filter @kinetiq/worker derived:recompute -- --user <id A> --from 2026-09-14`.
- **Người C** (Trần Quốc Bảo, đồng bộ từ garmin-fake): như A, rồi `PUT /api/sources/garmin` với `K_OWNER`,
  `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4945 pnpm --filter @kinetiq/worker sync:once -- --user <id C> --from 2026-10-16 --to 2026-11-14`,
  `scores:recompute` 15/10–14/11 và `derived:recompute --from 2026-10-15`.
- Web: `pnpm --filter @kinetiq/web dev -p 4935` (kiểm `lsof -ti :4935 -sTCP:LISTEN` trước). Ca mock: chạy lại với
  `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`, đăng nhập tài khoản mock của trang `/dang-nhap`, thêm `?ngay=2026-12-01` (ngày của fixture) và
  `&kich-ban=learning|no-data` nếu cần.
- Ảnh chụp để thư mục tạm, không commit.

## Ca UI

| Mã | AC | Dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-87-01 | Thứ tự khối | api, A, `?ngay=2026-12-10` | Mở màn ở 402×874 | Khối theo thứ tự: `‹ Chỉ số`, `Giấc ngủ` + bộ chọn ngày một hàng, thẻ tóm tắt (vòng 83, `Đủ`, `Tổng thời gian ngủ 7g04p`, `Nhu cầu ngủ 8g30p`, `Nợ ngủ 1g31p`, `Hiệu quả giấc ngủ 92%`), `Giai đoạn ngủ`, `Đêm nay`/`Tối 10/12`, `Ngủ trưa`, `Xu hướng` (6 thẻ), bốn nhóm chi tiết |
| MT-87-02 | Cột giai đoạn không cuộn | như trên | Đo đáy cột giai đoạn (`[data-chart=sleep-stages]`) | Đáy ≤ 776 ở 402×874 (đo được 728), ≤ 834 ở 430×932 (đo 728); chạm cột Sâu thấy dòng `Sâu · 1g19p`, chạm lại về `Ngủ 7g04p · Thức 39p` |
| MT-87-03 | Bộ chọn 7/30/90 | như trên | Bấm `7 ngày`, `90 ngày`, tải lại trang | URL đổi `?khoang=7`, `?khoang=90` bằng `replace` (Quay lại không đi qua từng khoảng); mọi thẻ xu hướng đổi theo; mặc định `30 ngày` khi thiếu hoặc `?khoang=14` |
| MT-87-04 | Đổi ngày | như trên | Bấm `‹`, `›`; mở `?ngay=2099-01-01`, `?ngay=abc` | `‹` đi `?ngay=2026-12-09` giữ `?khoang=`; ngày tương lai hoặc sai dạng chuyển về `/chi-so/giac-ngu` (giữ `?khoang=` hợp lệ); hôm nay `›` tắt |
| MT-87-05 | Trường không hỗ trợ và thiếu | api, A | Kéo xuống các nhóm chi tiết | `Giai đoạn ngủ theo phút`, `Sleep Score (Garmin)`… hiện `Thiết bị không hỗ trợ` (không gộp, không ẩn); mã chưa có số hiện `Không có dữ liệu`; không dòng nào hiện `0` thay cho số thiếu (ví dụ `Mức gián đoạn hô hấp` `Không có dữ liệu`) |
| MT-87-06 | Ngủ trưa | api, A | Xem khối `Ngủ trưa` | Ngày có giấc: tổng và từng giấc theo giờ (`12:40–13:05 · 25p`) kể cả giấc có `source` null; ngày Garmin báo `napTimeSeconds 0`: tổng `0p` và câu `Không có giấc ngủ trưa trong ngày này`; ngày `no_data`: chữ `Không có dữ liệu`, không câu nào khác; ca mock `?ngay=2026-12-01` hiện `12:40–13:05 · 25p` và tổng `25p` |
| MT-87-13 | Tổng ngủ trưa khi danh sách rỗng | Mock hoặc API trả `nap.total` `ok` 25 phút, `naps = []` | Xem khối `Ngủ trưa` | Tổng `25p` vẫn hiện, dòng `Chưa có giờ của từng giấc.`, không hiện `Không có giấc ngủ trưa trong ngày này.` |
| MT-87-14 | Tiêu đề và bộ chọn ngày ở `Giấc ngủ` | Cả hai cỡ | Xem hàng tiêu đề | Tiêu đề ngắn nên nhãn đầy đủ `Thứ Ba, 01/12` một dòng; `‹ Chỉ số` hiện vòng focus khi Tab tới |
| MT-87-07 | Đang học và không có dữ liệu | mock `kich-ban=learning`, `kich-ban=no-data` | Mở màn | Đang học: vòng `5/14` + chip `Đang học cơ thể bạn (5/14 ngày)`, `Tổng thời gian ngủ` không dòng so với nền; không có dữ liệu: vòng `—`, bốn ô `—`, `Chưa có giấc ngủ đêm qua`, `Chưa tính được giờ nên đi ngủ`, khối giấc ngủ trưa `Không có dữ liệu` (không phải `Không có giấc ngủ trưa trong ngày này.`, câu này chỉ hiện khi giấc ngủ trưa `ok` mà không có lần nào), nhóm chi tiết gộp thành một dòng, nhóm `Garmin không cung cấp` giữ nguyên |
| MT-87-08 | Chụp 402×874 và 430×932 | A và mock | Chụp toàn trang mỗi ca | `scrollWidth = clientWidth`; mọi liên kết, nút ≥ 44×44; không lỗi console; không request tới host ngoài `localhost:4935` |
| MT-87-09 | Lỗi và hết phiên | api | Dừng API rồi tải lại; xoá cookie rồi tải lại | Khối 1–2 vẫn hiện, phần dưới là `Không tải được dữ liệu` + nút `Thử lại`; mất phiên chuyển về đăng nhập |

## Ca API (nguồn số của màn)

| Mã | AC | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-87-10 | Màn đọc đúng API | `GET /api/metrics/sleep?date=2026-12-10` (A) và so với số trên màn | `sleep.score 83`, `sleep.asleep 424`, `sleep.stage.deep 79` khớp `83`, `7g04p`, `1g19p` trên màn; mã `unsupported` đi kèm `Thiết bị không hỗ trợ` |
| MT-87-11 | Trường `unsupported` | `GET /api/metrics/trend?metric=sleep.score&range=7&end=2026-12-10` | Xu hướng 7 điểm; thẻ chart đúng khoảng |

## Đối chiếu với `raw_payloads` (người C, 3 ngày)

Giá trị gốc trong `raw_payloads` (`endpoint = 'sleep-daily'`, `window_start = <ngày>`; giây đổi ra phút) so với số API và số
hiển thị. Truy vấn mẫu:
`select payload->>'sleepTimeSeconds', payload->>'deepSleepSeconds', payload->>'lightSleepSeconds', payload->>'remSleepSeconds', payload->>'awakeSleepSeconds', payload->>'averageRespirationValue', payload->>'averageSpO2Value', payload->'sleepScores'->'overall'->>'value' from raw_payloads where user_id = '<id C>' and endpoint = 'sleep-daily' and window_start = '<ngày>'`.

| Ngày | Ngủ (giây → hiển thị) | Sâu | Nông | REM | Thức | Nhịp thở | SpO2 | Sleep Score (Garmin) |
|---|---|---|---|---|---|---|---|---|
| 08/11/2026 | 24960 → `6g56p` | 2520 → `42p` | 17340 → `4g49p` | 5100 → `1g25p` | 120 → `2p` | 15 | không có → `Không có dữ liệu` | 76 |
| 12/11/2026 | 22860 → `6g21p` | 3060 → `51p` | 16740 → `4g39p` | 3060 → `51p` | 0 → `0p` | 15 | 97 → `97%` | 78 |
| 13/11/2026 | 21720 → `6g02p` | 900 → `15p` | 15840 → `4g24p` | 4980 → `1g23p` | 720 → `12p` | 14 | 97 → `97%` | 69 |

Kết quả đã chạy 12/12/2026: API trả đúng các số phút trên (416, 42, 289, 85, 2 cho 08/11; 381, 51, 279, 51, 0 cho 12/11; 362, 15, 264, 83, 12 cho 13/11), màn hiển thị theo đó. Lệch tối đa 0: dữ liệu gốc đã tròn phút.

## Ca để chủ dự án so với Garmin Connect

MT-87-12: mở app Garmin Connect, chọn ngày 08/11, 12/11, 13/11/2026 của tài khoản mẫu, so với màn Giấc ngủ cùng ngày
(`/chi-so/giac-ngu?ngay=2026-11-12`): tổng thời gian ngủ, thời lượng Sâu, Nông, REM, Thức, giờ đi ngủ, giờ thức dậy,
Sleep Score (dòng `Sleep Score (Garmin)` ở nhóm `Số của Garmin để đối chiếu`), SpO2 và nhịp thở khi ngủ. Ghi lệch (nếu có) và ngày vào báo cáo QA; số Kinetiq (`Giấc ngủ 0–100`) khác Sleep Score của Garmin là đúng thiết kế.
