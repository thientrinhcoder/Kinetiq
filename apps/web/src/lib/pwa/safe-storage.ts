// localStorage có thể ném lỗi (chế độ riêng tư, bị chặn, hết hạn mức) hoặc không tồn tại khi
// render ở máy chủ. Mọi lỗi được nuốt: trả về null/false thay vì làm hỏng giao diện.

export function readStorage(key: string): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key: string): void {
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(key);
  } catch {
    // Bỏ qua: không xoá được thì giá trị cũ vẫn còn, không ảnh hưởng giao diện.
  }
}
