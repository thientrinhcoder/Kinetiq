import { MemberSummarySchema, type SessionUser } from "@kinetiq/contracts";
import { acceptInviteRequestFixture, meAdminFixture, meMemberNeedsPasskeyFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it } from "vitest";
import { readInviteToken, requestAcceptInvite } from "./invite";
import { requestMemberCreation, requestMemberInvite, issueInviteFailureKind } from "./members";
import { createMockMemberService, type MockAccount } from "./mock";
import { needsPasskey, resolveRoute } from "./route-guard";
import type { AuthFetch } from "./http";

const TOKEN = acceptInviteRequestFixture.token;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** fetch giả ghi lại mọi lần gọi và trả lần lượt các phản hồi cho trước. */
function fakeFetch(...responses: Response[]) {
  const calls: { url: string; method?: string; body?: unknown }[] = [];
  const impl: AuthFetch = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    const next = responses.shift();
    if (!next) throw new Error("Không còn phản hồi giả");
    return next;
  };
  return { impl, calls };
}

const KHOI: SessionUser = meMemberNeedsPasskeyFixture.user;

const KHOI_SUMMARY = MemberSummarySchema.parse({
  ...KHOI,
  inviteExpiresAt: "2026-12-12T14:40:00.000Z",
  createdAt: "2026-12-11T14:40:00.000Z",
});
const INVITE = { url: `https://kinetiq.rikkaus.capital/moi#${TOKEN}`, expiresAt: "2026-12-12T14:40:00.000Z" };

describe("readInviteToken", () => {
  it("lấy mã sau dấu '#', có hoặc không có dấu '#'", () => {
    expect(readInviteToken(`#${TOKEN}`)).toBe(TOKEN);
    expect(readInviteToken(TOKEN)).toBe(TOKEN);
  });

  it("địa chỉ không có '#' hoặc chỉ có '#' thì không có mã", () => {
    expect(readInviteToken("")).toBeNull();
    expect(readInviteToken("#")).toBeNull();
  });
});

describe("requestAcceptInvite: POST /api/auth/invite/accept", () => {
  it("gửi { token } kèm cookie; 200 thành accepted với họ tên", async () => {
    const { impl, calls } = fakeFetch(jsonResponse(200, { user: { id: KHOI.id, name: KHOI.name } }));
    await expect(requestAcceptInvite(TOKEN, impl)).resolves.toEqual({
      kind: "accepted",
      user: { id: KHOI.id, name: "Nguyễn Minh Khôi" },
    });
    expect(calls).toEqual([{ url: "/api/auth/invite/accept", method: "POST", body: { token: TOKEN } }]);
  });

  it("410 INVITE_INVALID thành rejected với lời nhờ Admin gửi link mới", async () => {
    const { impl } = fakeFetch(
      jsonResponse(410, { error: { code: "INVITE_INVALID", message: "Link mời không còn dùng được. Hãy nhờ Admin gửi link mới." } }),
    );
    const result = await requestAcceptInvite(TOKEN, impl);
    expect(result).toMatchObject({ kind: "rejected", error: { error: { code: "INVITE_INVALID" } } });
    if (result.kind === "rejected") {
      expect(result.error.error.message).toBe("Link mời không còn dùng được. Hãy nhờ Admin gửi link mới.");
    }
  });

  it("mã sai định dạng (bị cắt khi chép từ Zalo) trả INVITE_INVALID ngay, không gọi máy chủ", async () => {
    const { impl, calls } = fakeFetch();
    const result = await requestAcceptInvite(TOKEN.slice(0, 30), impl);
    expect(result).toMatchObject({ kind: "rejected", error: { error: { code: "INVITE_INVALID" } } });
    expect(calls).toHaveLength(0);
  });

  it("mất mạng thành offline; 500 thành unavailable", async () => {
    const offline: AuthFetch = async () => {
      throw new TypeError("Failed to fetch");
    };
    await expect(requestAcceptInvite(TOKEN, offline)).resolves.toEqual({ kind: "offline" });
    const { impl } = fakeFetch(jsonResponse(500, undefined));
    await expect(requestAcceptInvite(TOKEN, impl)).resolves.toMatchObject({ kind: "unavailable" });
  });
});

describe("requestMemberCreation: POST /api/admin/users không mật khẩu", () => {
  it("chỉ gửi họ tên và email đã cắt khoảng trắng; 201 trả cả link mời", async () => {
    const { impl, calls } = fakeFetch(jsonResponse(201, { user: KHOI_SUMMARY, invite: INVITE }));
    const result = await requestMemberCreation({ name: " Nguyễn Minh Khôi ", email: " khoi.nguyen@kinetiq.local " }, impl);
    expect(calls[0]?.body).toEqual({ name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local" });
    expect(result).toEqual({ kind: "created", user: KHOI_SUMMARY, invite: INVITE });
  });

  it("201 thiếu link mời thành unavailable", async () => {
    const { impl } = fakeFetch(jsonResponse(201, { user: KHOI_SUMMARY }));
    await expect(
      requestMemberCreation({ name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local" }, impl),
    ).resolves.toMatchObject({ kind: "unavailable" });
  });
});

describe("requestMemberInvite: POST /api/admin/users/{id}/invite", () => {
  it("gọi đúng đường của thành viên; 201 trả dòng mới và link mới", async () => {
    const { impl, calls } = fakeFetch(jsonResponse(201, { user: KHOI_SUMMARY, invite: INVITE }));
    await expect(requestMemberInvite(KHOI.id, impl)).resolves.toEqual({ kind: "issued", user: KHOI_SUMMARY, invite: INVITE });
    expect(calls[0]).toMatchObject({ url: `/api/admin/users/${KHOI.id}/invite`, method: "POST" });
  });

  it("404 MEMBER_NOT_FOUND và 400 CANNOT_INVITE_ADMIN có lỗi riêng; 401 là phiên đã hết", async () => {
    const notFound = fakeFetch(jsonResponse(404, { error: { code: "MEMBER_NOT_FOUND", message: "x" } }));
    const admin = fakeFetch(jsonResponse(400, { error: { code: "CANNOT_INVITE_ADMIN", message: "x" } }));
    const expired = fakeFetch(jsonResponse(401, undefined));
    const kinds = await Promise.all([
      requestMemberInvite("usr_khong_co", notFound.impl),
      requestMemberInvite(meAdminFixture.user.id, admin.impl),
      requestMemberInvite(KHOI.id, expired.impl),
    ]);
    expect(kinds.map((result) => (result.kind === "issued" ? "issued" : issueInviteFailureKind(result)))).toEqual([
      "member-not-found",
      "cannot-invite-admin",
      "session-ended",
    ]);
  });
});

describe("needsPasskey và chặn tuyến", () => {
  const authenticated = (user: SessionUser) => ({ status: "authenticated" as const, user });

  it("thành viên chưa có passkey cần tạo passkey; Admin và thành viên đã có passkey thì không", () => {
    expect(needsPasskey(KHOI)).toBe(true);
    expect(needsPasskey(meAdminFixture.user)).toBe(false);
    expect(needsPasskey({ ...meAdminFixture.user, hasPasskey: false })).toBe(false);
    expect(needsPasskey({ ...KHOI, hasPasskey: true })).toBe(false);
  });

  it("tài khoản cũ còn mật khẩu tạm đi /doi-mat-khau trước, không vào /moi", () => {
    const legacy = { ...KHOI, mustChangePassword: true };
    expect(needsPasskey(legacy)).toBe(false);
    expect(resolveRoute({ pathname: "/chi-so", search: "", session: authenticated(legacy) })).toEqual({
      kind: "redirect",
      to: "/doi-mat-khau",
    });
  });

  it("thành viên chưa có passkey mở '/', '/toi' hay '/dang-nhap' đều được đưa về '/moi'", () => {
    for (const pathname of ["/", "/toi", "/quan-tri", "/dang-nhap"]) {
      expect(resolveRoute({ pathname, search: "", session: authenticated(KHOI) })).toEqual({ kind: "redirect", to: "/moi" });
    }
  });

  it("'/moi' hiện được khi chưa đăng nhập, đang tải phiên, hay đã đăng nhập", () => {
    for (const session of [{ status: "anonymous" as const }, { status: "loading" as const }, authenticated(KHOI)]) {
      expect(resolveRoute({ pathname: "/moi", search: "", session })).toEqual({ kind: "render" });
    }
  });
});

describe("createMockMemberService: link mời ở chế độ mock", () => {
  function setup() {
    const values = new Map<string, string>();
    const storage = {
      read: (key: string) => values.get(key) ?? null,
      write: (key: string, value: string) => {
        values.set(key, value);
        return true;
      },
      remove: (key: string) => void values.delete(key),
    };
    const accounts: MockAccount[] = [
      { user: meAdminFixture.user, password: "QuanTri2026kq", createdAt: "2026-11-14T02:00:00.000Z" },
    ];
    let clock = Date.parse("2026-12-11T14:40:00.000Z");
    let tokens = 0;
    storage.write("kinetiq.mockAuth", JSON.stringify({ sessionEmail: "admin@kinetiq.local", attempts: {} }));
    const service = createMockMemberService({
      accounts,
      storage,
      now: () => clock,
      newId: () => "usr_mock_khoi",
      newToken: () => `${String(tokens++).padStart(2, "0")}${TOKEN.slice(2)}`,
      origin: () => "https://kinetiq.rikkaus.capital",
    });
    return { service, storage, advance: (ms: number) => (clock += ms) };
  }

  it("tạo thành viên trả link 24 giờ; mở link một lần thì có phiên, lần hai INVITE_INVALID", async () => {
    const { service, storage } = setup();
    const created = await service.createMember({ name: "Nguyễn Minh Khôi", email: "Khoi.Nguyen@Kinetiq.Local" });
    expect(created).toMatchObject({
      kind: "created",
      user: { email: "khoi.nguyen@kinetiq.local", role: "member", hasPasskey: false, inviteExpiresAt: "2026-12-12T14:40:00.000Z" },
      invite: { url: `https://kinetiq.rikkaus.capital/moi#00${TOKEN.slice(2)}`, expiresAt: "2026-12-12T14:40:00.000Z" },
    });
    await expect(service.acceptInvite(`00${TOKEN.slice(2)}`)).resolves.toEqual({
      kind: "accepted",
      user: { id: "usr_mock_khoi", name: "Nguyễn Minh Khôi" },
    });
    expect(JSON.parse(storage.read("kinetiq.mockAuth") ?? "{}").sessionEmail).toBe("khoi.nguyen@kinetiq.local");
    await expect(service.acceptInvite(`00${TOKEN.slice(2)}`)).resolves.toMatchObject({
      error: { error: { code: "INVITE_INVALID" } },
    });
  });

  it("link quá 24 giờ thì INVITE_INVALID", async () => {
    const { service, advance } = setup();
    await service.createMember({ name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local" });
    advance(24 * 60 * 60 * 1000);
    await expect(service.acceptInvite(`00${TOKEN.slice(2)}`)).resolves.toMatchObject({
      error: { error: { code: "INVITE_INVALID" } },
    });
  });

  it("Tạo link mới thay link cũ chưa dùng; Admin không có link mời", async () => {
    const { service } = setup();
    await service.createMember({ name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local" });
    await expect(service.issueInvite("usr_mock_khoi")).resolves.toMatchObject({ kind: "issued" });
    await expect(service.acceptInvite(`00${TOKEN.slice(2)}`)).resolves.toMatchObject({
      error: { error: { code: "INVITE_INVALID" } },
    });
    await expect(service.issueInvite(meAdminFixture.user.id)).resolves.toMatchObject({
      error: { error: { code: "CANNOT_INVITE_ADMIN" } },
    });
    await expect(service.issueInvite("usr_khong_co")).resolves.toMatchObject({
      error: { error: { code: "MEMBER_NOT_FOUND" } },
    });
    await expect(service.acceptInvite(`01${TOKEN.slice(2)}`)).resolves.toMatchObject({ kind: "accepted" });
  });
});
