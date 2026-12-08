import { describe, it } from "vitest";

describe("worker: queue:migrate", () => {
  it.todo("chạy bằng kinetiq_owner: tạo schema pgboss (chủ kinetiq_owner), tạo sync-user và recompute-scores");
  it.todo("chạy lại lần hai không lỗi, in 'Hàng đợi đã đủ'");
  it.todo("cấp kinetiq_app USAGE và DML trên mọi bảng pgboss, không CREATE, không sở hữu đối tượng nào");
  it.todo("default privileges: bảng pgboss tạo sau này tự có quyền DML cho kinetiq_app");
  it.todo("lỗi: chuỗi kết nối là kinetiq_app hoặc postgres thì dừng trước khi tạo gì");
  it.todo("lỗi: thiếu KINETIQ_DATABASE_OWNER_URL thì ném lỗi tiếng Việt");
});
