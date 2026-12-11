import { describe, it } from "vitest";

describe("handler: recompute-history", () => {
  it.todo("HANDLERS có recompute-history; worker kiểm hàng đợi recompute-history tồn tại trước khi work");
  it.todo("handler xử lý lần lượt từng job trong lô nhận về và ghi một dòng log mỗi job, không in userId hay số đo");
  it.todo("lỗi: lô lỗi thì ném lại lỗi để job thành retry, log có khoảng ngày của lô");
  it.todo("lỗi: KINETIQ_DEV_ALGO_VERSION sai dạng thì đăng ký handler ném lỗi (worker không khởi động)");
  it.todo("biên: job stale được bỏ qua với cảnh báo, job vẫn kết thúc completed");
});
