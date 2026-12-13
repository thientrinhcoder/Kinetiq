import { describe, expect, it } from "vitest";
import { TRAINING_PATH, trainingDateHref } from "./training-route";

describe("trainingDateHref", () => {
  it("hôm nay là đường dẫn trần, ngày khác có ?ngay=", () => {
    expect(TRAINING_PATH).toBe("/chi-so/tap-luyen");
    expect(trainingDateHref("2026-12-13", "2026-12-13")).toBe("/chi-so/tap-luyen");
    expect(trainingDateHref("2026-12-08", "2026-12-13")).toBe("/chi-so/tap-luyen?ngay=2026-12-08");
  });
});
