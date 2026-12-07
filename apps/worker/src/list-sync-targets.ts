import { listSyncTargets, type Database, type SyncTarget } from "@kinetiq/db";

/**
 * Danh sách kết nối nguồn cần đồng bộ cho lượt chạy của scheduler.
 *
 * Gọi bằng kết nối `kinetiq_app` gốc, không bọc `withUserContext`: hàm hệ thống của `@kinetiq/db`
 * tự đọc đủ người dùng mà không mở quyền đọc bảng dữ liệu cá nhân. Lỗi được ném lại nguyên vẹn để
 * scheduler ghi log và thử lại ở lượt sau.
 */
export async function loadSyncTargets(db: Database): Promise<SyncTarget[]> {
  return listSyncTargets(db);
}
