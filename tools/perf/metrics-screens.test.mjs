// Test case của `metrics-screens.mjs`. `tools/perf` chưa là gói pnpm nên không có bộ chạy test; các ca này là
// đặc tả cho tới khi script được đưa vào một gói có vitest.
import { describe, it } from "vitest";

describe("metrics-screens: tham số", () => {
  it.todo("đủ --base, --api, --cookie-file, --activity-id, --playwright, --out: runs 3, requests 100, concurrency 10 là mặc định");
  it.todo("lỗi: thiếu một trong các tham số bắt buộc thì ném lỗi kèm tên tham số thiếu và cách dùng");
  it.todo("lỗi: --base hoặc --api không phải http(s) URL thì bị từ chối");
  it.todo("biên: --runs 0 và --requests 0 bị từ chối; --runs 1 được nhận");
});

describe("metrics-screens: thống kê và route", () => {
  it.todo("trung vị của số chẵn là trung bình hai số giữa; mảng rỗng hoặc toàn null trả null");
  it.todo("apiRoutes gồm today, sáu route metrics, bốn trend với range=90 và end=2026-12-12, và chi tiết hoạt động có mã đã mã hoá");
});

describe("metrics-screens: đo trình duyệt", () => {
  it.todo("trang chưa sẵn sàng khi còn aria-busy, còn thẻ data-state loading, hoặc chưa có SVG trong biểu đồ");
  it.todo("đường dẫn không có khoang bắt đầu bằng ?khoang=7 rồi đổi sang 90 và kiểm URL có khoang=90");
  it.todo("lỗi: không có radiogroup khoảng thời gian thì bỏ qua đo đổi khoảng, các chỉ số khác vẫn ghi");
});

describe("metrics-screens: kết quả", () => {
  it.todo("kết quả không chứa cookie hay header cookie; chỉ ghi số đo và trạng thái");
  it.todo("measureApi ghi p95 theo phân vị gần nhất và đếm số phản hồi không phải 2xx theo mã trạng thái");
});
