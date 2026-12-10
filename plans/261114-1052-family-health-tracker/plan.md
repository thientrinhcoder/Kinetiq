---
title: "Kinetiq: ứng dụng theo dõi sức khoẻ gia đình (Garmin)"
description: "Web app mobile-first kiểu Whoop/Bevel cho gia đình, lấy dữ liệu Garmin Connect, có trợ lý AI riêng từng người và Telegram."
status: pending
priority: P1
effort: "15w"
tags: [feature, frontend, backend, database, api, auth]
blockedBy: []
blocks: []
created: 2026-11-14
---

# Kinetiq: ứng dụng theo dõi sức khoẻ gia đình (Garmin)

## Overview

Kinetiq là web app mobile-first, cài được dạng PWA trên iPhone, tự đồng bộ dữ liệu từ Garmin Connect của từng
thành viên (một tài khoản có thể dùng nhiều thiết bị, ví dụ Fenix khi tập và Cirqa khi ngủ), tính ba điểm số Hồi phục, Giấc ngủ, Strain, đưa khuyến nghị chi tiết mỗi
ngày và cho mỗi người một trợ lý AI riêng trong app lẫn Telegram.

Hợp đồng đã chốt (outcome, ràng buộc, ngoài phạm vi, tiêu chí hoàn thành, danh mục dữ liệu) nằm ở
[báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md). Kế hoạch này không
lặp lại mà chỉ dẫn chiếu.

## Quyết định đã chốt (14/11/2026)

- Nguồn dữ liệu: API chính thức Garmin gói Personal, một key cho một tài khoản Garmin Connect (Garmin
  tự gộp dữ liệu các thiết bị của tài khoản, ví dụ Fenix khi tập và Cirqa khi ngủ). Giai đoạn 1 xác
  nhận đủ dữ liệu, không cần `python-garminconnect`; lớp adapter `GarminSource` vẫn giữ.
- Điều khoản Personal (06/12/2026, thay quyết định "chỉ một người dùng trước" ngày 22/11): gia đình
  chủ dự án (3–4 người) mỗi người tự tạo key Personal và nhập vào Kinetiq, chấp nhận rủi ro Garmin
  thu hồi key. Mở cho người ngoài gia đình thì chuyển sang gói Starter khi đủ điều kiện. Chi tiết ở
  mục 4.4 của [bảng trường Garmin](./reports/garmin-field-matrix.md).
- Chạy Docker Compose trên Mac mini hoặc máy local; sau này đưa lên AWS ECS.
- Điểm số do công thức cố định tính; trợ lý AI riêng từng người viết khuyến nghị và trò chuyện.
- Đồng bộ 02:00, 06:00, 10:00, 14:00, 18:00, 22:00 (giờ Việt Nam), thêm một lần 15 phút trước giờ
  tin sáng (mặc định 06:15 cho tin 06:30), và nút "Đồng bộ ngay".
- Mỗi người một tài khoản, dữ liệu tách biệt ở tầng cơ sở dữ liệu. Không ghi nhật ký các lần xem.
  Ai được đọc dữ liệu của ai: xem mục ngày 06/12/2026.
- Danh mục dữ liệu là hợp của Whoop, Bevel, Garmin Connect+ (mục 4.6 của báo cáo).

## Quyết định đã chốt (22/11/2026): kiến trúc ứng dụng

Các quyết định này thay cho dòng "Web" và "App Store" trong mục 6 của báo cáo brainstorm.

- Back-end là dịch vụ riêng viết bằng NestJS (`apps/api`), không dùng API routes của Next.js. Lý do:
  sẽ có app iOS và Android gọi cùng API, và sẽ có thêm nguồn dữ liệu ngoài Garmin.
- Front-end đi hai bước: Next.js PWA (`apps/web`) cho bản gia đình, sau đó app Expo cho iOS và
  Android ở giai đoạn 7. Không dùng Capacitor bọc web.
- Web gọi API cùng origin: Next.js chuyển tiếp `/api/*` sang `apps/api`, nên phiên vẫn dùng cookie
  và đường dẫn `/api/...` trong các giai đoạn giữ nguyên. App mobile sau này gọi thẳng API bằng
  bearer token.
- Nguồn dữ liệu thiết kế đa nguồn từ đầu: một interface `HealthSource` trong `packages/sources`,
  mỗi nền tảng một adapter; bảng `source_connections` và cột `source` trên `raw_payloads`. Bản gia
  đình chỉ hiện thực adapter Garmin. Apple Health, Health Connect, Huawei, Xiaomi thuộc giai đoạn 7
  và mỗi nền tảng cần spike riêng.
- Kiểu và schema của API nằm trong `packages/contracts` (Zod), dùng chung cho `apps/api`,
  `apps/web` và app mobile; `apps/api` xuất thêm OpenAPI.

## Quyết định đã chốt (06/12/2026): tài khoản và vai trò

Thay quy tắc "Admin tạo tài khoản, Admin xem mọi dữ liệu"; chi tiết ở
[báo cáo 06/12/2026](../reports/brainstorm-261206-1256-self-signup-and-family-roles.md).

- Người dùng tự đăng ký và đăng nhập bằng Google hoặc mã 6 số gửi qua email; không có mật khẩu
  hay passkey.
- Admin hệ thống chỉ xem danh sách tài khoản, vô hiệu hoá và kích hoạt lại; sau này quản lý gói
  thuê bao. Admin không đọc dữ liệu sức khoẻ.
- Chủ gia đình mời thành viên bằng email, xoá thành viên, và xem toàn bộ dữ liệu của thành viên ở
  chế độ chỉ đọc, gồm cả hội thoại AI. Thành viên được báo điều này trước khi chấp nhận lời mời và
  tự rời gia đình được.

## Goals

| # | Goal | Priority |
|---|------|----------|
| 1 | Dữ liệu Garmin của từng người tự vào app, không nhập tay số đo | P1 |
| 2 | Ba điểm số dùng chung công thức cho mọi thành viên, bất kể thiết bị Garmin nào | P1 |
| 3 | Dữ liệu và trợ lý AI của mỗi người tách biệt hoàn toàn | P1 |
| 4 | Khuyến nghị chi tiết mỗi sáng trong app và Telegram | P1 |
| 5 | Chủ gia đình xem được dữ liệu thành viên khi cần | P2 |
| 6 | Kiến trúc lên được AWS ECS và App Store mà không viết lại: app Expo dùng lại nguyên API | P2 |

## Phases

| # | Phase | Status |
|---|-------|--------|
| 1 | [Spike dữ liệu Garmin](./phase-01-start.md) | Done: chỉ dùng API Personal ([kết quả](./reports/garmin-field-matrix.md)) |
| 2 | [Nền tảng và màn hình Hôm nay](./phase-02-foundation-and-today.md) | Pending |
| 3 | [Chỉ số chi tiết và xu hướng](./phase-03-metrics-and-trends.md) | Pending |
| 4 | [Nhật ký và Telegram](./phase-04-journal-and-telegram.md) | Pending |
| 5 | [Trợ lý AI và khuyến nghị chi tiết](./phase-05-ai-coach-and-recommendations.md) | Pending |
| 6 | [Gia đình, chế độ xem thay và quản trị](./phase-06-family-and-admin-audit.md) | Pending |
| 7 | [Mở rộng: AWS ECS, Garmin Starter, App Store](./phase-07-expansion-and-app-store.md) | Pending |

Thứ tự là tuần tự. Giai đoạn 1 là cổng quyết định: kết quả của nó có thể đổi phạm vi dữ liệu của
giai đoạn 2 và 3. Giai đoạn 7 chỉ bắt đầu khi quyết định mở cho người ngoài và sẽ được lập kế hoạch
chi tiết lại lúc đó.

| Giai đoạn | Ước lượng (bán thời gian) |
|---|---|
| 1 | 1 tuần |
| 2 | 4 tuần (thêm khung NestJS) |
| 3 | 3 tuần |
| 4 | 2 tuần |
| 5 | 3 tuần |
| 6 | 2 tuần |
| 7 | chưa ước lượng |

## Kiến trúc

```
kinetiq/                      gốc repo (hiện là thư mục HealthCare)
├── apps/
│   ├── api/                  @kinetiq/api     NestJS: REST API, xác thực, phân quyền, OpenAPI; nhận dữ liệu thiết bị đẩy lên (giai đoạn 7)
│   ├── web/                  @kinetiq/web     Next.js (App Router), TypeScript, Tailwind, shadcn/ui, PWA; chỉ giao diện, chuyển tiếp /api/* sang api
│   └── worker/               @kinetiq/worker  Node: lịch đồng bộ (pg-boss), tính điểm, bot Telegram, tác vụ AI định kỳ
├── packages/
│   ├── db/                   @kinetiq/db      Drizzle schema, migration, chính sách RLS, hàm withUserContext
│   ├── sources/              @kinetiq/sources HealthSource và adapter từng nền tảng (bản gia đình: Garmin Personal), chuẩn hoá payload
│   ├── contracts/            @kinetiq/contracts Schema Zod và kiểu của API, dùng chung cho api, web, app mobile
│   ├── scoring/              @kinetiq/scoring Hồi phục, Giấc ngủ, Strain; TypeScript thuần, có unit test, có algo_version
│   └── agent/                @kinetiq/agent   Trợ lý AI: công cụ, ghi nhớ, sinh khuyến nghị (từ giai đoạn 5)
├── tools/garmin-spike/       script kéo thử dữ liệu của giai đoạn 1
├── data/                     dữ liệu thô cục bộ, không commit
├── plans/                    kế hoạch, báo cáo, nhật ký
├── docs/                     tài liệu dự án
├── docker-compose.yml        postgres, api, web, worker
├── .env.example
├── package.json              tên gói gốc: kinetiq
└── pnpm-workspace.yaml
```

## Quy ước đặt tên

| Thứ cần đặt tên | Giá trị |
|---|---|
| Tên hiển thị (PWA, tiêu đề trang, màn hình đăng nhập) | `Kinetiq` |
| Tên gói gốc và phạm vi gói | `kinetiq`, `@kinetiq/*` |
| Tên project Docker Compose | `kinetiq` (container `kinetiq-api`, `kinetiq-web`, `kinetiq-worker`, `kinetiq-postgres`) |
| Cơ sở dữ liệu và role | database `kinetiq`, role chủ sở hữu `kinetiq_owner`, role ứng dụng `kinetiq_app` |
| Tiền tố biến môi trường riêng của app | `KINETIQ_` (ví dụ `KINETIQ_ENCRYPTION_KEY`) |
| Bot Telegram | tên hiển thị `Kinetiq`; username do người dùng chọn khi tạo ở @BotFather |
| Bundle ID iOS, tên miền | chốt ở giai đoạn 7, sau khi kiểm tra tên còn dùng được |

Thư mục gốc hiện tên `HealthCare`. Tên thư mục không ảnh hưởng tới code; nếu đổi sang `kinetiq`
thì đổi trước khi `git init` ở giai đoạn 1.

Luồng dữ liệu: nguồn (hiện là Garmin) → `raw_payloads` (JSONB nguyên bản, có cột `source`) → bảng chuẩn hoá → `scores` →
`recommendations` → màn hình Hôm nay và Telegram.

Quy ước xuyên suốt:
- Múi giờ `Asia/Ho_Chi_Minh`; "ngày" của một người tính theo giờ dậy, không theo nửa đêm.
- Mọi bảng dữ liệu cá nhân có `user_id` và chính sách Row-Level Security.
- Container không giữ trạng thái, cấu hình qua biến môi trường, bí mật không vào git.
- Giao diện, nội dung Telegram và lời trợ lý bằng tiếng Việt.

## Dependencies

- Chủ dự án có tài khoản Garmin Connect và API key gói Personal. Người nhà tự tạo key Personal của mình (xem Quyết định đã chốt).
- Khoá Claude API (giai đoạn 5) và bot Telegram tạo qua @BotFather (giai đoạn 4).
- Docker trên Mac mini (đã có 27.3.1), Node 22, pnpm.

## Success Criteria

- [ ] Worker đồng bộ đủ 6 mốc và mốc trước tin sáng; dữ liệu đêm qua có trong tin sáng ≥ 95% số ngày trong 30 ngày liên tục.
- [ ] Nút "Đồng bộ ngay" đưa dữ liệu mới lên màn hình trong dưới 60 giây.
- [ ] Ba điểm số tính được cho mọi thành viên bằng cùng một công thức, kể cả người dùng song song nhiều thiết bị.
- [ ] Test tự động chứng minh người A không đọc được dữ liệu, hội thoại, ghi nhớ AI của người B, kể cả khi gọi thẳng API.
- [ ] Chủ gia đình xem được dữ liệu và hội thoại AI của thành viên nhà mình ở chế độ chỉ đọc; `member` và Admin hệ thống thì không.
- [ ] Tin Telegram buổi sáng khớp với màn hình Hôm nay.
- [ ] Trợ lý AI trả lời có dẫn số liệu thật của đúng người hỏi.
- [ ] Ghi nhật ký hằng ngày xong trong dưới 30 giây.
- [ ] Sau 30 ngày có ít nhất một nhận định tác động thói quen cho mỗi người có ghi nhật ký.
- [ ] Màn hình Hôm nay tải dưới 2 giây trên 4G và cài được dạng PWA trên iPhone.

## Rủi ro chính

| Rủi ro | Xử lý |
|---|---|
| Gói Personal thiếu HRV đêm hoặc nhịp tim trong ngày | Giai đoạn 1 kiểm tra trước; bật adapter dự phòng cho đúng trường thiếu |
| Điều khoản Personal không cho gom key của người nhà vào một app | Đã xảy ra theo bản thuật lại điều khoản: chấp nhận cho 3–4 người trong gia đình; màn Kết nối Garmin báo rủi ro thu hồi key; không nhận key của người ngoài gia đình, họ chờ gói Starter |
| Điểm tự tính lệch cảm nhận | Lưu payload thô và `algo_version`, tính lại toàn bộ lịch sử khi đổi công thức |
| Lỗi code làm lộ dữ liệu người khác | RLS ở cơ sở dữ liệu, ứng dụng kết nối bằng role không có quyền bỏ qua RLS, test cách ly chạy trong CI |
| Better Auth ghép với NestJS không trơn (cookie cho web, bearer cho mobile, Google, mã email) | Spike đầu giai đoạn 2 trước khi viết màn đăng nhập |
| Trợ lý AI đưa lời khuyên y khoa sai | Giới hạn trong prompt, bộ câu hỏi kiểm thử, dòng miễn trừ, khuyên đi khám khi có dấu hiệu đáng lo |

## Câu hỏi còn mở

- Gia đình có bao nhiêu thành viên và có ai dưới 18 tuổi không.
- Tên "Kinetiq" chưa được kiểm tra về nhãn hiệu, tên miền và tên trên App Store; cần kiểm tra
  trước giai đoạn 7.

<!-- slug: family-health-tracker -->
