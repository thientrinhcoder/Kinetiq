export const DATA_SOURCE_KINDS = ["mock", "api"] as const;
export type DataSourceKind = (typeof DATA_SOURCE_KINDS)[number];

/** Mặc định `mock` vì API chưa có đủ endpoint (chưa có `GET /api/today`). */
export const DEFAULT_DATA_SOURCE_KIND: DataSourceKind = "mock";

/** Đọc giá trị công tắc; giá trị lạ ném lỗi để `next dev` và `next build` dừng với thông báo rõ. */
export function resolveDataSourceKind(raw: string | undefined): DataSourceKind {
  const value = raw?.trim().toLowerCase();
  if (!value) return DEFAULT_DATA_SOURCE_KIND;
  const kind = DATA_SOURCE_KINDS.find((candidate) => candidate === value);
  if (!kind) {
    throw new Error(
      `NEXT_PUBLIC_KINETIQ_DATA_SOURCE="${raw}" không hợp lệ. Chỉ nhận "mock" hoặc "api" (để trống là "mock").`,
    );
  }
  return kind;
}

export const MOCK_SCENARIOS = [
  "ready",
  "learning",
  "provisional",
  "alert",
  "sync-failed",
  "rate-limited",
  "unauthorized",
  "offline",
  // Nút "Đồng bộ ngay" của màn Hôm nay: một lần chạy theo lịch đang dở lúc mở màn; vừa bấm cách đây
  // 48 giây nên bấm là gặp 429 còn 252 giây (04:12); lần chạy không bao giờ xong (để thấy hết giờ chờ).
  // "sync-failed" ở trên làm lần chạy kết thúc thất bại.
  "sync-running",
  "sync-cooldown",
  "sync-stuck",
  // Trạng thái kết nối Garmin lúc mở (các kịch bản khác coi như đã kết nối, nạp xong lịch sử).
  "garmin-not-connected",
  "garmin-backfilling",
  "garmin-needs-reauth",
  "garmin-invalid",
  // Tab Chỉ số: mọi màn không có dữ liệu; tài khoản chỉ đeo Cirqa (không có VO2 max, cân nặng, chu kỳ).
  // "learning" ở trên cũng đổi các màn Chỉ số sang trạng thái đang học 5/14 ngày.
  "no-data",
  "cirqa-only",
  // Màn Stress: ngày Căng thẳng thiếu dữ liệu đeo (phủ 48% giờ thức, tháo đồng hồ 10:00–18:30).
  "stress-low-wear",
  // Đọc phiếu khám (các kịch bản khác coi như đã bật, còn 8/10 lượt, đọc ra `extractLabResultsFixture`):
  // tắt (chưa có khoá Claude), hết lượt (429), dịch vụ tạm lỗi (503), không đọc được (400), đọc ra 0 dòng.
  "lab-extract-off",
  "lab-extract-quota",
  "lab-extract-down",
  "lab-extract-unreadable",
  "lab-extract-empty",
  // Trợ lý AI (`/toi/tro-ly`) và nhận định ở Hôm nay. Kịch bản khác coi như chưa từng đồng ý, có khoá chung; chỉ các
  // kịch bản này có lời khuyên theo khung ở Hôm nay (cả ba khung đã mở; "ai-morning" chỉ khung sáng).
  "ai-off",
  "ai-on",
  "ai-morning",
  "ai-own",
  "ai-own-only",
  "ai-own-invalid",
  "ai-own-no-credit",
  "ai-no-key",
  "ai-no-history",
  "ai-consent-changed",
  "ai-save-failed",
  "ai-memories-full",
  "ai-memories-failed",
  "ai-advice-ready",
  "ai-advice-error",
  "ai-advice-quota",
  // Trợ lý (các kịch bản khác coi như đã đồng ý, dùng khoá chung, còn 27/30 câu): điều kiện chưa đủ để hỏi,
  // chưa có cuộc nào, cuộc dài, cuộc có câu đang viết dở, tải lỗi, luồng đứt giữa chừng, đứt trước khi tới máy chủ.
  "assistant-no-consent",
  "assistant-no-key",
  "assistant-key-invalid",
  "assistant-empty",
  "assistant-long",
  "assistant-streaming",
  "assistant-load-failed",
  "assistant-cut",
  "assistant-not-sent",
  // Mọi câu hỏi kết thúc bằng một mã lỗi; "own" là cùng lỗi khi đang dùng khoá riêng.
  "assistant-error-consent",
  "assistant-error-not-configured",
  "assistant-error-quota",
  "assistant-error-quota-own",
  "assistant-error-busy",
  "assistant-error-key-invalid",
  "assistant-error-key-default",
  "assistant-error-no-credit",
  "assistant-error-model",
  "assistant-error-rate-limited",
  "assistant-error-refused",
  "assistant-error-unavailable",
] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

/** Kịch bản mẫu từ query `?kich-ban=`; giá trị lạ quay về `ready` để trang không sập. */
export function resolveMockScenario(raw: string | string[] | undefined): MockScenario {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return MOCK_SCENARIOS.find((scenario) => scenario === value) ?? "ready";
}
