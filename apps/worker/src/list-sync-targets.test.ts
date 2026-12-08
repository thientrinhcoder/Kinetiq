import { describe, it } from "vitest";

describe("worker: lấy danh sách cần đồng bộ", () => {
  it.todo("trả đúng mảng listSyncTargets(db) trả về, ví dụ Lan (garmin, 05:45) và Minh Anh (garmin, 06:30)");
  it.todo("không mở withUserContext và không đặt GUC app.user_id hay app.role");
  it.todo("database không có ai cần đồng bộ thì trả mảng rỗng");
  it.todo("lỗi: listSyncTargets ném lỗi thì ném lại nguyên vẹn để scheduler ghi log và thử lại lượt sau");
});
