import { describe, it } from "vitest";

describe("useOnStateChange", () => {
  it.todo("không gọi effect ở lần dựng đầu, kể cả khi StrictMode chạy effect hai lần");
  it.todo("gọi effect với state mới khi state đổi tham chiếu");
  it.todo("dựng lại với cùng tham chiếu state không gọi effect");
  it.todo("luôn dùng hàm effect mới nhất (useEffectEvent), không giữ closure cũ");
});
