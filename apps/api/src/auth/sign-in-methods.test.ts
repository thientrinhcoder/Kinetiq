import { describe, expect, it } from "vitest";
import { needsPasskey } from "./sign-in-methods.js";

describe("needsPasskey", () => {
  it("thành viên không mật khẩu, chưa có passkey thì phải tạo passkey", () => {
    expect(needsPasskey("member", { passkeyCount: 0, hasPassword: false })).toBe(true);
  });

  it("thành viên đã có passkey thì không bị chặn", () => {
    expect(needsPasskey("member", { passkeyCount: 1, hasPassword: false })).toBe(false);
  });

  it("tài khoản cũ còn mật khẩu thì không bị chặn (cổng mật khẩu tạm lo phần đó)", () => {
    expect(needsPasskey("member", { passkeyCount: 0, hasPassword: true })).toBe(false);
  });

  it("Admin chưa có passkey không bị chặn", () => {
    expect(needsPasskey("admin", { passkeyCount: 0, hasPassword: true })).toBe(false);
    expect(needsPasskey("admin", { passkeyCount: 0, hasPassword: false })).toBe(false);
  });
});
