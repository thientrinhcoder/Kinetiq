/**
 * Giữ `?kich-ban=` khi đi giữa `/toi` và `/toi/garmin`, để hai trang ở chế độ mock cùng đọc một kết nối
 * giả lập. Không có tham số thì trả chuỗi rỗng.
 */
export function scenarioQuery(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value ? `?kich-ban=${encodeURIComponent(value)}` : "";
}
