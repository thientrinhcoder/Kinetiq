import { describe, expect, it } from "vitest";
import { STRESS_PATH, stressDateHref } from "./stress-route";

describe("stressDateHref", () => {
  it("hôm nay là đường dẫn trần, ngày khác kèm ?ngay=", () => {
    expect(stressDateHref("2026-12-13", "2026-12-13")).toBe(STRESS_PATH);
    expect(stressDateHref("2026-12-05", "2026-12-13")).toBe("/chi-so/cang-thang?ngay=2026-12-05");
  });
});
