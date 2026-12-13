import { describe, expect, it } from "vitest";
import { internalNavigationTarget } from "./use-leave-guard";

const here = { href: "http://localhost:4933/toi/xet-nghiem/them", origin: "http://localhost:4933", pathname: "/toi/xet-nghiem/them", search: "" } as Location;

function click(href: string, extra: Record<string, unknown> = {}, anchor: Record<string, unknown> = {}): MouseEvent {
  const element = {
    href: new URL(href, here.href).href,
    target: "",
    hasAttribute: () => false,
    ...anchor,
  };
  return { defaultPrevented: false, button: 0, target: { closest: () => element }, ...extra } as unknown as MouseEvent;
}

describe("internalNavigationTarget", () => {
  it("liên kết nội bộ sang trang khác trả đường dẫn đích", () => {
    expect(internalNavigationTarget(click("/toi/xet-nghiem"), here)).toBe("/toi/xet-nghiem");
    expect(internalNavigationTarget(click("/toi?kich-ban=learning#a"), here)).toBe("/toi?kich-ban=learning#a");
  });

  it("không chặn: liên kết ngoài, cùng trang, mở tab mới, tải về, phím bổ trợ, chuột phải, đã bị chặn bởi nơi khác", () => {
    expect(internalNavigationTarget(click("https://example.com/x"), here)).toBeNull();
    expect(internalNavigationTarget(click("/toi/xet-nghiem/them#phan-duoi"), here)).toBeNull();
    expect(internalNavigationTarget(click("/toi", {}, { target: "_blank" }), here)).toBeNull();
    expect(internalNavigationTarget(click("/toi", {}, { hasAttribute: () => true }), here)).toBeNull();
    expect(internalNavigationTarget(click("/toi", { metaKey: true }), here)).toBeNull();
    expect(internalNavigationTarget(click("/toi", { button: 2 }), here)).toBeNull();
    expect(internalNavigationTarget(click("/toi", { defaultPrevented: true }), here)).toBeNull();
  });

  it("bấm ra ngoài mọi liên kết, hoặc đích bấm không phải phần tử, không bị chặn", () => {
    expect(
      internalNavigationTarget({ defaultPrevented: false, button: 0, target: { closest: () => null } } as unknown as MouseEvent, here),
    ).toBeNull();
    expect(internalNavigationTarget({ defaultPrevented: false, button: 0, target: null } as unknown as MouseEvent, here)).toBeNull();
  });
});
