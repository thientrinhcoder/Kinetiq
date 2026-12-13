import type { TrendResponse } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { latestReading, readingDateNote, viewNumber } from "./overview-model";

function trend(values: Array<number | null>, status: TrendResponse["status"] = "ok"): TrendResponse {
  const points = values.map((value, i) => ({ date: `2026-12-${String(i + 1).padStart(2, "0")}`, value }));
  return { metric: "body.weight", range: 7, end: points.at(-1)?.date ?? "2026-12-07", status, points, baseline: null };
}

describe("lần đo gần nhất của chỉ số thưa", () => {
  it("lấy điểm có số cuối cùng và ngày của nó, bỏ qua ngày trống phía sau", () => {
    const reading = latestReading("body.weight", trend([70.4, null, 69.8, null, null, null, null]));
    expect(reading.date).toBe("2026-12-03");
    expect(reading.view.status).toBe("ok");
    expect(readingDateNote(reading, "2026-12-07")).toBe("Đo ngày 03/12");
  });

  it("đo đúng ngày đang xem thì không có dòng ngày đo", () => {
    const reading = latestReading("body.weight", trend([null, 69.8]));
    expect(readingDateNote(reading, "2026-12-02")).toBeUndefined();
  });

  it("cả khoảng trống hoặc xu hướng lỗi là không có dữ liệu, không thành 0", () => {
    expect(latestReading("body.weight", trend([null, null])).view.status).toBe("no_data");
    expect(latestReading("body.weight", null).view.status).toBe("no_data");
  });

  it("xu hướng unsupported giữ trạng thái thiết bị không hỗ trợ", () => {
    expect(latestReading("body.weight", trend([null], "unsupported")).view.status).toBe("unsupported");
  });

  it("số rời thiếu là no_data", () => {
    expect(viewNumber("energy.self_min", null).status).toBe("no_data");
    expect(viewNumber("energy.self_min", 29)).toMatchObject({ status: "ok", text: "29" });
  });
});
