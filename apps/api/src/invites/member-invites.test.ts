import { InviteTokenSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { consumeInvite, hashInviteToken, inviteUrl, newInviteToken, INVITE_TTL_MS } from "./member-invites.js";

describe("mã mời", () => {
  it("mã mới dài 43 ký tự base64url và khớp InviteTokenSchema", () => {
    const token = newInviteToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(InviteTokenSchema.safeParse(token).success).toBe(true);
  });

  it("hai mã liên tiếp khác nhau", () => {
    expect(newInviteToken()).not.toBe(newInviteToken());
  });

  it("băm SHA-256 hex 64 ký tự, ổn định và khác mã gốc", () => {
    const token = "q8Zt3VbN1xR7mK2pL9sW4yHc6Fj0Ud5Ga_EiOn-Te3A";
    const hash = hashInviteToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInviteToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
  });

  it("link trỏ /moi trên origin của web, mã nằm sau #", () => {
    const token = "q8Zt3VbN1xR7mK2pL9sW4yHc6Fj0Ud5Ga_EiOn-Te3A";
    expect(inviteUrl("https://kinetiq.rikkaus.capital", token)).toBe(`https://kinetiq.rikkaus.capital/moi#${token}`);
    expect(new URL(inviteUrl("http://localhost:4211", token)).hash).toBe(`#${token}`);
  });

  it("hạn link là 24 giờ", () => {
    expect(INVITE_TTL_MS).toBe(86_400_000);
  });
});

describe("consumeInvite", () => {
  it("lỗi: mã sai định dạng trả null mà không chạm CSDL", async () => {
    const db = {
      update: () => {
        throw new Error("không được gọi CSDL");
      },
    } as unknown as Parameters<typeof consumeInvite>[0];
    await expect(consumeInvite(db, "khong-dung")).resolves.toBeNull();
    await expect(consumeInvite(db, `${"a".repeat(43)}=`)).resolves.toBeNull();
  });

  it.todo("mã hợp lệ: đặt used_at và trả user_id; lượt thứ hai với cùng mã trả null");
  it.todo("lỗi: mã đã bị thu hồi hoặc quá expires_at trả null");
});
