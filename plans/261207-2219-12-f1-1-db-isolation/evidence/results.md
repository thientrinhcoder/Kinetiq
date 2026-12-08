**Tổng: 55 Đạt, 0 Không đạt, 1 Không áp dụng (56 ca của 5 story #13–#17).**

# Kết quả manual test F1.1: Nền cơ sở dữ liệu và cách ly

Chạy ngày 07/12/2026 (giờ Asia/Saigon), khoảng 22:50–23:15, bởi agent QA. Không sửa code. Mọi ca có
evidence trong thư mục này; ca nào cũng chạy thật trên database `kinetiq_f11_qa`.

## Môi trường

| Hạng mục | Giá trị |
|---|---|
| Worktree | `.worktrees/qa`, HEAD tách rời của `feat/f1.1-db-isolation` tại `11c8529` |
| Database | `kinetiq_f11_qa` trên container `kinetiq-postgres` (`postgres:18-alpine`, PostgreSQL 18.6), cổng `5433` |
| API | `pnpm --filter @kinetiq/api start`, cổng `4551`, PID node `81402`; đã dừng ở MT-16-13 |
| Công cụ | Node `v22.20.0`, pnpm `11.22.0`, macOS 26.6.2 |
| Chuẩn bị | `pnpm install --frozen-lockfile`, `pnpm build` (cả hai exit 0); xoá và tạo lại database bằng `DROP DATABASE … WITH (FORCE)`, `db:setup`, `migrate` (xem [00-chuan-bi.txt](./00-chuan-bi.txt)) |
| Migration | 5 migration `0000_auth_tables` → `0004_scheduler_context` |
| Thay thế so với kịch bản | Mọi database của luồng dev (`kinetiq_f11_spike`, `_schema`, `_rls`, `_api`, `_worker`) thay bằng `kinetiq_f11_qa`. Cổng `4511` của #16 thay bằng `4551`. Đường dẫn `/tmp/...` trong kịch bản thay bằng thư mục tạm của phiên và thư mục evidence |

Database được tạo lại sạch ở các bước chuẩn bị, MT-14-01, MT-15-01 và MT-17-01, đúng như kịch bản yêu cầu.
Mỗi tệp `.txt` ghi role đang dùng, câu lệnh, kết quả và mã thoát. Mỗi tệp `.json` ghi method, URL,
header đã che, body gửi (mật khẩu và token che `***`), status và body nhận.

## Bảng kết quả

| Mã ca | Tên | Kết quả | Ghi chú |
|---|---|---|---|
| MT-13-01 | Spike chạy xanh, `set_config(…, true)` không rò | Đạt | 7 dòng `ĐẠT`; 5 dòng `(…, true)` có 0 lần rò; hai ca tải có 60 và 18 lần đổi người dùng/kết nối; exit 0. Đầu ra đầy đủ: [13/spike-rls-pool-output.txt](./13/spike-rls-pool-output.txt) |
| MT-13-02 | Ca đối chứng `set_config(…, false)` có rò | Đạt | 70 lần rò, `có rò`, `ĐẠT`; dòng KẾT LUẬN đúng |
| MT-13-03 | Bảng thử được dọn | Đạt | `Đã xoá bảng thử spike_notes`; SQL trả `0` |
| MT-13-04 | Hành vi GUC của Postgres | Đạt | `<rỗng>`, `spike-user-a`, `spike-user-a` |
| MT-13-05 | Thiếu biến môi trường thì dừng | Đạt | Báo `Thiếu KINETIQ_DATABASE_URL (xem .env.example ở gốc repo)` kèm stack trace, exit 1, không tạo bảng |
| MT-14-01 | Máy sạch: drop, setup, migrate | Đạt | 15 bảng; 5 migration bằng 5 mục `_journal.json`. `db:setup` in `Đã cập nhật role …` vì role có sẵn trong cụm |
| MT-14-02 | Không role nào vượt RLS | Đạt | Mọi cột thuộc tính `f` |
| MT-14-03 | `kinetiq_app` không tạo bảng, không tự cấp BYPASSRLS | Đạt | Đúng hai lỗi; `to_regclass` rỗng |
| MT-14-04 | Owner sở hữu bảng, app chỉ DML | Đạt | `kinetiq_owner | 15`; `app_owned = 0`; 9 dòng `DELETE,INSERT,SELECT,UPDATE` |
| MT-14-05 | Khoá chống trùng | Đạt | Ràng buộc đúng bảng mong đợi; các lỗi trùng và upsert `1 | 21900` đúng |
| MT-14-06 | Bản chuẩn hoá chỉ trỏ tới bản thô của chính chủ | Đạt | Hai lỗi `daily_metrics_raw_payload_fk` đúng |
| MT-14-07 | Xoá user xoá theo 9 bảng | Đạt | `DELETE 1`; 9 bảng `0`; `activities cua u-minh = 1` |
| MT-14-08 | CHECK và giá trị mặc định | Đạt | Mặc định và 8 lần từ chối đúng tên ràng buộc |
| MT-14-09 | `kinetiq_app` ghi dữ liệu cá nhân trước khi có RLS | Không áp dụng | Kịch bản chỉ đúng trên database chưa có migration RLS. Ca tương ứng sau RLS: MT-15-03, MT-15-05, MT-15-07 (ghi trong ngữ cảnh), MT-14-04 (không có `TRUNCATE`). Đã chạy để tham khảo: insert bị RLS chặn như dự kiến |
| MT-14-10 | Chạy lại migrate không đổi gì | Đạt | Vẫn 5 migration; `No schema changes, nothing to migrate 😴`; `git status` rỗng |
| MT-15-01 | Máy sạch, `rls:check` exit 0 | Đạt | 9 dòng `ĐẠT`, dòng tổng đúng, exit 0. Đầu ra: [15/rls-check-output.txt](./15/rls-check-output.txt) |
| MT-15-02 | Catalog RLS, FORCE, bốn policy | Đạt | Có lệch kịch bản: `notification_prefs` và `source_connections` có `SELECT` hai lần, do policy riêng của scheduler (#17). Xem mục lệch |
| MT-15-03 | Dựng dữ liệu A, B, C dưới FORCE RLS | Đạt | `INSERT 0 3`, các khối `COMMIT`; superuser thấy 3 dòng đúng |
| MT-15-04 | (AC 1) A nhận 0 dòng của B | Đạt | 2 dòng của A; `dong_cua_b = 0`; `ban_tho_cua_b = 0` |
| MT-15-05 | (AC 2) Thiếu ngữ cảnh nhận 0 dòng | Đạt | 0, 0; trong transaction 2; sau commit 0; insert bị RLS chặn |
| MT-15-06 | (AC 3) Admin đọc được, không ghi được | Đạt | Đọc 3 dòng; `UPDATE 0`, `DELETE 0`; hai insert bị RLS chặn; dữ liệu giữ nguyên |
| MT-15-07 | A không sửa, không xoá dòng của B | Đạt | `UPDATE 0`, `DELETE 0`, `DELETE 0`, `UPDATE 1` |
| MT-15-08 | `with check` chặn ghi `user_id` người khác | Đạt | Hai lỗi RLS, một lỗi `sleeps_raw_payload_fk`; upsert trả `u-lan | 2026-12-07 | 21900` |
| MT-15-09 | `kinetiq_owner` cũng bị RLS | Đạt | `bypassrls = f`; 0 dòng; insert bị chặn; ngữ cảnh A thấy 2; admin chỉ thấy `u-lan | 2` sau khi xoá B |
| MT-15-10 | `rls:check` phát hiện thiếu RLS hoặc policy | Đạt | Lần 1 `1/9`, lần 2 `3/10`, lần 3 đạt. Câu chữ thực tế là `thiếu policy chung DELETE` (kịch bản ghi `thiếu policy DELETE`) |
| MT-15-11 | `withUserContext` từ script nhỏ | Đạt | 10 dòng đúng từng chữ, exit 0; script tạm đã xoá |
| MT-15-12 | Dữ liệu gốc còn nguyên, dọn dữ liệu thử | Đạt | 3 dòng đúng; `DELETE 3`; `0`, `0`; spike exit 0 |
| MT-16-01 | `GET /api/health` với mã B | Đạt | 200, chỉ 5 trường, không rò dữ liệu B |
| MT-16-02 | `GET /api/me` với mã B | Đạt | 200, trả hồ sơ của A (`member`, `hasPasskey: false`) |
| MT-16-03 | `POST /api/me/password` nhắm vào B | Đạt | 400 `WRONG_CURRENT_PASSWORD`; B vẫn đăng nhập bằng mật khẩu cũ |
| MT-16-04 | `POST /api/sync` mang mã B | Đạt | 202 `queued`, `cooldownRemainingSec: 300`, không có mã B. Route hiện là stub, không ghi `sync_runs` |
| MT-16-05 | Member gọi `POST /api/admin/users/reset-password` | Đạt | 403 `FORBIDDEN`; `must_change_password` của B = `f` |
| MT-16-06 | `get-session` với mã B | Đạt | 200, phiên và user của A, `token` đã che |
| MT-16-07 | `list-sessions` với mã B | Đạt | 200, chỉ có `userId` của A |
| MT-16-08 | `list-user-passkeys` với mã B | Đạt | 200, `[]` |
| MT-16-09 | `delete-passkey` passkey của B | Đạt | 401; passkey của B còn `1` |
| MT-16-10 | `revoke-session` bằng token của B | Đạt | 200 `{"status":true}`; phiên của B vẫn sống (`minh.nguyen@kinetiq.local`) |
| MT-16-11 | Member gọi route admin của Better Auth | Đạt | Bốn lần 403; `f|member`, `t|member` |
| MT-16-12 | Không có phiên | Đạt | `/api/me` 401 `UNAUTHENTICATED` đúng thông điệp; ba lần 401; `get-session` 200 `null` |
| MT-16-13 | Dọn dữ liệu và dừng API | Đạt | `DELETE 2`; `0`, `0`; đã dừng PID 81402, `cổng trống=1` |
| MT-16-14 | `isolation:check` exit 0, JSON đã che | Đạt | `59 route, 127 lượt kiểm: 127 đạt, 0 trượt, 0 chưa phân loại.`; 59 dòng A, 59 dòng khách, 9 dòng `A (DB)`; 128 JSON; 0 tệp lộ bí mật; tài khoản thử đã dọn; cổng trống. Đầu ra: [16/isolation-check-output.txt](./16/isolation-check-output.txt), JSON: [16/isolation-check/](./16/isolation-check/) |
| MT-16-15 | Route mới chưa có quy tắc bị báo | Đạt | Hai dòng `CHƯA PHÂN LOẠI`; `60 route, 129 lượt kiểm: 127 đạt, 0 trượt, 2 chưa phân loại.`; exit 1; đã hoàn nguyên, `git status` rỗng, build lại `apps/api` |
| MT-17-01 | Máy sạch, `rls:check` exit 0 | Đạt | 5 migration; 9 dòng `ĐẠT`; exit 0 |
| MT-17-02 | `db:setup` chạy lại; role scheduler | Đạt | Hai lần exit 0; thuộc tính `f`; không mật khẩu; một thành viên `kinetiq_owner | f | t`; app không là thành viên |
| MT-17-03 | Catalog hàm, quyền cột, policy riêng | Đạt | Owner, `SECURITY DEFINER`, `search_path`, ACL không có PUBLIC; 0 quyền cả bảng; 7 quyền cột; `kinetiq_scheduler=U`; 2 policy |
| MT-17-04 | Dựng dữ liệu A, B, C, D | Đạt | 4 kết nối đúng trạng thái |
| MT-17-05 | Không ngữ cảnh: đúng danh sách | Đạt | `u-lan 05:45:00`, `u-minh 06:30:00`; app đọc bảng trực tiếp được 0 dòng |
| MT-17-06 | Ngữ cảnh A vẫn thấy B qua hàm | Đạt | Hàm 2 dòng; bảng chỉ có `u-lan` |
| MT-17-07 | App không `set role kinetiq_scheduler` | Đạt | `permission denied to set role`; vẫn `kinetiq_app` |
| MT-17-08 | Scheduler không đọc bảng cá nhân khác | Đạt | Năm lỗi `permission denied` đúng thứ tự |
| MT-17-09 | Scheduler không đọc cột key | Đạt | Ba lỗi; 4 dòng ba cột; `u-lan | 05:45:00` |
| MT-17-10 | App không sửa hay đánh tráo hàm | Đạt | Hai lỗi đúng; bảng tạm không ảnh hưởng, hàm vẫn trả `u-lan`, `u-minh` |
| MT-17-11 | `rls:check` bắt policy sai | Đạt | `2/9`, exit 1; khôi phục xong 9 `ĐẠT`, exit 0 |
| MT-17-12 | `loadSyncTargets` của worker | Đạt | In đúng chuỗi JSON mong đợi, không có trường key |
| MT-17-13 | Dọn dữ liệu thử | Đạt | `DELETE 4`; ba số đếm `0` |
| MT-17-14 | Khoá đã hết hạn không chặn đồng bộ | Đạt | Thêm ngày 08/12/2026 sau bản sửa migration 0005; chạy trên `kinetiq_f11_banfix` mới tinh, `targets = t-past,t-stale` |

## Đối chiếu tiêu chí chấp nhận

| Issue | Tiêu chí chấp nhận | Ca chứng minh | Kết luận |
|---|---|---|---|
| #13 | Test tải song song không rò ngữ cảnh giữa hai request | MT-13-01 (210 và 60 tác vụ trên pool 2 kết nối, 0 lần rò), MT-13-02 (ca đối chứng có rò, nên phép đo có hiệu lực), MT-13-04, MT-15-12 (chạy lại sau khi có RLS) | Đã chứng minh |
| #14 | `kinetiq_app` không có quyền bỏ qua RLS | MT-14-02, MT-14-03, MT-14-04, và MT-15-05 (dưới FORCE RLS app nhận 0 dòng) | Đã chứng minh |
| #14 | Máy sạch migrate xong | MT-14-01, MT-14-10, MT-15-01, MT-17-01 | Đã chứng minh |
| #15 | A truy vấn `sleeps` nhận 0 dòng của B | MT-15-04, MT-15-11 (dòng 1) | Đã chứng minh |
| #15 | Truy vấn thiếu ngữ cảnh nhận 0 dòng | MT-15-05, MT-15-09, MT-15-11 (dòng 2 và 8) | Đã chứng minh |
| #15 | Admin đọc được nhưng không ghi được dòng của người khác | MT-15-06, MT-15-11 (dòng 3 và 4) | Đã chứng minh |
| #16 | Phiên của A gọi mọi route với mã của B nhận 403 hoặc rỗng | MT-16-01 đến MT-16-12 (gọi tay), MT-16-14 (`isolation:check` phủ 59 route, 127 lượt, kể cả 9 bảng qua `UserContextService`), MT-16-15 (route mới không quy tắc bị báo) | Đã chứng minh ở chạy tay. Phần "chạy trong CI" của tiêu đề issue **chưa** chứng minh được vì chưa có CI (#209); lệnh chạy một phát đã sẵn |
| #17 | Scheduler đọc được danh sách người dùng mà không mở quyền đọc bảng dữ liệu cá nhân | MT-17-05, MT-17-06, MT-17-12 (đọc được danh sách); MT-17-03, MT-17-07, MT-17-08, MT-17-09, MT-17-10 (không mở quyền) | Đã chứng minh |

## Chỗ kịch bản lệch thực tế

- **Database và cổng:** mọi kịch bản viết cho database và cổng của luồng dev; QA chạy trên `kinetiq_f11_qa`
  và cổng `4551`. Đường dẫn `/tmp/…` thay bằng thư mục tạm của phiên; JSON của `isolation:check` ghi thẳng
  vào `16/isolation-check/`.
- **MT-14-09:** chỉ đúng trước khi có migration RLS (#15). Đánh Không áp dụng và trỏ sang MT-15-03, MT-15-05,
  MT-15-07. Đã chạy để tham khảo: insert `notification_prefs` báo
  `new row violates row-level security policy`.
- **MT-14-01:** kịch bản ghi "sau #14 là `3`" migration; trên nhánh tích hợp là `5`. Kịch bản đã lường trước
  ("lớn hơn tương ứng").
- **MT-15-02:** kịch bản mong `policies = DELETE,INSERT,SELECT,UPDATE` cho cả 9 bảng. Thực tế
  `notification_prefs` và `source_connections` là `DELETE,INSERT,SELECT,SELECT,UPDATE` vì #17 thêm policy
  `…_select_scheduler`. Đây là hành vi đúng sau khi merge #17 (MT-17-03 xác nhận), không phải lỗi. Nên sửa
  kịch bản #15.
- **MT-15-10:** câu chữ thực tế là `thiếu policy chung DELETE` và `thiếu policy chung SELECT, INSERT, UPDATE,
  DELETE` (kịch bản thiếu chữ "chung"). Câu chữ đổi khi #17 phân biệt policy chung với policy riêng của
  scheduler.
- **MT-16 chuẩn bị:** hàm `api` và `signin` trong kịch bản dùng biến tên `path`; chạy dưới zsh thì biến này
  đè `PATH`, nên `curl` không tìm thấy. Kịch bản đã ghi "chạy `bash`"; QA chạy bằng bash.
- **MT-16-04:** `POST /api/sync` là stub (`runId` sinh ngẫu nhiên, không ghi `sync_runs`), nên không có dòng
  trong database để đối chiếu chủ sở hữu. Thân phản hồi không chứa mã B.
- **MT-16-03, MT-16-05:** body gửi có mật khẩu thử (`currentPassword`, `newPassword`, `temporaryPassword`).
  Evidence che các trường này bằng `***` dù giá trị trong kịch bản là giá trị giả.
- **Route Admin đặt lại mật khẩu:** route thật là `POST /api/admin/users/reset-password` (email trong body);
  `plan.md` mục Giới hạn đã biết vẫn ghi `/api/admin/users/:id/reset-password`. Kịch bản #16 đã dùng đúng route.
- **MT-16-15:** ca yêu cầu sửa tạm `apps/api/src/sync/sync.controller.ts`. QA sửa tạm, chạy, rồi hoàn nguyên
  bằng `git checkout`. `git status` sạch. QA build lại `apps/api` để bản build không còn route thử.
- **MT-13-05:** ngoài thông báo lỗi mong đợi, lệnh in thêm stack trace của Node. Kịch bản không cấm.

## Cần theo dõi

- **#16 "chạy trong CI":** chưa có workflow CI (#209). Khi làm #209, gắn
  `pnpm --filter @kinetiq/api isolation:check` vào CI rồi mới đánh dấu xong vế này của issue.
- **Log `ERROR [Better Auth]: State not found undefined`:** dòng này xuất hiện trong đầu ra
  `isolation:check` (MT-16-14), nhiều khả năng do lượt gọi route callback OAuth không có state. Lượt kiểm vẫn
  đạt. Nên xác nhận đây là nhiễu dự kiến, hoặc lọc log trong lệnh kiểm.
- **Cập nhật kịch bản:** sửa mong đợi của MT-15-02 và câu chữ của MT-15-10 theo thực tế sau #17. Sửa route Admin
  trong `plan.md`.
- **MT-16-04:** khi `POST /api/sync` thật sự ghi `sync_runs` (story đồng bộ sau), thêm bước kiểm `sync_runs.user_id`
  là của người gọi, không phải `userId` trong body.
- **Quét bí mật:** sau khi chạy xong, đã quét toàn bộ `evidence/` bằng grep, so với mật khẩu Postgres, owner, app,
  `KINETIQ_AUTH_SECRET`, mật khẩu thử, bearer và token phiên (không in giá trị). Kết quả 0 tệp chứa giá trị bí mật.
  Không còn `set-auth-token` hay cookie có giá trị, không còn chuỗi kết nối có mật khẩu. Có 0 khoá JSON
  token hoặc mật khẩu chưa che. Mẫu `Bearer [^*]` chỉ khớp một lần, là chính biểu thức grep in lại trong
  `16/MT-16-14.txt`, không phải bearer thật.

## Xác nhận của phiên điều phối (07/12/2026)

- Dòng `ERROR [Better Auth]: State not found undefined` là nhiễu: nó xuất hiện đúng lúc `isolation:check` gọi
  `/api/auth/callback/:id` không kèm `state` OAuth. Better Auth ghi log rồi trả 302 về trang lỗi; bốn lượt
  035–038 đều Đạt.
- Đã quét lại `evidence/` theo mọi giá trị mật khẩu, secret và chuỗi kết nối trong `.env` của worktree QA:
  không có. Chỉ khớp `KINETIQ_AUTH_URL` và `KINETIQ_PASSKEY_RP_ID` (`localhost`), không phải bí mật.
- Đã sửa kịch bản MT-15-02, MT-15-10 và ghi chú chạy bằng bash cho kịch bản #16; `plan.md` đã sửa route Admin.

- 08/12/2026: sửa `list_sync_targets()` để khoá có hạn đã qua `ban_expires` không còn chặn đồng bộ
  (migration 0005, commit `fbc7327`); thêm MT-17-14 và evidence `17/MT-17-14.txt`.
