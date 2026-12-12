import { meAdminFixture, meMemberNeedsPasskeyFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it } from "vitest";
import { cardStateForRemove } from "../toi/passkey-section";
import { statusForAdd, viewForAcceptFailure, viewWithoutToken } from "./invite-screen";

const KHOI = meMemberNeedsPasskeyFixture.user;

describe("viewForAcceptFailure", () => {
  it("410 INVITE_INVALID hiện màn link không dùng được", () => {
    expect(
      viewForAcceptFailure({ kind: "rejected", error: { error: { code: "INVITE_INVALID", message: "x" } } }),
    ).toEqual({ kind: "invalid" });
  });

  it("mất mạng và máy chủ lỗi cho thử lại", () => {
    expect(viewForAcceptFailure({ kind: "offline" })).toEqual({ kind: "offline" });
    expect(viewForAcceptFailure({ kind: "unavailable", status: 502 })).toEqual({ kind: "unavailable" });
  });
});

describe("viewWithoutToken: mở /moi không kèm mã", () => {
  it("đang tải phiên thì chờ", () => {
    expect(viewWithoutToken({ status: "loading" })).toBeNull();
  });

  it("thành viên chưa có passkey làm tiếp bước tạo passkey (tải lại trang sau khi mã đã bị xoá)", () => {
    expect(viewWithoutToken({ status: "authenticated", user: KHOI })).toEqual({
      kind: "passkey",
      user: KHOI,
      fromInvite: false,
    });
  });

  it("Admin hoặc thành viên đã có passkey thì rời trang", () => {
    expect(viewWithoutToken({ status: "authenticated", user: meAdminFixture.user })).toEqual({ kind: "leave" });
    expect(viewWithoutToken({ status: "authenticated", user: { ...KHOI, hasPasskey: true } })).toEqual({ kind: "leave" });
  });

  it("chưa đăng nhập thì không có link nào để mở", () => {
    expect(viewWithoutToken({ status: "anonymous" })).toEqual({ kind: "invalid" });
  });
});

describe("statusForAdd", () => {
  it("huỷ hộp thoại, trình duyệt không hỗ trợ, mất mạng, máy chủ từ chối", () => {
    expect(statusForAdd({ kind: "cancelled" })).toEqual({ kind: "cancelled" });
    expect(statusForAdd({ kind: "unsupported" })).toEqual({ kind: "unsupported" });
    expect(statusForAdd({ kind: "offline" })).toEqual({ kind: "offline" });
    expect(statusForAdd({ kind: "failed" })).toEqual({ kind: "failed" });
    expect(statusForAdd({ kind: "unavailable", status: 400 })).toEqual({ kind: "failed" });
  });
});

describe("cardStateForRemove: xoá passkey ở /toi", () => {
  it("400 LAST_PASSKEY hiện lời giữ ít nhất một passkey thay vì lỗi chung", () => {
    expect(
      cardStateForRemove({ kind: "rejected", error: { error: { code: "LAST_PASSKEY", message: "x" } } }),
    ).toEqual({ kind: "last-passkey" });
    expect(cardStateForRemove({ kind: "unavailable" })).toEqual({ kind: "delete-failed" });
    expect(cardStateForRemove({ kind: "offline" })).toEqual({ kind: "offline" });
  });
});
