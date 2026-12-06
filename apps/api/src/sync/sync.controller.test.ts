import { describe, it } from "vitest";

describe("sync: POST /api/sync (giả lập đúng hợp đồng)", () => {
  it.todo("trả 202 với thân khớp SyncRunSchema, status queued, cooldownRemainingSec 300");
  it.todo("nextAllowedAt cách requestedAt đúng 5 phút");
  it.todo("biên: chấp nhận body có thêm trường lạ và bỏ qua trường đó");
  it.todo("lỗi: body { source: 123 } trả 400 VALIDATION_FAILED, details có path \"source\"");
  it.todo("lỗi: body rỗng hoặc thiếu source trả 400 VALIDATION_FAILED");
  it.todo("lỗi: JSON hỏng cú pháp trả 400 VALIDATION_FAILED thay vì trang HTML");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED");
  it.todo("lỗi: người dùng đang mustChangePassword thì 403 PASSWORD_CHANGE_REQUIRED");
});
