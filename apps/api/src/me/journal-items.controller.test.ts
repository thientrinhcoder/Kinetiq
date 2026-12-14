import { describe, it } from "vitest";

describe("JournalItemsController", () => {
  it.todo("GET /api/me/journal/items lần đầu trả 21 mục có sẵn theo thứ tự, gọi lại không tạo thêm");
  it.todo("POST tạo mục riêng trả 201 với key null, archived false, nằm cuối danh mục");
  it.todo("PUT /api/me/journal/items/order không bị route PATCH /:id nuốt mất");
  it.todo("DELETE mục riêng trả 204; mục có sẵn trả 409");
  it.todo("đang dùng mật khẩu tạm thì mọi route trả 403 PASSWORD_CHANGE_REQUIRED");
});
