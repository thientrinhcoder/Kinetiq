import { describe, it } from "vitest";

describe("RolesGuard và @Roles", () => {
  it.todo("route không có @Roles cho mọi vai trò đã đăng nhập");
  it.todo("@Roles(\"admin\") cho admin qua");
  it.todo("lỗi: member gọi route @Roles(\"admin\") nhận 403 FORBIDDEN \"Bạn không có quyền thực hiện thao tác này.\"");
  it.todo("biên: @Roles trên handler ghi đè @Roles trên controller");
});
