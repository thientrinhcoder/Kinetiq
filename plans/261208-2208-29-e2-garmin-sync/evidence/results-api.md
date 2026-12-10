# Kết quả kiểm thử thủ công BE, Epic E2 (đồng bộ Garmin)

Người chạy: agent QA back-end, đêm 08–09/12/2026 (giờ Việt Nam). Mọi lời gọi Garmin đi tới máy chủ giả lập
`tools/garmin-fake`; không dùng key Garmin thật, không đụng Garmin thật.

**Kết luận:** 129 ca chạy, 127 đạt, 2 không đạt, 0 bỏ qua (trên `ca35a18`). Sau khi sửa lỗi L1 (seed `history_backfills` cho B), `isolation:check` chạy lại 140/140 đạt, mã thoát 0 (`isolation-retest.txt`): **129/129 đạt**. Hai ca không đạt (MT-33A-11, MT-49-10) cùng một
nguyên nhân: `isolation:check` thoát mã 1 vì đối chứng tầng DB của bảng `history_backfills` hỏng. Đây là lỗi
của công cụ kiểm (fixture thiếu dòng), không phải rò rỉ dữ liệu. Ngoài ra có bốn quan sát mức thấp (mục "Lỗi và
quan sát").

## Môi trường

| Mục | Giá trị |
|---|---|
| Commit | `ca35a18` (`feat/e2-garmin-sync`, đủ 18 story E2), worktree HEAD tách rời `.worktrees/qa-api` |
| Database | `kinetiq_e2_qa` trên Postgres Docker `kinetiq-postgres` 127.0.0.1:5433; migrate 0000–0008; `queue:migrate` (pg-boss 48, 4 hàng đợi); `rls:check` đạt 10 bảng |
| API | cổng 4651, chạy với `KINETIQ_AUTH_URL=http://localhost:4651` và `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4659`; `isolation:check` cổng 4656; ca thiếu khoá cổng 4657 |
| Worker | `pnpm --filter @kinetiq/worker start` với `GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4659` |
| Máy chủ giả lập | chỉ cổng 4659. Kịch bản 32–46, 49: dữ liệu `data/spike/owner`, một tiến trình nhận gộp key thử của mọi kịch bản. MT-45: chạy lại cùng cổng với thư mục dữ liệu rỗng |
| Người thử | tiền tố `qa-`: email `qa-admin@`, `qa-lan@`, `qa-hoa@`, `qa-mai@`, `qa-binh@`, `qa-lan.mt49@`, `qa-minhanh.mt49@`, `qa-lan.mt45@`, `qa-minhanh.mt45@kinetiq.local`; id `qa-mt37-*`, `qa-mt38-*`, `qa-mt39-*`, `qa-mt40-user`, `qa-mt41-*`, `qa-mt46-*`, `qa-user-lan` |

Mọi lệnh đồng bộ trong evidence in `Nguồn garmin: http://127.0.0.1:4659`. Evidence chỉ ghi số dòng, ngày, id,
băm, trạng thái; không chép số đo sức khoẻ.

## Kết quả theo ca

### #32 Mã hoá key (AES-256-GCM)

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-32-01 | `secrets:check` đạt mọi bước | Đạt | `ĐẠT 13/13 bước`, exit 0 |
| MT-32-02 | Đọc cột bằng SQL không thấy bản rõ | Đạt | `len_key 64`, `len_iv 12`, ba vị trí khớp = 0, dọn `DELETE 2` |
| MT-32-03 | Khoá sai độ dài/định dạng báo lỗi, không in giá trị | Đạt | 4 ca exit 1 đúng lời; giá trị khoá xuất hiện 0 lần; không tạo người tạm |
| MT-32-04 | Log `secrets:check` không chứa khoá hay key | Đạt | mọi số đếm 0 |
| MT-32-05 | Tệp mẫu có hướng dẫn tạo khoá | Đạt | cả hai `.env.example` có `openssl rand -base64 32`; `.env` bị git bỏ qua |
| MT-32-06 | Log API thật không chứa key, khoá, token, cookie | Đạt | 4 tệp log (API 2 lần chạy, giả lập 2 lần chạy): mọi số đếm 0; 0 dòng `ERROR` |

### #33 HealthSource và adapter Garmin Personal (gói)

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-33-01 | Key đúng: kiểm tra OK, kéo 1 ngày | Đạt | 14/11: 5 payload 10,1 giây; 13/11: activities 0 phần tử. Lệch: ngày ngoài spike in `2 payload` thay vì `0 payload` kèm gợi ý (xem mục lệch) |
| MT-33-02 | Giãn cách ≥ 2 giây, đổi token một lần | Đạt | trong một lần chạy: 1 token + 5 GET, khoảng cách 2005–2022 ms |
| MT-33-03 | Key sai trả `INVALID_KEY` tiếng Việt | Đạt | exit 1 |
| MT-33-04 | `KEY_EXPIRED` khi key từng chạy, `INVALID_KEY` khi chưa | Đạt | bốn bước đúng; K2 không bị ảnh hưởng |
| MT-33-05 | 429 trả `RATE_LIMITED` kèm `retryAfterSec` | Đạt | Lệch: thiếu `Retry-After` giờ cho `retryAfterSec=60`, lời "khoảng 1 phút" (thay đổi có chủ đích của #45) |
| MT-33-06 | 5xx và đứt kết nối trả `UPSTREAM_UNAVAILABLE` | Đạt | log giả lập có 1 dòng `→ dropped` |
| MT-33-07 | Thêm nguồn thứ hai không sửa code gọi | Đạt | `git status` trống; `UnknownSourceError` cho nguồn lạ |
| MT-33-08 | Đổi adapter dự phòng không sửa code gọi | Đạt | `fallback-daily 56 byte`, 0 lời gọi mới tới giả lập |
| MT-33-09 | Không gọi máy chủ ngoài khi thiếu `--real` | Đạt | exit 2 cả hai ca |
| MT-33-10 | Không lộ key hay token | Đạt | mọi số đếm 0; lõi adapter không ghi log |

### #33 API `/api/sources/garmin`

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-33A-01 | Đăng nhập, Admin tạo hai thành viên | Đạt | mọi lệnh 200; `/api/me` trả `user.email`, `mustChangePassword: false` |
| MT-33A-02 | Chưa kết nối: `not_connected` | Đạt | |
| MT-33A-03 | Chưa kết nối: check 404 tiếng Việt | Đạt | 0 lời gọi tới giả lập |
| MT-33A-04 | Key ngắn/dài/sai kiểu/thiếu: 400 | Đạt | `source_connections` = 0 |
| MT-33A-05 | Key sai: `INVALID_KEY`, `invalid` | Đạt | |
| MT-33A-06 | Key có khoảng trắng: `active` | Đạt | có thêm `historyBackfill: pending 0/28` (#39) |
| MT-33A-07 | GET không chứa key | Đạt | 6 trường; SQL `active||47|12|0` |
| MT-33A-08 | Kiểm tra khi đã kết nối | Đạt | |
| MT-33A-09 | 429: `RATE_LIMITED` | Đạt | `b`: `retryAfterSec: 60`, "khoảng 1 phút" thay vì `null` (#45) |
| MT-33A-10 | 5xx/đứt kết nối: `UPSTREAM_UNAVAILABLE` | Đạt | trạng thái giữ `active` |
| MT-33A-11 | Người khác không đọc/kiểm/xoá được | **Không đạt → Đạt khi chạy lại sau sửa L1** | Ca API a–e đạt; 8 dòng `/api/sources/garmin` và `source_connections` tầng DB đạt. `isolation:check` tổng `139 đạt, 1 trượt`, exit 1: dòng `history_backfills của <B>` "đối chứng hỏng" (lỗi L1) |
| MT-33A-12 | Ngắt kết nối giữ dữ liệu | Đạt | trước `1/1/1/0`, sau `0/1/1/0`; `list_sync_targets` 0; kết nối lại hiện `lastSyncedAt` cũ |
| MT-33A-13 | Khách: 401 cả bốn route | Đạt | 0 lời gọi tới giả lập |
| MT-33A-14 | Key đã lưu hỏng: lời nhắc dán lại | Đạt | 0 lời gọi tới giả lập; dán lại về `active` |
| MT-33A-15 | Đổi adapter không sửa code | Đạt | Điều chỉnh: không mở giả lập thứ hai ở cổng khác 4659; chạy lại giả lập 4659 chỉ nhận K2, API khởi động lại với base URL `http://localhost:4659` không build lại: `ok: true`, 0 tệp mã đổi |
| MT-33A-16 | Thiếu khoá mã hoá: API dừng | Đạt | exit 1, không nghe cổng 4657 |
| MT-33A-17 | Lệnh `sources:connect-from-env` | Đạt | sáu nhóm đúng; K2 và key sai xuất hiện 0 lần |

### #34 Trạng thái cần nhập lại key

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-34-01 | `active` có trong lịch đồng bộ | Đạt | |
| MT-34-02 | Hết hạn khi kiểm tra: `needs_reauth` | Đạt | đúng 1 lời gọi token 401 |
| MT-34-03 | Kiểm tra lại: giữ `needs_reauth`, 1 lời gọi | Đạt | |
| MT-34-04 | `needs_reauth` bị bỏ khỏi lịch | Đạt | hàm SECURITY DEFINER, chủ `kinetiq_scheduler`, `kinetiq_app` có EXECUTE |
| MT-34-05 | Đồng bộ gặp 401: đổi trạng thái một lần, không thử lại | Đạt | đoạn script: `lần 1: true, gọi lại: false`, lượt 2 bỏ qua. Bổ sung đồng bộ thật bằng `sync:once` (`MT-34-05-worker.txt`): lượt 1 `KEY_EXPIRED`, lượt 2 không gọi Garmin; giả lập nhận đúng 1 lời gọi |
| MT-34-06 | Dán key mới: về `active` | Đạt | |
| MT-34-07 | Key sai khi đang `needs_reauth`: `INVALID_KEY` | Đạt | |
| MT-34-08 | CHECK của migration 0006 | Đạt | hai lệnh sai bị chặn, hai lệnh đúng `UPDATE 2` rồi rollback |

### #37 Lưu bản thô rồi chuẩn hoá

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-37-01 | `sync:once` ghi bản thô và bốn bảng | Đạt | 11/3/3/2012/4; có thêm dòng `raw_payloads_changed`, `Ngày đổi`, `Job recompute-scores` (#46) |
| MT-37-02 | `raw_payloads` theo endpoint, SHA-256 | Đạt | 5 endpoint, `sha256 = t`, `thieu_raw_payload_id = 0` |
| MT-37-03 | Đồng bộ lại không trùng | Đạt | `11|2012|2` |
| MT-37-04 | `renormalize --compare` giống hệt | Đạt | |
| MT-37-05 | Sửa tay rồi chuẩn hoá lại thì về đúng | Đạt | lần 1 `KHÁC ở: daily_metrics, hr_samples` exit 1, băm sau = băm MT-37-04; lần 2 exit 0 |
| MT-37-06 | Người khác không thấy dòng nào | Đạt | 5 bảng dữ liệu 0; `sync_runs` 1 là lần chạy lỗi của chính `qa-mt37-other` ở MT-37-08 (đếm lại sau MT-37-08) |
| MT-37-07 | Ngủ trưa vào `daily_metrics.nap_seconds` | Đạt | 17/10 f, 18/10 t, 19/10 f; `sleeps` chỉ 17/10, 19/10 |
| MT-37-08 | Lỗi có lời tiếng Việt | Đạt | hai dòng `failed`; khoảng ngược không tạo `sync_runs` (3/3) |
| MT-37-09 | Không lộ key, băm khớp nội dung | Đạt | đếm 0; `payload_hash` khớp 22/22 |

### #38 Đồng bộ lại không sinh trùng

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-38-01 | Cùng cửa sổ hai lần | Đạt | bảng khớp kết quả agent phát triển |
| MT-38-02 | Băm trùng chỉ đổi `fetched_at` | Đạt | 11 dòng `id=giữ hash=giữ updated_at=giữ fetched_at=mới hơn` |
| MT-38-03 | Đếm độc lập trước/sau | Đạt | chạy lại sau MT-38-05 (lần đầu hàm đếm cắt mất hai dòng); diff chỉ `sync_runs 6 → 8` |
| MT-38-04 | Cửa sổ chồng lấn | Đạt | raw 11 → 19, daily_metrics 3 → 5, sleeps 3 → 4, hr_samples 2012 → 3342; `trùng ts|0`, `trùng ngày|0` |
| MT-38-05 | Khoảng sai, người chưa kết nối | Đạt | key xuất hiện 0 lần |

### #39 Nạp lịch sử lần đầu, tiếp tục khi bị ngắt

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-39-01 | Nạp đủ 28 ngày | Đạt | 92/28/22/17276/17, 4 khúc `succeeded`, `done 28/28` |
| MT-39-02 | Chạy lại khi đã xong | Đạt | 0 lời gọi |
| MT-39-03 | Ngắt ở khúc 2 (`fail-after=34`) | Đạt | `failed 7/28 next=2026-10-25`, khúc 2 không để lại dòng |
| MT-39-04 | Chạy lại tiếp từ khúc 2 | Đạt | 3 khúc, cửa sổ cũ giữ nguyên, 0 lời gọi tới ngày khúc 1 |
| MT-39-05 | Số dòng bằng lần nạp không bị ngắt (AC) | Đạt | `GIỐNG`; `trùng ts|0`, `trùng khoá thô|0` |
| MT-39-06 | PUT xếp job id cố định; GET trả tiến độ | Đạt | id job = id kỳ vọng; `pending` → `running 0/7/14/21` → `done 28/28`. Job chờ khoảng 9 phút ở `created` vì hàng đợi `history-backfill` chạy lần lượt (quan sát O3) |
| MT-39-07 | SIGKILL worker giữa khúc 2 | Đạt | 7/28 đứng ~2 phút, job `retry` → `active retry=1` → `done`; khúc bị giết đóng `failed` đúng lời; số dòng bằng người đối chứng (17/3/3/1842/3) |
| MT-39-08 | Kết nối lại không sinh job thứ hai | Đạt | 1 job khi đang chờ và sau khi `done` |
| MT-39-09 | Người khác không thấy tiến độ | Đạt | `hoa` 0 dòng, `UPDATE 0`; GET `historyBackfill: null`. Lệch: `status` của hoa là `invalid` (hoa có kết nối từ MT-33A-17), không phải `not_connected` |
| MT-39-10 | RLS và migration 0008 | Đạt | 10 bảng đạt, `t|t`, 4 policy, CHECK chặn trigger lạ |
| MT-39-11 | SIGKILL `backfill:run` rồi chạy lại | Đạt | `running 7/28` sau khi giết; chạy lại 3 khúc; `sync_runs`: succeeded, failed (đúng lời), 3 succeeded |

### #40 Quy tắc nhiều thiết bị

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-40-01 | Số `deviceId` | Đạt | `2`, `2` |
| MT-40-02 | Trường có `deviceId` | Đạt | 90/95/69, bảy endpoint 0, đường dẫn khớp |
| MT-40-03 | Giấc ngủ chính một bản mỗi ngày | Đạt | `0`, `24`, `24 true` ×2, 20/4/6 |
| MT-40-04 | Ngủ trưa hai thiết bị không cộng chồng | Đạt | 7/4, 0 chồng, 8 + 2 khớp |
| MT-40-05 | Buổi tập không `deviceId`, không chồng | Đạt | 18, 18, 0, 0 |
| MT-40-06 | Chuỗi nhịp tim mỗi `ts` một mẫu | Đạt | `30 0`, 0, 73, 120000 |
| MT-40-07 | Nhịp tim lúc tập đã nằm trong chuỗi ngày | Đạt | `false 1, true 17` |
| MT-40-08 | HRV theo thiết bị ghi giấc ngủ | Đạt | 20/4/6, `30 0` |
| MT-40-09 | Body Battery không chồng | Đạt | khớp bảng, 0 chồng, `30 6` |
| MT-40-10 | Bước chân là một số của tài khoản | Đạt | `khop`, 30, `30 garmin` |
| MT-40-11 | Vùng nhịp tim theo môn | Đạt | |
| MT-40-12 | Đổi thiết bị khác đeo song song | Đạt | `1`, `0`, ba mốc cùng dấu, `730d` khác |
| MT-40-13 | Đồng bộ lại không trùng (sau #41) | Đạt | hai lần: `600|600`, sleeps 1, activities `3|3`; 600 = số phần tử khác null của tệp ngày |
| MT-40-14 | Strain không đổi khi thêm buổi trùng | Đạt | Kiểm qua MT-41-03/04 (chế độ `overlap-activity` của giả lập chèn `stop_watch`): tổng giây vùng bằng, bảng có cả hai dòng. "Danh sách buổi tập mặc định" chưa có API để kiểm ở BE |

### #41 Gộp dữ liệu hai thiết bị

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-41-01 | Mặc định: không loại buổi nào | Đạt | 30 ngày `bị loại vì trùng: 0`, tổng 18 buổi, 14 ngày có buổi đều nguồn `hr_samples` |
| MT-41-02 | Ngày có mẫu: nguồn `hr_samples` | Đạt | 1 buổi, 721 mẫu, dòng "KHÔNG vào Strain ngày" |
| MT-41-03 | Chèn buổi trùng: buổi phụ bị loại, đầu vào không đổi | Đạt | 12/11 `2 · 1 · 1`, 14/11 `4 · 2 · 2`, `tổng giây vùng: bằng`. Lệch: SQL `24|24|6` thay vì `12|12|6` vì bảng còn 12 buổi ngoài cửa sổ từ MT-41-01 |
| MT-41-04 | Không có mẫu: dự phòng chỉ dùng bản ghi chính | Đạt | `DELETE 721`, nguồn `activities (dự phòng)`, `bằng` |
| MT-41-05 | `renormalize --compare` | Đạt | lần 1 `KHÁC ở: hr_samples` exit 1, lần 2 exit 0 |
| MT-41-06 | Tắt chế độ: về một buổi | Đạt | Lệch: bảng còn 18 dòng (không phải 12) và `renormalize` lần 1 đã `Giống hệt`, vì #46 cho `sync` thay đúng dòng chuẩn hoá của cửa sổ (buổi chèn bị xoá ngay khi đồng bộ). Dự phòng gốc = dự phòng có chèn: `bằng` |
| MT-41-07 | RLS: người khác không thấy | Đạt | `0 · 0 · 0`, nguồn `không có` |
| MT-41-08 | Lỗi tham số | Đạt | ba ca exit 1 đúng lời; thêm `2026-02-30` bị từ chối; 0 chuỗi kết nối |

### #43 pg-boss: đúng giờ, không trùng khi khởi động lại

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-43-01 | `queue:migrate` bằng `kinetiq_owner`, chạy lại không lỗi | Đạt | Lệch: tạo 4 hàng đợi (`sync-schedule`, `history-backfill` thêm từ #44, #39); drizzle tới `0008` |
| MT-43-02 | `kinetiq_app` chỉ DML trên `pgboss` | Đạt | |
| MT-43-03 | Spike: cron đúng giờ, khởi động lại không trùng | Đạt | `Kết luận: ĐẠT`, trễ 1,91–11,16 s, thiếu đúng mốc 00:01; bốn worker con đã thoát |
| MT-43-04 | Đếm job theo `singleton_key` | Đạt | chỉ `naive` có khoá trùng; `spike-sync-user` 12 job/12 khoá |
| MT-43-05 | Khởi động lại worker thật, gửi lại không trùng | Đạt | lần 1 UUID, lần 2 `null`; thoát êm 1 giây; đúng 1 dòng. Lệch: job ở `retry` với lỗi khoá ngoại `sync_runs_user_id_user_id_fk` (handler #44 đã cắm, `qa-user-lan` không có trong bảng `user`) thay vì "chưa có handler" (quan sát O2) |
| MT-43-06 | Worker báo lỗi rõ khi chưa `queue:migrate` | Đạt | exit 1, lời kèm lệnh `queue:migrate`, database mới không có schema `pgboss`. Điều chỉnh: ghi đè `KINETIQ_DATABASE_URL` bằng biến shell thay vì sửa `apps/worker/.env`; đã `drop database` sau ca |

### #44 Lịch 6 mốc và 15 phút trước tin sáng

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-44-01 | Preview đủ 7 job mỗi người | Đạt | 14 dòng, mốc 06:15 và 06:45 |
| MT-44-02 | Simulate lần đầu | Đạt | `1446 nhịp, gửi mới 14 job, 28 job đã có`, `ĐẠT` |
| MT-44-03 | SQL đếm theo người và mốc | Đạt | 7/1/7 mỗi người; 14 dòng count 1 |
| MT-44-04 | Người tin 07:00 có job 06:45 | Đạt | |
| MT-44-05 | Simulate lần hai không tăng | Đạt | `gửi mới 0 job, 42 job đã có` |
| MT-44-06 | `pgboss.schedule` đúng múi giờ | Đạt | 7 dòng `Asia/Ho_Chi_Minh`, `missed: once`; job `morning` `completed` mỗi phút. Dòng khởi động liệt kê thêm `history-backfill` |
| MT-44-07 | Khởi động lại không trùng lịch, gỡ lịch lạ | Đạt | 7 dòng, `slot-0300` bị gỡ, `created_on` giữ, `updated_on` mới; vẫn 7 job mỗi người |
| MT-44-08 | Nhịp thật gửi job trước tin sáng đúng phút | Đạt | Lần 1 không thấy job vì `schedule-test-0700` đã `needs_reauth` (14 job simulate chạy thật với key ngẫu nhiên khi bật worker). Lần 2 sau khi đưa người này về `active` với key thử hợp lệ: 1 job lúc 01:05:08 (trễ 8,7 s), log `1 job mới, 0 job đã có` rồi `0 job mới, 1 job đã có`; đã trả giờ tin 07:00 và xoá job thử |
| MT-44-09 | Lỗi tham số | Đạt | exit 1 hai lần, 0 chuỗi kết nối |

### #45 Xử lý 429 và lùi thời gian

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-45-01 | `Retry-After` dạng giây, ngày HTTP; thiếu thì 60 giây | Đạt | header thô `Retry-After` = giờ gọi + 90 giây; `parseRetryAfter` đúng 12 giá trị (`-5`, `1.5`, `12/09/2026`, `abc`, rỗng, `null` → `undefined`); `checkConnection` 45 / 90 / 60 / 1 |
| MT-45-02 | Chỉ Lan bị 429 mãi: Minh Anh xong, Lan 3 lần rồi `failed` | Đạt | job Minh Anh bắt đầu 2 giây sau job đầu của Lan, `succeeded`; Lan: gốc + attempt 1–3, cùng `rootJobId`, `runId`, `priority 10`, `delay_s 20`, id UUID v5; lời gọi 429 cách 22/20/22 giây; trạng thái API `queued` ×42 rồi `failed` đúng lời; log "thử lại lần 1/2/3", "dừng thử lại" |
| MT-45-03 | Hết giới hạn sau 2 lần (ngày HTTP); job theo lịch một dòng `sync_runs` | Đạt | 1 dòng `schedule` `succeeded`, không có `failed`; 3 job (gốc không `runId`, priority 0; attempt 1, 2 mang `runId`, `delay_s 10`); 429 cách 12 giây rồi 200 |
| MT-45-04 | `Retry-After` quá 900 giây: dừng ngay | Đạt | `failed` ngay, lời "chờ khoảng 20 phút"; 1 job, 1 lời gọi 429 |
| MT-45-05 | Id cố định của job thử lại | Đạt | lần 1 = id mong đợi, lần 2 `null`, attempt 2 id khác; 2 job priority 10, `delay_s 3600`; đã xoá |
| MT-45-06 | Dòng `sync_runs` bỏ rơi được đóng ở lần sau | Đạt | hai dòng 40 và 45 phút thành `failed` đúng lời, dòng 10 phút giữ `running`, job mới `succeeded`, log "đã đóng 2 lần chạy bị gián đoạn" |

### #46 Dữ liệu về muộn kích hoạt tính lại

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-46-01 | Lần đầu: job recompute cho các ngày | Đạt | 4 ngày 09–12/11; id job = `jobIdFromKey` |
| MT-46-02 | Không đổi: không job mới | Đạt | `0/11` bản thô đổi |
| MT-46-03 | Đổi nhịp tim hôm kia: một job đúng ngày | Đạt | chỉ `heart-rate-daily|2026-11-10`, job `["2026-11-10"]` |
| MT-46-04 | Buổi tập bị xoá trên Garmin | Đạt | activities `2026-11-10|3` → mất; job `["2026-11-10"]` |
| MT-46-05 | Garmin trả lại bản gốc | Đạt | `raw_payloads_changed 2`, dòng trở lại |
| MT-46-06 | Cửa sổ trượt: ngày chung không vào job | Đạt | `raw_payloads_changed 5`, job `["2026-11-12","2026-11-13"]` |
| MT-46-07 | Buổi qua nửa đêm bị xoá | Đạt | payload `[]` được lưu, activities 1 → 0, job `["2026-11-05","2026-11-06"]` |
| MT-46-08 | Handler ghi log ngày nhận được | Đạt | 7 job `completed`, mỗi job một dòng `scores.recompute` đúng `dates` |
| MT-46-09 | Dữ liệu job sai không bị nuốt | Đạt | hai job `failed`, `retry_count 3`, lời tiếng Việt ở log và `output` |
| MT-46-10 | Nạp lịch sử qua worker | Đạt | `done 28/28`, 4 `sync_runs` backfill, 4 job recompute `completed`, 4 dòng log |

### #49 POST /api/sync

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-49-01 | Chưa kết nối: 409, không tạo lần chạy | Đạt | |
| MT-49-02 | Nối Garmin cho A và B | Đạt | Điều chỉnh theo ghi chú kịch bản: dùng `PUT /api/sources/garmin` với key thử thay vì INSERT; kích hoạt nạp lịch sử (#39) |
| MT-49-03 | Bấm lần một: 202 rồi `succeeded` | Đạt | `succeeded` sau 23 giây (handler thật gọi giả lập 11 lần, không còn ~1 giây); job `10|completed|manual|t` |
| MT-49-04 | Bấm lần hai trong 5 phút: 429 (AC) | Đạt | `Retry-After: 278`, lời `04:38`, vẫn 1 lần thủ công |
| MT-49-05 | Năm POST đồng thời | Đạt | một 202, bốn 429; đếm 1 và 1 |
| MT-49-06 | Quá 5 phút thì bấm lại được | Đạt | `cooldownRemainingSec 0`, 202, `succeeded` sau 43 giây |
| MT-49-07 | GET run người khác: 404 | Đạt | A, Admin, UUID lạ, `abc`: 404; B 200. Khách lần đầu nhận 429 vì vòng hỏi mỗi giây của MT-49-03/06 vượt 60 yêu cầu/phút/IP của `ThrottlerGuard`; chạy lại sau 60 giây: 401 |
| MT-49-08 | Key không dùng được: 409 | Đạt | |
| MT-49-09 | Body sai: 400 | Đạt | |
| MT-49-10 | `isolation:check` gồm route mới | **Không đạt → Đạt khi chạy lại sau sửa L1** | các dòng `/api/sync` và `sync_runs` đạt; tổng `139 đạt, 1 trượt`, exit 1 vì cùng dòng `history_backfills` như MT-33A-11 (lỗi L1) |

## Tổng theo story

| Story | Số ca | Đạt | Không đạt | Bỏ qua |
|---|---|---|---|---|
| #32 Mã hoá key | 6 | 6 | 0 | 0 |
| #33 HealthSource (gói) | 10 | 10 | 0 | 0 |
| #33 API `/api/sources/garmin` | 17 | 16 | 1 | 0 |
| #34 Cần nhập lại key | 8 | 8 | 0 | 0 |
| #37 Bản thô và chuẩn hoá | 9 | 9 | 0 | 0 |
| #38 Đồng bộ lại không trùng | 5 | 5 | 0 | 0 |
| #39 Nạp lịch sử | 11 | 11 | 0 | 0 |
| #40 Quy tắc nhiều thiết bị | 14 | 14 | 0 | 0 |
| #41 Gộp hai thiết bị | 8 | 8 | 0 | 0 |
| #43 pg-boss | 6 | 6 | 0 | 0 |
| #44 Lịch đồng bộ | 9 | 9 | 0 | 0 |
| #45 429 và lùi thời gian | 6 | 6 | 0 | 0 |
| #46 Dữ liệu về muộn | 10 | 10 | 0 | 0 |
| #49 POST /api/sync | 10 | 9 | 1 | 0 |
| **Tổng** | **129** | **127** | **2** | **0** |

## Chỗ kịch bản lệch thực tế sau khi gộp

1. **Cổng, database, tên người thử.** Kịch bản viết cho cổng của luồng phát triển (API 4621/4622/4625, giả lập
   4638–4646, 4661). QA chạy API 4651, giả lập 4659, `kinetiq_e2_qa`, người thử tiền tố `qa-`. Một máy chủ giả lập
   nhận gộp mọi key thử của các kịch bản (14 key).
2. **#46 lưu payload rỗng của endpoint theo khoảng.** MT-33-01: ngày ngoài spike in `2 payload`
   (`daily-summaries` 11 byte, `activities-search` 0 phần tử) thay vì `0 payload` kèm gợi ý. Lệnh `sync:once`
   in thêm `raw_payloads_changed`, `Ngày đổi`, `Job recompute-scores` (MT-37, MT-38).
3. **#46 thay dòng chuẩn hoá của cửa sổ khi đồng bộ.** MT-41-06 không còn thấy 12 buổi sau khi tắt chế độ
   chèn; `renormalize` lần 1 đã giống hệt. MT-41-03 SQL đếm cả buổi ngoài cửa sổ (24 thay vì 12).
4. **#45 mặc định 60 giây khi thiếu `Retry-After`.** MT-33-05 bước 2 và MT-33A-09-b trả `retryAfterSec: 60`,
   lời "khoảng 1 phút", không còn `null`.
5. **#39 thêm `historyBackfill` và job nạp lịch sử khi PUT.** Phản hồi PUT/GET có `historyBackfill`; mỗi lần
   kết nối thành công xếp một job nạp 28 ngày, chạy khi worker bật.
6. **#44 đã cắm handler `sync-user`.** MT-43-05 không còn lỗi "chưa có handler"; MT-49-03 mất ~23 giây thay vì
   ~1 giây; job simulate của MT-44-02 chạy thật khi bật worker (người `schedule-test-*` bị đưa về `needs_reauth`
   vì key ngẫu nhiên), làm MT-44-08 lần 1 không có job.
7. **MT-43-01:** 4 hàng đợi thay vì 2; thư mục drizzle tới `0008` thay vì `0005`.
8. **MT-33A-15:** không mở giả lập thứ hai ở cổng 4660 (ràng buộc chỉ dùng 4659); chạy lại giả lập 4659 với một
   key và đổi chuỗi base URL của API.
9. **MT-43-06:** không sửa `apps/worker/.env`; dùng biến shell ghi đè và database tạm `kinetiq_e2_qa_noqueue`
   (đã xoá).
10. **MT-49-02:** thay INSERT bằng `PUT /api/sources/garmin` như kịch bản dặn sau khi gộp `be-connect`.
11. **MT-39-09:** `hoa` có kết nối `invalid` từ MT-33A-17 nên GET trả `invalid`, không phải `not_connected`.
12. **MT-45:** giả lập chạy lại ở cổng 4659 (không phải 4645) với thư mục dữ liệu rỗng; trước MT-45-02 chờ hai job
    nạp lịch sử (#39, kích hoạt khi PUT) của A và B xong (375 giây) vì chúng dùng chung key với chế độ 429; vòng hỏi
    trạng thái MT-45-02 giãn 1,5 giây để không chạm giới hạn 60 yêu cầu/phút (O4).

## Lỗi và quan sát

| Mã | Mức | Ca | Mô tả |
|---|---|---|---|
| L1 | Trung bình | MT-33A-11, MT-49-10 | `isolation:check` thoát mã 1 trên nhánh gộp: `apps/api/src/scripts/isolation-fixtures.ts` (`seedOwnerData`) không chèn dòng `history_backfills` cho người B, trong khi danh sách bảng kiểm tầng DB tự lấy cả bảng mới của 0008, nên ca đối chứng "B tự thấy dòng của mình" luôn hỏng. Không phải rò rỉ (A thấy 0 dòng; `rls:check` và MT-39-09 đạt), nhưng cổng kiểm cách ly hiện luôn đỏ. Sửa: seed một dòng `history_backfills` cho B. |
| O1 | Thấp | MT-34-05 (worker), log worker | Khi người dùng đã `needs_reauth`, `sync-user` ghi `sync_runs` `failed` đúng lời nhưng log worker in `thất bại (lỗi hệ thống)` vì `errorCode` rỗng (`apps/worker/src/handlers/sync-user.ts:73`). Nhãn log sai, dễ làm người vận hành hiểu nhầm. |
| O2 | Thấp | MT-43-05 | Job `sync-user` cho `userId` không có trong bảng `user` (ví dụ người bị xoá khi job còn chờ) ném lỗi khoá ngoại `sync_runs_user_id_user_id_fk` và được pg-boss thử lại 3 lần, thay vì kết thúc gọn. |
| O3 | Thấp, cần quyết định sản phẩm | MT-39-06 | Hàng đợi `history-backfill` chạy từng job một; mỗi lần nạp ~3 phút (giãn cách 2 giây), nên người kết nối sau phải chờ người trước (ở đây ~9 phút ở `pending`). Không sai AC, nhưng gia đình kết nối cùng lúc sẽ thấy "đang chờ" lâu. |
| O4 | Thấp | MT-49-07 | `ThrottlerGuard` toàn cục 60 yêu cầu/phút cho mỗi IP và route. Hỏi `GET /api/sync/status` mỗi giây từ một IP sẽ nhận 429 `Bạn thao tác quá nhanh…`; cả nhà dùng chung NAT cũng chung giới hạn này. Giao diện cần hỏi thưa hơn 1 giây. |

## Quét bí mật trong evidence

Đã quét 185 tệp evidence (mọi tệp mới hoặc bị sửa trong `evidence/`, kể cả tệp này) so khớp 33 giá trị bí mật thật của môi trường: `KINETIQ_ENCRYPTION_KEY`, `KINETIQ_AUTH_SECRET`, 3 mật khẩu Postgres, 2 mật khẩu người thử, token cookie phiên và 17 key Garmin giả. Có thêm mẫu chung: JWT, cookie phiên chưa che, header xác thực kiểu bearer, URL Postgres có mật khẩu. Kết quả: **sạch**.
