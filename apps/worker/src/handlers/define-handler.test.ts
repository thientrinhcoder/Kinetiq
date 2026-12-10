import { describe, it } from "vitest";

describe("worker: khai báo handler", () => {
  it.todo("defineHandler trả registration có đúng tên hàng đợi; register gọi boss.work với tuỳ chọn đã khai báo");
  it.todo("register truyền { boss, database } vào hàm dựng handler đúng một lần");
  it.todo("HANDLERS gồm handler sync-user (fetch theo priority), recompute-scores, sync-schedule và history-backfill");
  it.todo("lỗi: notImplemented ném 'Hàng đợi sync-user chưa có handler (#44)' để job thành failed");
});
