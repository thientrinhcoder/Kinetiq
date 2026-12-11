import { describe, it } from "vitest";

describe("MetricGrid", () => {
  it.todo("hiện bốn ô theo thứ tự METRIC_TILE_KEYS, mỗi ô là liên kết tới /chi-so");
  it.todo("bốn ô không bao giờ có chip hiệu chỉnh, kể cả khi đang học (calibrationNote=false)");
  it.todo("stage learning → ô có thanh tiến độ 5/14 thay dòng so với nền; provisional và full → state full");
  it.todo("value null → '—' kèm chữ ẩn 'Chưa có dữ liệu'");
});
