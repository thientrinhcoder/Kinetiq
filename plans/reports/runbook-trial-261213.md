# Chạy thử runbook deploy beta trên `kinetiq_e3_real` (13/12/2026)

Commit đang chạy: `5965f01` (`feat/stress-training-readiness`). Build `pnpm build` thành công.
Kết quả chính: chuẩn hoá lại giống hệt, job tính lại đã được xếp dù lượt khởi động đã có, và điểm 1.6.0 không đổi giá trị trên 486 dòng.

Lưu ý vị trí: tệp này nằm trong worktree `agent-a4125ff9e481d2eac` vì phiên này bị khoá ghi vào worktree đó. Đường dẫn yêu cầu (`vibrant-robinson-a3a5c3`) không ghi được. Tệp chưa commit.

## Kết quả theo mục

1. **Bẫy khoá job: đạt, có ghi chú.** Lượt khởi động worker thật bỏ qua `spike-owner` với lý do `has-scores`,
   vì DB đã có điểm 1.6.0 từ 08:48 hôm nay, nên không có job khởi động nào để tái hiện đúng bẫy. Tôi xếp đúng
   job mà lượt khởi động sẽ xếp (cùng dạng khoá, không `requestId`) để mô phỏng: `b22970c7-b9d7-5c0b-a258-f4cdf23474c9`,
   khoá `spike-owner:1.6.0:2026-09-19:2026-12-13`. Sau đó chạy `renormalize --compare` cho cùng khoảng ngày:
   lệnh báo `Xếp tính lại điểm 1.6.0 từ 2026-09-19 tới 2026-12-13: 7 lô, job đầu 33ecbdde-fe40-5991-ab29-cc2aab545a2e`.
   Job thứ hai được xếp (`requestId` `2026-12-13T09:25:22.489Z`), không báo `exists`. Hai chuỗi lô có khoá khác nhau nên không đụng nhau.
2. **Worker xử lý xong: đạt.** `recompute-history` có 14 job `completed` (7 lô × 2 lượt), không còn job nào `created`/`retry`/`active`.
   Mọi lô ghi đúng số dòng. `updated_at` của 486/486 dòng 1.6.0 đổi sang thời điểm chạy. Số dòng sau chạy:

   | kind | dòng trước | dòng sau | kỳ vọng |
   |---|---|---|---|
   | readiness | 71 | 71 | ~71 |
   | recovery | 79 | 79 | 79 |
   | sleep | 78 | 78 | 78 |
   | strain | 86 | 86 | 86 |
   | stress | 86 | 86 | ≤ 86 |
   | training_status | 86 | 86 | 86 |

3. **Giá trị không đổi: đạt.** So sánh từng cặp `(user, ngày, kind)` với snapshot trước khi chạy:
   - `value` đổi: 0 dòng ở mọi kind. Lệch lớn nhất: 0.
   - `confidence` đổi: 0. `components` đổi: 0.
   - Không có dòng chỉ-có-trước hay chỉ-có-sau.
   - `renormalize --compare` báo "Giống hệt" ở cả sáu bảng (băm trước = băm sau).
   - Dòng `value` null: 9 trước, 9 sau, giữ nguyên (gồm `stress` 2026-09-19 và 8 dòng `recovery`).
     Xem góp ý số 5: dòng stress null không bị xoá như yêu cầu gợi ý.

   Số dòng chuẩn hoá (đã xoá = đã ghi, băm giống): `daily_metrics` 86, `sleeps` 78, `hr_samples` 54.545,
   `activities` 47, `daily_vo2max` 2, `daily_fitness_age` 1.

4. **Bỏ qua có chủ đích: `sync-once` với Garmin thật.** Không chạy. Đây là bước 3 của runbook (kéo VO2 max và tuổi thể lực).

## Lệnh đã chạy (bí mật đã che)

- `docker exec kinetiq-postgres pg_dump -U postgres -d kinetiq_e3_real --format=custom > <backup>` (sao lưu).
- `docker exec -i kinetiq-postgres pg_restore -l` để kiểm tệp sao lưu đọc được.
- `docker exec kinetiq-postgres psql ... -c "copy (...) to stdout csv"` để chụp snapshot trước và sau, và truy vấn trạng thái job.
- Tạo tệp env tạm ngoài repo (chỉ hai dòng `KINETIQ_DATABASE_URL` và `KINETIQ_DATABASE_OWNER_URL`, đã sed đổi tên DB thành `kinetiq_e3_real`, quyền 600). Trước mỗi lệnh ghi, pathname được kiểm: cả hai đều là `/kinetiq_e3_real`, user `kinetiq_app` và `kinetiq_owner`. Tệp này đã xoá sau khi chạy xong.
- `node --env-file=<tệp tạm> <harness> boot`: khởi động worker chỉ với hàng đợi `recompute-history`, chạy bước khởi động, rồi dừng.
- Chạy một script tạm để xếp job mô phỏng khởi động cho `spike-owner`.
- `pnpm --filter @kinetiq/worker renormalize -- --user spike-owner --from 2026-09-19 --to 2026-12-13 --compare`, với `KINETIQ_DATABASE_URL` export từ tệp tạm.
- `node --env-file=<tệp tạm> <harness> drain`: chạy đến khi hàng đợi hết job.

Harness nằm ngoài repo, tại `/private/tmp/claude-501/s/502413901876/scratchpad/worker-harness.mjs`. Nó gọi đúng `startWorker` và handler `recompute-history` của build worktree, nhưng chỉ đăng ký hàng đợi đó. Lý do: một lần khởi động worker thật sẽ đăng ký lịch `sync-schedule` và handler `sync-user`, tức là gọi Garmin thật theo lịch cho mọi nguồn đồng bộ đang hoạt động. Harness cũng bỏ qua 13 job `recompute-scores` tồn đọng (xem góp ý số 3).

Tiến trình: harness `boot` (PID 55471) và `drain` (PID 55909) đã thoát. `pgrep` không thấy tiến trình nào còn lại. Không có container nào được khởi động.

## Sao lưu

- Đường dẫn: `/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/data/db-backups/kinetiq_e3_real-261213-before-runbook-trial.dump`
- Kích thước: 1.448.371 byte (khoảng 1,45 MB). `pg_restore -l` đọc được.

## Góp ý runbook (`docs/deployment-beta.md`)

1. **Không có cách tắt lịch đồng bộ để thử nghiệm.** Worker thật đăng ký lịch `sync-schedule` (`apps/worker/src/schedule/register.ts`, `missed: 'once'`) ngay khi khởi động. Trên DB có nguồn đang hoạt động, lịch này sẽ gọi Garmin thật. Runbook không nhắc đến rủi ro này. Nên thêm một biến môi trường tắt lịch (ví dụ `KINETIQ_SCHEDULER_ENABLED=false`) hoặc ghi rõ cách chạy thử.
2. **Lượt khởi động chỉ tự xếp khi chưa có điểm 1.6.0.** Runbook viết "worker khởi động ngay sau migration và tính lại lịch sử 1.6.0". Điều này chỉ đúng khi DB chưa có dòng 1.6.0 nào. Nên nói rõ điều kiện đó (`startPendingHistoryRecomputes` bỏ qua người có `has-scores`).
3. **13 job `recompute-scores` tồn đọng.** DB có 13 job ở trạng thái `created`, xếp lúc 2026-12-11 cho `spike-owner` (các ngày 11-13 tới 12-04). Lần khởi động worker thật tiếp theo sẽ xử lý chúng và ghi lại dòng 1.6.0 cho các ngày đó. Runbook không nhắc đến tác dụng phụ này. Tôi không xử lý chúng trong lần thử nghiệm này.
4. **Nên ghi `--compare` vào runbook.** Cờ này in băm trước và sau của sáu bảng và thoát mã 1 nếu khác nhau. Đây là cách kiểm chứng trực tiếp nhất rằng chuẩn hoá lại không đổi dữ liệu nền. Runbook hiện không nhắc đến nó.
5. **Dòng stress có `value` null không bị xoá.** Runbook không nói gì về việc này, nhưng yêu cầu đề bài nêu rằng sửa mới có thể xoá dòng đó. Ở commit `5965f01`, `saveScores` (`apps/worker/src/scores/score-store.ts`) chỉ xoá kind không còn trong danh sách `rows`. Dòng `stress` 2026-09-19 có `value` null vẫn còn sau khi chạy. Cần xác nhận sửa này có nằm trong commit này không.
6. **Bước 4 (kiểm màn Hôm nay, cờ `trimp_fallback_used`) chưa được kiểm.** Lần thử nghiệm này không có UI.
7. **Lệnh `dc` là alias người vận hành tự đặt**, runbook đã nêu. Các script `pnpm <tên>` đọc `../../.env` và `../api/.env`. Trong worktree mới những tệp này không tồn tại, nên chạy local cần truyền biến môi trường trực tiếp. Không ảnh hưởng VPS.

## Lỗi code

Không có lỗi code nào được xác nhận trong lần thử này. Không có commit nào được tạo, không có sửa code nào.

## Câu hỏi còn mở

- Mã thoát của lệnh `renormalize` không được ghi lại (shell là zsh nên `PIPESTATUS` không hoạt động). Đường chạy đi tới cuối, in "Giống hệt" và "Xếp tính lại điểm", nên không có lỗi, nhưng nên xác nhận mã thoát 0 ở lần chạy tiếp theo.
- Dòng stress null: cần xác định đây là thiết kế hiện tại hay sửa nằm ở nhánh khác (xem góp ý 5).
