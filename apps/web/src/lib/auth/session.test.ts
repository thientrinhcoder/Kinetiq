import { describe, it } from "vitest";

describe("getSession (API thật)", () => {
  describe("ca thường", () => {
    it.todo("gọi GET /api/me với credentials 'include', 200 trả { kind: 'authenticated', user }");
    it.todo("user Trần Thị Lan có mustChangePassword true được giữ nguyên để chặn tuyến chuyển sang /doi-mat-khau");
  });
  describe("ca biên", () => {
    it.todo("401 UNAUTHENTICATED trả { kind: 'anonymous' }");
    it.todo("401 không có thân vẫn trả anonymous");
    it.todo("200 nhưng thân lệch MeResponseSchema (thiếu role) trả unavailable");
  });
  describe("ca lỗi", () => {
    it.todo("mất mạng trả { kind: 'offline' }");
    it.todo("500 trả { kind: 'unavailable' }");
  });
});

describe("signOut (API thật)", () => {
  it.todo("gửi POST /api/auth/sign-out với credentials 'include' và thân '{}'");
  it.todo("200 trả { kind: 'signed-out' }");
  it.todo("401 vì phiên đã hết vẫn coi là đã đăng xuất");
  it.todo("mất mạng trả { kind: 'offline' } và không xoá phiên phía giao diện");
  it.todo("500 trả { kind: 'unavailable' }");
});
