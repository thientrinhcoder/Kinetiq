# Quy ước chung cho mọi luồng

Đọc trước: `plan.md` cùng thư mục, `packages/contracts/src/assistant.ts`, `packages/agent/src/providers/types.ts`,
`packages/db/src/ai-store.ts`, `apps/worker/src/ai/ai-access.ts`, `docs/design-guidelines.md` (nếu làm web).

- **Chỗ làm:** chỉ sửa trong worktree và các tệp được giao. Dùng đường dẫn tuyệt đối. Không đụng worktree khác hay repo gốc.
- **Hợp đồng** (`assistant.ts`, schema, migration 0026, `types.ts`) đã chốt vì các luồng khác đang dựa vào. Cần đổi thì tự
  thêm trường tuỳ chọn khi thật sự bắt buộc và nêu rõ trong báo cáo; không đổi tên hay xoá.
- **Kiểm thử:** không viết unit test mới. Viết test case dạng `it.todo("…")` tiếng Việt, câu mô tả đầu vào và kết quả. Sửa test
  cũ nếu hành vi đổi có chủ đích. Bắt buộc đạt ở các gói đã đụng: `lint`, `typecheck`, `test`, `build`. Route mới phải có
  trong `apps/api/src/scripts/isolation-rules.ts`, bảng mới có dữ liệu thử trong `isolation-fixtures.ts`.
- **Kiểm thử tay:** viết kịch bản có mã `MT-E8-<luồng>-NN` vào `plans/261231-0842-138-e8-ai-assistant-byo-key/manual-tests-<luồng>.md`
  trong worktree của mình, chạy thật với API/web/DB của luồng, lưu bằng chứng ở `evidence/<luồng>/` (đầu vào, đầu ra JSON của
  API; ảnh PNG cho web). Che mã phiên, cookie, email, khoá. Ghi ĐẠT/TRƯỢT/HOÃN đúng thực tế.
- **Không có khoá AI thật.** Thử giao thức bằng máy chủ HTTP giả viết trong thư mục scratchpad hoặc `tools/`, ghi rõ "máy chủ
  giả" trong bằng chứng, không bao giờ gọi đó là kết quả của mô hình thật. Không dùng `ANTHROPIC_BASE_URL` có sẵn trong shell.
- **Bí mật:** không in `.env`, khoá, mật khẩu, cookie ra màn hình hay tệp. Tài khoản đăng nhập thử lấy từ
  `KINETIQ_SEED_ADMIN_*` trong `apps/api/.env` bằng script đọc env, không echo.
- **Dữ liệu:** DB của luồng là bản sao dữ liệu Garmin thật tới 15/12/2026. Không chạy lệnh ghi vào DB `kinetiq`. Chạy worker
  phải đặt `KINETIQ_WORKER_DISABLE_SCHEDULE=1`. Không gọi Garmin thật.
- **Tiến trình:** dùng đúng cổng của luồng; dừng mọi tiến trình mình bật trước khi kết thúc; không kill theo mẫu rộng.
- **Code:** theo phong cách sẵn có, chú thích tiếng Việt ngắn nói bất biến; không ghi mã plan, ticket, pha trong code, tên
  test, commit. Không log nội dung hội thoại, số sức khoẻ, khoá, lỗi thô của hãng AI.
- **Git:** commit nhỏ kiểu conventional trên nhánh của luồng, không nhắc AI là tác giả. Không push, không stash, không merge.
- **Báo cáo:** kết thúc bằng Status (DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT), Summary, tệp chính, lệnh đã chạy và
  kết quả thật, Concerns. Ngắn gọn.
