import { describe, it } from "vitest";

describe("isIosSafari", () => {
  describe("ca thường", () => {
    it.todo("user agent Safari trên iPhone (iPhone; CPU iPhone OS … Version/… Safari/…) trả về true");
    it.todo("iPad đời mới báo 'Macintosh' kèm maxTouchPoints 5 trả về true");
    it.todo("iPod touch trả về true");
  });

  describe("trình duyệt khác trên iOS", () => {
    it.todo("Chrome iOS (CriOS) trả về false");
    it.todo("Firefox iOS (FxiOS) trả về false");
    it.todo("Edge iOS (EdgiOS) trả về false");
    it.todo("Opera iOS (OPiOS) trả về false");
  });

  describe("ca biên và ca lỗi", () => {
    it.todo("Safari trên máy Mac (Macintosh, maxTouchPoints 0) trả về false");
    it.todo("Chrome Android trả về false");
    it.todo("user agent rỗng trả về false");
    it.todo("maxTouchPoints undefined được coi như 0");
  });
});

describe("isStandaloneDisplay", () => {
  it.todo("navigator.standalone === true trả về true (iOS mở từ màn hình chính)");
  it.todo("display-mode: standalone khớp trả về true (Android, máy tính)");
  it.todo("cả hai đều sai trả về false (đang ở tab trình duyệt)");
  it.todo("navigator.standalone undefined (không phải iOS) và display-mode sai trả về false");
});

describe("shouldShowA2hs", () => {
  describe("ca thường", () => {
    it.todo("Safari iOS, chưa standalone, chưa đóng, đang ở '/' thì hiện");
  });

  describe("không hiện", () => {
    it.todo("đã mở từ màn hình chính (standalone) thì không hiện");
    it.todo("Chrome iOS hay Android hay máy tính thì không hiện");
    it.todo("đã có khoá 'kinetiq.a2hs.dismissed' = '1' thì không hiện");
    it.todo("đã hiện một lần trong phiên khi localStorage bị chặn thì không hiện lại");
    it.todo("đang ở màn khác Hôm nay như '/chi-so' hay '/thu-pwa' thì không hiện");
  });

  describe("ca lỗi", () => {
    it.todo("đọc localStorage lỗi (null) thì coi như chưa đóng nhưng chỉ hiện một lần trong phiên");
  });
});

describe("safe storage", () => {
  it.todo("readStorage trả về null khi localStorage ném SecurityError");
  it.todo("writeStorage trả về false khi vượt hạn mức (QuotaExceededError), không ném lỗi");
  it.todo("readStorage trả về null khi chạy trên máy chủ (không có window)");
});
