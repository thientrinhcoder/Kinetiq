import type { SourceErrorCode } from "@kinetiq/contracts";

/** Trang tạo key Personal API trên Garmin Connect (cần đăng nhập Garmin). */
export const GARMIN_KEY_URL = "https://connect.garmin.com/app/settings/personalApiToken";

/** Hành động chính gợi ý cho từng lỗi; màn kết quả đổi thành nút tương ứng. */
export type GarminErrorAction = "reenter-key" | "retry-check";

export type GarminErrorMessage = {
  /** Câu chính, nói chuyện gì xảy ra. */
  title: string;
  /** Câu giải thích ngắn, không đổ lỗi người dùng. */
  description: string;
  /** Các bước khắc phục theo thứ tự, mỗi bước một câu. */
  fix: readonly string[];
  /** Nút chính: nhập lại key hay kiểm tra lại với key đang lưu. */
  action: GarminErrorAction;
};

/**
 * Lời và cách khắc phục theo `SourceErrorCode`. Giao diện dùng bảng này thay cho `message` máy chủ trả,
 * để một mã luôn có cùng lời ở mọi màn. Lời `INVALID_KEY` khớp `garminCheckInvalidKeyFixture`.
 */
export const GARMIN_ERROR_MESSAGES: Record<SourceErrorCode, GarminErrorMessage> = {
  INVALID_KEY: {
    title: "Garmin không nhận key này",
    description: "Key có thể bị chép thiếu, đã bị xoá trên Garmin Connect, hoặc là key của tài khoản khác.",
    fix: [
      "Mở Garmin Connect, vào mục Personal API.",
      "Xoá key cũ nếu còn, rồi tạo key mới. Mỗi tài khoản Garmin chỉ có một key.",
      "Chép toàn bộ key ngay khi Garmin hiện và dán lại vào Kinetiq.",
    ],
    action: "reenter-key",
  },
  KEY_EXPIRED: {
    title: "Key Garmin đã hết hạn",
    description:
      "Kinetiq đã tạm dừng đồng bộ cho tới khi bạn nhập key mới. Dữ liệu đã đồng bộ vẫn giữ nguyên.",
    fix: [
      "Mở Garmin Connect, vào mục Personal API.",
      "Tạo key mới. Nên chọn thời hạn 365 ngày để ít phải nhập lại.",
      "Dán key mới vào Kinetiq. Không cần làm gì trên đồng hồ.",
    ],
    action: "reenter-key",
  },
  RATE_LIMITED: {
    title: "Garmin đang tạm giới hạn lượt kiểm tra",
    description: "Key của bạn vẫn được giữ. Garmin chỉ cho gọi một số lần trong một khoảng thời gian.",
    fix: ["Đợi vài phút, đừng bấm kiểm tra liên tục.", "Bấm “Kiểm tra lại”. Không cần tạo key mới."],
    action: "retry-check",
  },
  UPSTREAM_UNAVAILABLE: {
    title: "Chưa kết nối được tới Garmin",
    description: "Máy chủ Garmin đang bận hoặc bảo trì. Key của bạn vẫn được giữ.",
    fix: [
      "Thử lại sau ít phút bằng nút “Kiểm tra lại”.",
      "Nếu vẫn lỗi, mở Garmin Connect xem có đăng nhập được không. Garmin chạy lại thì Kinetiq tự đồng bộ.",
    ],
    action: "retry-check",
  },
};

/** Lời dùng chung của luồng kết nối (không gắn với mã lỗi máy chủ). */
export const GARMIN_MESSAGES = {
  keyRequired: "Dán key Garmin vào ô này.",
  offlineTitle: "Bạn đang ngoại tuyến",
  offlineDescription: "Key chưa được gửi đi. Hãy bật Wi-Fi hoặc dữ liệu di động rồi bấm “Kiểm tra kết nối”.",
  serverErrorTitle: "Máy chủ Kinetiq chưa phản hồi",
  serverErrorDescription: "Key chưa được lưu. Hãy thử lại sau ít phút.",
  checkingTitle: "Đang kiểm tra key với Garmin…",
  checkingDescription: "Kinetiq gửi key tới Garmin để xin quyền đọc dữ liệu. Việc này thường mất vài giây.",
  connectedTitle: "Đã kết nối Garmin",
} as const;

/**
 * Câu tiến độ nạp lịch sử: `Đang nạp lịch sử 12/28 ngày`. Chưa nạp ngày nào thì báo đang chuẩn bị.
 * Số ngoài khoảng được kẹp về `0…daysTotal`.
 */
export function formatBackfillProgress(daysLoaded: number, daysTotal: number): string {
  const total = Math.max(1, Math.floor(daysTotal));
  const loaded = Math.min(total, Math.max(0, Math.floor(daysLoaded)));
  if (loaded === 0) return `Đang chuẩn bị nạp lịch sử ${total} ngày`;
  return `Đang nạp lịch sử ${loaded}/${total} ngày`;
}

/** Phần trăm đã nạp, làm tròn xuống (12/28 → 42), dùng cho độ dài thanh tiến độ. */
export function backfillPercent(daysLoaded: number, daysTotal: number): number {
  const total = Math.max(1, daysTotal);
  return Math.floor((Math.min(total, Math.max(0, daysLoaded)) / total) * 100);
}
