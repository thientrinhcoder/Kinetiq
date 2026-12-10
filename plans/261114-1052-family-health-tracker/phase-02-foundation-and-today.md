---
title: "Phase 2: Nền tảng và màn hình Hôm nay"
status: todo
priority: P1
effort: "4w"
dependencies: [1]
---

# Phase 2: Nền tảng và màn hình Hôm nay

## Overview

Dựng bộ khung chạy được từ đầu đến cuối: tài khoản riêng, dữ liệu tách biệt ở cơ sở dữ liệu, đồng
bộ tự động và theo nút bấm, ba điểm số bản đầu, và màn hình Hôm nay cài được trên iPhone.

Liên kết: [kết quả spike](./reports/garmin-field-matrix.md) (sinh ra ở giai đoạn 1),
[báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md) mục 4.1, 4.4, 4.5.

## Requirements

- [ ] Người dùng tự đăng ký và đăng nhập bằng Google hoặc mã 6 số qua email; không có mật khẩu. Quy tắc ở [báo cáo 06/12/2026](../reports/brainstorm-261206-1256-self-signup-and-family-roles.md).
- [ ] Vai trò hệ thống `admin` và `user`; `admin` gán theo `ADMIN_EMAILS`.
- [ ] Nhóm gia đình: chủ mời bằng email, thu hồi lời mời, xoá thành viên; thành viên chấp nhận, từ chối, tự rời.
- [ ] Mỗi người tự dán API key Garmin của mình; key được mã hoá AES-256-GCM khi lưu.
- [ ] Mọi bảng dữ liệu cá nhân có `user_id` và chính sách RLS; ứng dụng kết nối bằng role không bỏ qua được RLS.
- [ ] Worker đồng bộ lúc 02:00, 06:00, 10:00, 14:00, 18:00, 22:00 giờ Việt Nam và 15 phút trước giờ tin sáng của từng người (mặc định 06:15).
- [ ] Nút "Đồng bộ ngay" trên màn hình Hôm nay, giãn cách tối thiểu 5 phút mỗi người, hiển thị "Cập nhật lúc 14:02".
- [ ] Payload Garmin lưu nguyên bản trước khi chuẩn hoá.
- [ ] Điểm Hồi phục, Giấc ngủ, Strain bản 1, có `algo_version`, có trạng thái "Đang học cơ thể bạn (5/14 ngày)".
- [ ] Màn hình Hôm nay đúng bố cục đã duyệt, thanh điều hướng Hôm nay · Chỉ số · Trợ lý · Nhật ký · Tôi.
- [ ] PWA cài được trên iPhone 16 Pro (402×874) và 15 Pro Max (430×932), tôn trọng safe-area.

## Architecture

**Cách ly dữ liệu.** Role Postgres `kinetiq_app` không có `BYPASSRLS`. Mỗi request mở một transaction
và gọi `set_config('app.user_id', …, true)` cùng `set_config('app.role', …, true)` qua hàm
`withUserContext`. Chính sách đọc: `user_id = app.user_id`, hoặc `user_id` là `member` của gia đình mà `app.user_id`
là `owner`. Admin hệ thống không có nhánh đọc riêng. Chính sách
ghi: chỉ `user_id = app.user_id`. Worker dùng cùng cơ chế, đặt `app.user_id` theo người đang được
đồng bộ. Migration chạy bằng role chủ sở hữu `kinetiq_owner` trên database `kinetiq`.

**Tách API.** `apps/api` (NestJS) giữ toàn bộ REST API, xác thực và phân quyền; mỗi miền một
module (`auth`, `sources`, `sync`, `today`). Controller mỏng: kiểm tra đầu vào bằng schema Zod của
`packages/contracts`, gọi hàm trong `packages/*`, trả kết quả. `apps/web` không chứa API; Next.js
chuyển tiếp `/api/*` sang `kinetiq-api` nên trình duyệt chỉ thấy một origin.

**Nguồn dữ liệu.** `packages/sources` định nghĩa `HealthSource`; giai đoạn này chỉ có adapter
Garmin Personal. `source_connections` và `raw_payloads` có cột `source` (hiện chỉ nhận `garmin`).

**Bảng trong giai đoạn này.** `users`, `source_connections`, `sync_runs`, `raw_payloads`,
`daily_metrics`, `sleeps`, `hr_samples`, `activities`, `scores`, `notification_prefs`.

**Đồng bộ.** pg-boss lên lịch cron theo múi giờ `Asia/Ho_Chi_Minh`; mỗi mốc sinh một job cho mỗi
người. Nút bấm gọi `POST /api/sync`, tạo job ưu tiên cao, giao diện hỏi trạng thái `sync_runs` cho
đến khi xong. Sau mỗi lần đồng bộ, tính lại điểm của những ngày có payload thay đổi.

**Điểm số bản 1.**
- Hồi phục 0–100: z-score của HRV đêm (trọng số lớn nhất), nhịp tim nghỉ, nhịp thở so với nền 28
  ngày, cộng hiệu suất ngủ. Ngưỡng màu: xanh ≥ 67, vàng 34–66, đỏ ≤ 33.
- Giấc ngủ 0–100: thời gian ngủ thực chia nhu cầu ngủ; nhu cầu = nền cá nhân + bù strain hôm qua +
  nợ ngủ − ngủ trưa.
- Strain 0–21: thang log của thời gian trong năm vùng nhịp tim cả ngày.
- Trọng số và hằng số nằm trong một tệp cấu hình của `packages/scoring`, mỗi lần đổi tăng
  `algo_version`.

## Files to Create

- Create: `docker-compose.yml`, `.env.example`, `Dockerfile.api`, `Dockerfile.web`, `Dockerfile.worker`
- Create: `packages/db/` (schema Drizzle, migration, `rls.sql`, `with-user-context.ts`)
- Create: `packages/sources/` (`health-source.ts`, `garmin/personal-api-adapter.ts`,
  `garmin/normalize.ts`, `garmin/fallback-adapter.ts` nếu giai đoạn 1 yêu cầu)
- Create: `packages/contracts/` (schema Zod và kiểu của từng endpoint, dữ liệu mẫu ẩn danh)
- Create: `apps/api/` (NestJS: `auth`, `sources`, `sync`, `today`, `health`; lọc lỗi, giới hạn
  tần suất, OpenAPI)
- Create: `packages/scoring/` (`recovery.ts`, `sleep.ts`, `strain.ts`, `baseline.ts`, `config.ts`, test)
- Create: `apps/worker/` (`schedule.ts`, `sync-user.ts`, `recompute-scores.ts`)
- Create: `apps/web/` (Next.js: đăng nhập, `/` Hôm nay, `/toi` Cài đặt và kết nối Garmin,
  chuyển tiếp `/api/*` sang `apps/api`, manifest PWA, service worker)
- Create: `apps/web/src/components/score-ring.tsx`, `today-recommendation-card.tsx`,
  `metric-tile.tsx`, `bottom-nav.tsx`, `sync-button.tsx`

## Implementation Steps

1. Dựng monorepo pnpm với các gói `@kinetiq/*`, TypeScript, ESLint, Vitest; `docker-compose.yml`
   tên project `kinetiq` với Postgres, api, web, worker, theo quy ước đặt tên trong [plan.md](./plan.md).
   Dựng khung NestJS `apps/api` (kiểm tra đầu vào bằng Zod, lọc lỗi, giới hạn tần suất, OpenAPI,
   `GET /api/health`) và cấu hình Next.js chuyển tiếp `/api/*`.
2. Viết schema Drizzle và migration đầu; tạo role `kinetiq_app`, bật RLS và viết chính sách cho từng bảng.
3. Viết `withUserContext` và test cách ly: hai người dùng, mỗi người chỉ đọc và ghi được dòng của
   mình; chủ gia đình đọc được dòng của thành viên nhưng không ghi được; Admin không đọc được.
4. Spike rồi tích hợp Better Auth trong `apps/api`: Google, mã email, vai trò, gia đình và lời mời;
   phiên cookie cho web, sẵn đường bearer token cho app mobile; gửi email mã và lời mời.
5. Viết `HealthSource` và adapter Garmin Personal theo danh sách endpoint của giai đoạn 1; mã hoá key; trang
   kết nối Garmin có nút "Kiểm tra kết nối".
6. Viết worker: lịch 6 mốc, job trước tin sáng, `sync-user` ghi `raw_payloads` rồi chuẩn hoá, ghi
   `sync_runs`, xử lý lỗi và 429 bằng lùi thời gian.
7. Viết `POST /api/sync` trong `apps/api` với giãn cách 5 phút và giao diện trạng thái.
8. Viết `packages/scoring` cùng unit test trên dữ liệu thật đã ẩn danh từ giai đoạn 1 (một bộ
   tài khoản dùng Fenix khi tập và Cirqa khi ngủ; thêm bộ của thành viên khác khi có).
9. Dựng màn hình Hôm nay: chọn ngày, ba vòng điểm, thẻ khuyến nghị (bản 1 lấy theo vùng hồi phục),
   bốn ô chỉ số, nút nhật ký (chưa hoạt động), thanh điều hướng.
10. Thêm manifest (tên và tên ngắn `Kinetiq`), service worker, biểu tượng, meta safe-area; kiểm tra "Thêm vào MH chính" trên
    iPhone.
11. Nạp lịch sử: lần đồng bộ đầu của mỗi người kéo sâu nhất mà API cho phép để có nền 28 ngày.

## Todo

- [ ] Monorepo và Docker Compose chạy được
- [ ] Khung NestJS `apps/api` và chuyển tiếp `/api/*` từ web
- [ ] Schema, RLS, test cách ly
- [ ] Đăng ký, đăng nhập, vai trò, nhóm gia đình và lời mời
- [ ] Adapter Garmin và lưu key mã hoá
- [ ] Worker đồng bộ theo lịch và trước tin sáng
- [ ] Nút Đồng bộ ngay
- [ ] Ba điểm số bản 1 có unit test
- [ ] Màn hình Hôm nay
- [ ] PWA trên iPhone
- [ ] Nạp lịch sử lần đầu

## Success Criteria

- `docker compose up` trên máy sạch cho ra app đăng nhập được.
- `pnpm test` qua, gồm test cách ly RLS và unit test điểm số.
- Ít nhất hai thành viên thật (mỗi người một tài khoản Garmin) thấy đúng dữ liệu của mình trên màn hình Hôm nay sau một lần
  đồng bộ; `sync_runs` có đủ các mốc trong 3 ngày chạy liên tục.
- Bấm "Đồng bộ ngay" cập nhật màn hình trong dưới 60 giây; bấm lại trong 5 phút bị từ chối kèm thời
  gian chờ.
- Playwright ở hai kích thước iPhone không có cuộn ngang, không bị Dynamic Island che.

## Risk Assessment

- Quên bọc một truy vấn trong `withUserContext`: role `kinetiq_app` không có ngữ cảnh sẽ không đọc được
  dòng nào, nên lỗi lộ ra ngay thay vì rò dữ liệu.
- "Ngày" lệch khi ngủ qua nửa đêm: gắn giấc ngủ vào ngày thức dậy, có unit test cho ca ngủ 23:30–06:10.

## Security Considerations

- Khoá mã hoá key Garmin nằm trong biến môi trường, không trong cơ sở dữ liệu.
- Cookie phiên `HttpOnly`, `Secure`, `SameSite=Lax`; mã email hết hạn sau 10 phút, sai 5 lần phải xin mã mới; giới hạn tần suất gửi mã theo email và IP.
- Sao lưu `pg_dump` hằng đêm ra thư mục ngoài container.
