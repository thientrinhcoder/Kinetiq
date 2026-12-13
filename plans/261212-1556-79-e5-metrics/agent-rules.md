# Quy tắc chung cho mọi agent E5

Đọc tệp này trước khi làm. Plan: [plan.md](./plan.md). Phiên điều phối giữ quyền merge và quyết định.

## Môi trường

- Worktree điều phối (nhánh `feat/e5-metrics`):
  `/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/.claude/worktrees/wizardly-wescoff-3b2026`
  (gọi tắt `$COORD`). Worktree của luồng: `$COORD/.worktrees/e5-<luồng>`, nhánh `feat/e5-<luồng>`, phiên
  điều phối tạo sẵn. Chỉ làm trong worktree của mình; không `cd` sang worktree khác; không sửa `$COORD`.
- Múi giờ `Asia/Ho_Chi_Minh`, hôm nay 12/12/2026. Toàn bộ chữ trên giao diện, test case, tài liệu bằng
  tiếng Việt; identifier, đường dẫn, lệnh giữ nguyên.
- Postgres Docker `kinetiq-postgres` cổng 5433. Database và cổng của luồng ghi trong bảng "Thứ tự theo phụ
  thuộc" của plan. Biến môi trường mẫu nằm ở repo gốc `/Volumes/MacMini_Data 3/Projects/PetProjects/HealthCare/.env` và
  `…/apps/api/.env` (quyền 600). Sao hai tệp này vào worktree của mình (`.env`, `apps/api/.env`,
  `apps/worker/.env` nếu cần), đổi tên database trong các URL và cổng API; **không in giá trị**, không
  commit `.env`. Sao lưu database
  (`pg_dump`) trước migration hay thay đổi dữ liệu hàng loạt.
- Không gọi Garmin thật. Dùng `tools/garmin-fake`. Không đọc `kinetiq_e3_real` trừ luồng spike.
- Không thêm dependency mới vào `package.json`.
- Tiến trình nền (API, web, fake) phải dừng trước khi báo xong; ghi PID và cổng trong báo cáo. Gặp "address
  in use" thì kiểm `lsof -i :PORT`; chỉ dừng tiến trình do mình khởi động.

## Code và test

- Theo mẫu sẵn có của repo (module `apps/api/src/today`, `packages/scoring`, `components/score`). KISS,
  DRY; không thêm tính năng ngoài story.
- Test: **chỉ viết test case** `it.todo("…")` tiếng Việt trong `*.test.ts` cạnh code (ca thường, biên,
  lỗi). Không viết thân unit test. Test đang chạy của repo phải tiếp tục xanh; test sẵn có bị đổi hợp đồng
  thì sửa cho khớp.
- Thiếu dữ liệu là `null`, không bao giờ 0. Không bịa số cho trường Garmin không có: dùng `status`
  `unsupported` hoặc `no_data` theo `METRIC_CATALOG`.
- Định dạng theo tiêu chí chung của backlog: `7g12p`, `45p`, `22:45`, `14/11/2026`, `58 ms`, `72%`,
  `12,4`, `8.432 bước`, `+4 ms`, dùng `apps/web/src/lib/format`.
- Không mã story, mã phase hay mã finding trong tên test, comment, migration, commit.

## Cổng chất lượng trước khi báo xong

Ở gốc worktree, theo đúng thứ tự: `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`,
`pnpm typecheck`, `pnpm test`; luồng có migration chạy thêm `pnpm --filter @kinetiq/db rls:check`.
Tất cả phải xanh. Không tắt rule, không `@ts-ignore`, không `skip` test để qua.

## Commit

Commit cục bộ trên nhánh của luồng, conventional commit tiếng Anh, không nhắc AI, kết thúc bằng dòng
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không mở PR, không merge.

## Manual test

Viết `plans/261212-1556-79-e5-metrics/manual-tests/<story>-<slug>.md` trong worktree của mình: mã ca
`MT-<story>-NN`, chuẩn bị (database, cổng, lệnh), bước, dữ liệu, kết quả mong đợi. Mỗi AC của story có ít
nhất một ca. Story DS, FE có ca chụp 402×874 và 430×932. Không ghi mật khẩu, cookie, key vào tệp; sinh vào
tệp tạm quyền 600 ngoài repo như manual test E4 (`plans/261211-2118-70-e4-today/manual-tests/72-today-api.md`).

## Báo cáo

Ghi `plans/261212-1556-79-e5-metrics/reports/<luồng>-report.md` (trong worktree của mình): đã làm gì, tệp
chính, hợp đồng thêm vào (nếu có), lệnh kiểm tra và kết quả, lệch so với plan và lý do, câu hỏi còn mở.
Kết thúc tin nhắn trả về bằng:

```text
Status: DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
Summary: một hoặc hai câu
Concerns/Blockers: nếu có
```

## Thư mục tạm

Thư mục tạm của phiên dùng chung giữa các luồng. Mỗi luồng chỉ ghi vào thư mục con riêng mang tên luồng
(ví dụ `scratchpad/fess-mt/`), không ghi vào thư mục con của luồng khác, không dùng tên chung như `mt/`.

## Không gọi Garmin thật

Trước khi chạy API hoặc worker, kiểm `.env` của worktree có `GARMIN_PERSONAL_API_BASE_URL` trỏ về garmin-fake
(`http://localhost:<cổng garmin-fake>`); thiếu biến này thì API mặc định gọi Garmin thật. Kiểm bằng cách in tên
biến và host, không in giá trị bí mật.
