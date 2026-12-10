import type { SourceConnection } from "@kinetiq/contracts";
import { formatSyncMoment } from "@/components/garmin/garmin-connect-result";
import { GARMIN_ERROR_MESSAGES, formatBackfillProgress } from "@/components/garmin/garmin-messages";

/** Mức của chip trạng thái; luôn đi cùng chữ và biểu tượng, màu không là tín hiệu duy nhất. */
export type GarminStatusTone = "good" | "fair" | "low" | "neutral";

export type GarminStatusSummary = {
  /** Chữ trên chip, ví dụ "Đã kết nối", "Key đã hết hạn". */
  label: string;
  /** Dòng phụ: tiến độ nạp, lần đồng bộ cuối hoặc việc cần làm. */
  detail: string;
  tone: GarminStatusTone;
  /** Người dùng phải nhập key (sai hoặc hết hạn) thì đồng bộ mới chạy lại. */
  needsAction: boolean;
};

/**
 * Tóm tắt một dòng trạng thái kết nối Garmin cho hàng "Kết nối Garmin" ở `/toi`. Hàm thuần, thời
 * điểm định dạng `22:00, 08/12/2026` theo giờ Việt Nam.
 */
export function summarizeGarminConnection(connection: SourceConnection): GarminStatusSummary {
  const { status, errorCode, historyBackfill, lastSyncedAt } = connection;
  switch (status) {
    case "not_connected":
      return {
        label: "Chưa kết nối",
        detail: "Dán key Personal API để Kinetiq đọc dữ liệu từ đồng hồ.",
        tone: "neutral",
        needsAction: false,
      };
    case "unverified":
      return errorCode
        ? { label: "Chưa kiểm tra xong", detail: GARMIN_ERROR_MESSAGES[errorCode].title, tone: "fair", needsAction: false }
        : { label: "Đang kiểm tra", detail: "Kinetiq đang kiểm tra key với Garmin.", tone: "neutral", needsAction: false };
    case "invalid":
      return {
        label: "Key không hợp lệ",
        detail: "Garmin không nhận key đã dán. Hãy nhập lại key.",
        tone: "low",
        needsAction: true,
      };
    case "needs_reauth":
      return {
        label: "Key đã hết hạn",
        detail: "Đồng bộ đang tạm dừng. Hãy nhập key Garmin mới.",
        tone: "low",
        needsAction: true,
      };
    case "active": {
      if (historyBackfill && (historyBackfill.status === "pending" || historyBackfill.status === "running")) {
        return {
          label: "Đã kết nối",
          detail: formatBackfillProgress(historyBackfill.daysLoaded, historyBackfill.daysTotal),
          tone: "good",
          needsAction: false,
        };
      }
      if (historyBackfill?.status === "failed") {
        return {
          label: "Đã kết nối",
          detail: `Lịch sử chưa nạp xong, đã nạp ${historyBackfill.daysLoaded}/${historyBackfill.daysTotal} ngày`,
          tone: "fair",
          needsAction: false,
        };
      }
      return {
        label: "Đã kết nối",
        detail: lastSyncedAt ? `Đồng bộ lần cuối ${formatSyncMoment(lastSyncedAt)}` : "Chưa có lần đồng bộ nào",
        tone: "good",
        needsAction: false,
      };
    }
  }
}
