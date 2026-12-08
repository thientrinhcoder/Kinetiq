import { describe, it } from "vitest";

describe("GarminKeyGuide (màn 1)", () => {
  describe("ca thường", () => {
    it.todo("hiện 'Bước 1/4 · Tạo key' và tiêu đề 'Tạo key Garmin'");
    it.todo("danh sách có thứ tự đủ bốn bước của GARMIN_KEY_STEPS, đánh số 1–4");
    it.todo("bước 4 nói Garmin chỉ hiện key một lần");
    it.todo("có ghi chú một key dùng cho mọi đồng hồ và thiết bị trong cùng tài khoản Garmin");
    it.todo("liên kết 'Mở Garmin Connect' trỏ tới https://connect.garmin.com/app/settings/personalApiToken, target _blank, rel noopener noreferrer");
    it.todo("bấm 'Tôi đã có key' gọi onContinue");
    it.todo("có onCancel thì hiện nút ghost 'Để sau'; không có thì không hiện");
  });
  describe("trợ năng", () => {
    it.todo("section aria-labelledby trỏ tới tiêu đề; số thứ tự trong vòng tròn aria-hidden vì ol đã đọc thứ tự");
    it.todo("liên kết ngoài có chữ ẩn '(mở trang mới)'");
    it.todo("liên kết và hai nút cao ≥ 44px; không cuộn ngang ở 402×874 và 430×932");
  });
});
