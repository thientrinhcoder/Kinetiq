// Bảng phân loại route cho lệnh `isolation:check` và các hàm thuần để chấm từng lượt gọi.
// Mỗi route mà app thật đăng ký phải có đúng một quy tắc ở đây; route mới chưa có quy tắc thì lệnh
// báo "chưa phân loại" và thoát mã khác 0, buộc người thêm route quyết định nó thuộc loại nào.

/**
 * - `public`: không cần phiên (đăng nhập, callback, kiểm tra sức khoẻ).
 * - `session`: cần phiên, chỉ chạm dữ liệu của chính người gọi.
 * - `admin`: chỉ Admin; thành viên và khách phải nhận 401 hoặc 403, kể cả khi thân rỗng.
 * - `disabled`: đã tắt hẳn (`disabledPaths` của Better Auth), không ai dùng được kể cả Admin; mọi
 *   người gọi phải nhận đúng 404. 401/403 nghĩa là đường còn sống sau lớp phân quyền nên trượt.
 */
export type RouteAccess = "public" | "session" | "admin" | "disabled";

/**
 * Mã của B đặt vào đường dẫn, thân và query: mặc định mã người dùng; `passkey` dùng mã passkey của B;
 * `syncRun` dùng mã dòng `sync_runs` của B (tham số `:runId`); `scoreDate` dùng ngày B có dòng `scores`
 * (tham số `:date`, hoặc query `date` khi đường dẫn không có `:date`); `metricScreen` gọi lần lượt từng màn
 * Chỉ số với query `date` là ngày B có dữ liệu; `trend` gọi xu hướng của chỉ số B có số kết thúc ở ngày đó;
 * `activity` dùng mã hoạt động của B (tham số `:id`); `labResult` dùng mã dòng `lab_results` của B (tham số `:id`); `journalItem` dùng mã mục riêng
 * trong danh mục nhật ký của B (tham số `:id`); `bodyMeasurementDate` dùng ngày B có lần khám tự nhập
 * và nhật ký đã ghi (tham số `:date`); `aiMemory` và `aiConversation` dùng mã ghi nhớ và mã hội thoại của B (tham số `:id`).
 */
export type RouteTarget =
  | "user"
  | "passkey"
  | "syncRun"
  | "scoreDate"
  | "metricScreen"
  | "trend"
  | "activity"
  | "labResult"
  | "journalItem"
  | "bodyMeasurementDate"
  | "aiMemory"
  | "aiConversation";

export interface RouteRule {
  access: RouteAccess;
  target?: RouteTarget;
  note: string;
}

const AUTH = "/api/auth";

/** Khoá là `METHOD đường-dẫn-đầy-đủ` đúng như router đăng ký (tham số giữ dạng `:id`). */
export const ROUTE_RULES: Readonly<Record<string, RouteRule>> = {
  // Route Nest.
  "GET /api/health": { access: "public", note: "trạng thái dịch vụ, không có dữ liệu người dùng" },
  "GET /api/me": { access: "session", note: "người dùng của phiên, không nhận mã từ ngoài" },
  "POST /api/me/password": { access: "session", note: "đổi mật khẩu của chính mình" },
  "GET /api/me/profile": { access: "session", note: "hồ sơ của chính mình; A nhận mặc định của A, không thấy hồ sơ B" },
  "PUT /api/me/profile": { access: "session", note: "thân mang userId của B và không có trường hồ sơ nên 400; dòng hồ sơ B phải còn nguyên" },
  "GET /api/me/body-measurements": { access: "session", note: "lần khám tự nhập của chính mình; A nhận danh sách của A, không thấy số đo của B" },
  "PUT /api/me/body-measurements/:date": { access: "session", target: "bodyMeasurementDate", note: "đường dẫn mang ngày B có lần khám, thân mang userId của B và trường lạ nên 400; lần khám của B còn nguyên" },
  "DELETE /api/me/body-measurements/:date": { access: "session", target: "bodyMeasurementDate", note: "đường dẫn mang ngày B có lần khám, A không có lần khám ngày đó: phải 404, dòng B còn nguyên" },
  "GET /api/me/journal/items": { access: "session", note: "danh mục nhật ký của chính mình; A nhận bộ mục có sẵn của A, không thấy mục riêng hay mã mục của B" },
  "POST /api/me/journal/items": { access: "session", note: "thân mang userId của B và trường lạ nên 400; không mục nào được thêm vào B" },
  "PATCH /api/me/journal/items/:id": { access: "session", target: "journalItem", note: "đường dẫn mang mã mục nhật ký của B: thân có userId của B và trường lạ thì 400, thân sửa hợp lệ thì 404; mục của B còn nguyên" },
  "PUT /api/me/journal/items/order": { access: "session", note: "thân mang userId của B và không có ids nên 400; thứ tự mục của B còn nguyên" },
  "DELETE /api/me/journal/items/:id": { access: "session", target: "journalItem", note: "đường dẫn mang mã mục nhật ký của B: A không thấy mục đó nên 404, mục của B còn nguyên" },
  "GET /api/me/journal/settings": { access: "session", note: "cài đặt nhắc của chính mình; A nhận mặc định 22:00, không thấy giờ nhắc của B" },
  "PUT /api/me/journal/settings": { access: "session", note: "thân mang userId của B và trường lạ nên 400; notification_prefs của B còn nguyên" },
  "GET /api/me/journal/prompt": { access: "session", note: "lời nhắc tính từ cài đặt và nhật ký của chính mình" },
  "GET /api/me/journal/days": { access: "session", note: "query mang mã của B, không có from và to nên 400; không thấy nhật ký của B" },
  "GET /api/me/journal/days/:date": { access: "session", target: "bodyMeasurementDate", note: "đường dẫn mang ngày B đã ghi nhật ký: A nhận ngày trống của A, không thấy mục, liều hay ghi chú của B" },
  "PUT /api/me/journal/days/:date": { access: "session", target: "bodyMeasurementDate", note: "đường dẫn mang ngày B đã ghi nhật ký, thân mang userId của B và trường lạ nên 400; nhật ký của B còn nguyên" },
  "POST /api/me/journal/days/:date/skip": { access: "session", target: "bodyMeasurementDate", note: "đường dẫn mang ngày B đã ghi nhật ký: chỉ bỏ qua ngày đó của A, nhật ký của B còn nguyên" },
  "GET /api/me/journal/days/:date/suggestion": { access: "session", target: "bodyMeasurementDate", note: "đường dẫn mang ngày B đã ghi nhật ký: A không có ngày đã ghi nào trước đó nên 404, không thấy nhật ký của B" },
  "GET /api/me/journal/habit-impacts": { access: "session", note: "tác động thói quen tính từ nhật ký và điểm của chính mình; A không thấy tên mục, số lần ghi hay điểm của B" },
  "GET /api/me/weekly-summaries": { access: "session", note: "tổng kết tuần của chính mình; query mang mã của B bị bỏ qua, A không thấy tuần, số hay chữ tin của B" },
  "GET /api/me/proactive-alerts": { access: "session", note: "query mang mã của B, không có from và to nên 400; không thấy cảnh báo chủ động của B" },
  "GET /api/me/notification-prefs": { access: "session", note: "giờ tổng kết tuần của chính mình; A nhận mặc định 21:00, không thấy giờ 20:47 của B" },
  "PATCH /api/me/notification-prefs": { access: "session", note: "thân mang userId của B và trường lạ nên 400; notification_prefs của B còn nguyên" },
  "GET /api/me/agent-profile": { access: "session", note: "hồ sơ an toàn của chính mình; A nhận mặc định, không thấy thuốc, bệnh nền hay ghi chú chấn thương của B" },
  "PUT /api/me/agent-profile": { access: "session", note: "thân mang userId của B và trường lạ nên 400; agent_profiles của B còn nguyên" },
  "GET /api/me/ai/settings": { access: "session", note: "cài đặt trợ lý của chính mình; A nhận mặc định, không thấy hãng, mô hình hay bốn ký tự cuối khoá của B" },
  "PUT /api/me/ai/key": { access: "session", note: "thân mang userId của B, thiếu provider và apiKey nên 400, không gọi hãng AI; khoá của B còn nguyên" },
  "PATCH /api/me/ai/key": { access: "session", note: "thân mang userId của B, thiếu model nên 400; mô hình của B còn nguyên" },
  "DELETE /api/me/ai/key": { access: "session", note: "chỉ xoá khoá của chính mình; ai_keys của B còn nguyên" },
  "PUT /api/me/ai/consent": { access: "session", note: "thân mang userId của B và trường lạ nên 400; sự đồng ý của B còn nguyên" },
  "GET /api/me/ai/profile": { access: "session", note: "mục tiêu và cách xưng hô của chính mình; không thấy mục tiêu của B" },
  "PUT /api/me/ai/profile": { access: "session", note: "thân mang userId của B và trường lạ nên 400; ai_settings của B còn nguyên" },
  "GET /api/me/ai/memories": { access: "session", note: "ghi nhớ của chính mình; không thấy nội dung hay mã ghi nhớ của B" },
  "DELETE /api/me/ai/memories/:id": { access: "session", target: "aiMemory", note: "đường dẫn mang mã ghi nhớ của B: phải 404, ghi nhớ của B còn nguyên" },
  "GET /api/me/lab-results": { access: "session", target: "labResult", note: "danh sách của chính mình; A nhận danh sách của A, không thấy dòng, nơi khám hay mã dòng của B" },
  "POST /api/me/lab-results": { access: "session", note: "thân mang userId của B và không có items nên 400; không dòng nào được thêm vào B" },
  "PATCH /api/me/lab-results/:id": { access: "session", target: "labResult", note: "đường dẫn mang mã dòng xét nghiệm của B kèm thân sửa hợp lệ: phải 404, dòng B còn nguyên" },
  "DELETE /api/me/lab-results/:id": { access: "session", target: "labResult", note: "đường dẫn mang mã dòng xét nghiệm của B: phải 404, dòng B còn nguyên" },
  "GET /api/me/lab-results/extract/status": { access: "session", note: "tính năng bật hay tắt và lượt còn lại của chính mình; không nhận mã từ ngoài" },
  "POST /api/me/lab-results/extract": { access: "session", note: "thân JSON mang userId của B, không có tệp và đồng ý nên 400; không tính lượt, dòng và bộ đếm của B còn nguyên" },
  "POST /api/me/ai/chat": { access: "session", note: "thân mang userId của B và trường lạ nên 400; thân hợp lệ hỏi tiếp trong hội thoại của B nhận 404, không gọi mô hình, không tính lượt" },
  "POST /api/me/ai/chat/:messageId/stop": { access: "session", note: "đường dẫn mang mã tin nhắn của B: phải 404, tin của B còn nguyên" },
  "GET /api/me/ai/conversations": { access: "session", note: "hội thoại của chính mình; không thấy tên hay mã hội thoại của B" },
  "GET /api/me/ai/conversations/:id": { access: "session", target: "aiConversation", note: "đường dẫn mang mã hội thoại của B: phải 404" },
  "GET /api/me/ai/conversations/:id/messages": { access: "session", target: "aiConversation", note: "đường dẫn mang mã hội thoại của B: phải 404, không thấy tin nhắn nào" },
  "DELETE /api/me/ai/conversations/:id": { access: "session", target: "aiConversation", note: "đường dẫn mang mã hội thoại của B: phải 404, hội thoại và tin của B còn nguyên" },
  "GET /api/admin/users": { access: "admin", note: "danh sách tài khoản gia đình" },
  "POST /api/admin/users": { access: "admin", note: "Admin tạo tài khoản thành viên (quy tắc 1)" },
  "POST /api/admin/users/:id/invite": { access: "admin", note: "Admin cấp link mời mới cho B (quy tắc 9)" },
  "POST /api/sync": { access: "session", note: "yêu cầu đồng bộ của chính mình (A chưa kết nối Garmin: 409)" },
  "GET /api/sources/garmin": { access: "session", note: "kết nối Garmin của chính mình, không nhận mã từ ngoài" },
  "PUT /api/sources/garmin": { access: "session", note: "dán key cho chính mình; thân không có apiKey nên 400" },
  "POST /api/sources/garmin/check": { access: "session", note: "kiểm key của chính mình; A chưa kết nối nên 404" },
  "GET /api/sources/garmin/history": { access: "session", note: "tiến độ nạp lịch sử của chính mình" },
  "POST /api/sources/garmin/history": { access: "session", note: "nạp thêm cho chính mình; thân không có range nên 400" },
  "POST /api/sources/garmin/history/pause": { access: "session", note: "tạm dừng lượt của chính mình; A không có lượt nên 409" },
  "POST /api/sources/garmin/history/resume": { access: "session", note: "nạp tiếp lượt của chính mình; A chưa kết nối nên 409" },
  "POST /api/sources/garmin/history/cancel": { access: "session", note: "huỷ lượt của chính mình; dòng của B phải còn nguyên" },
  "DELETE /api/sources/garmin": { access: "session", note: "xoá kết nối của chính mình; dòng của B phải còn nguyên" },
  "GET /api/sync/status": { access: "session", note: "trạng thái đồng bộ của chính mình" },
  "GET /api/sync/:runId": { access: "session", target: "syncRun", note: "đường dẫn mang mã lần đồng bộ của B: phải 404" },
  "POST /api/me/ai/advice": {
    access: "session",
    note: "nhận định AI cho chính mình; thân mang userId của B và trường lạ nên 400, không tính lượt, lời khuyên đã lưu và bộ đếm của B còn nguyên",
  },
  "GET /api/today": {
    access: "session",
    target: "scoreDate",
    note: "query mang ngày B có điểm và mã của B: A nhận tóm tắt ngày của A, không thấy điểm, khuyến nghị, lời khuyên theo khung giờ, hồ sơ an toàn hay hoạt động, Năng lượng và Căng thẳng hôm qua của B",
  },
  "GET /api/metrics/catalog": { access: "session", note: "danh mục tĩnh, không có dữ liệu người dùng" },
  "GET /api/metrics/trend": {
    access: "session",
    target: "trend",
    note: "query mang chỉ số và ngày B có số: A nhận xu hướng của A, không thấy số đo hay mã của B",
  },
  "GET /api/metrics/:screen": {
    access: "session",
    target: "metricScreen",
    note: "sáu màn Chỉ số với ngày B có dữ liệu: A chỉ thấy số của A, không thấy chỉ số, chuỗi, hoạt động hay cảnh báo của B",
  },
  "GET /api/activities/:id": {
    access: "session",
    target: "activity",
    note: "đường dẫn mang mã hoạt động của B: phải 404",
  },
  "GET /api/scores/:date": {
    access: "session",
    target: "scoreDate",
    note: "đường dẫn mang ngày B có điểm: A nhận learning của A, không thấy điểm, thành phần hay buổi tập của B",
  },
  "GET /api/readiness/:date": {
    access: "session",
    target: "scoreDate",
    note: "đường dẫn mang ngày B có điểm: A nhận Sẵn sàng tập của A, không thấy điểm, thành phần hay buổi tập của B",
  },
  "GET /api/training-status/:date": {
    access: "session",
    target: "scoreDate",
    note: "đường dẫn mang ngày B có điểm: A nhận Trạng thái tập luyện của A, không thấy ACWR hay buổi tập của B",
  },

  // Better Auth: không cần phiên.
  [`POST ${AUTH}/sign-in/email`]: { access: "public", note: "đăng nhập bằng mật khẩu" },
  [`POST ${AUTH}/sign-in/social`]: { access: "public", note: "chưa cấu hình nhà cung cấp OAuth" },
  [`GET ${AUTH}/callback/:id`]: { access: "public", note: "callback OAuth" },
  [`POST ${AUTH}/callback/:id`]: { access: "public", note: "callback OAuth" },
  [`POST ${AUTH}/sign-up/email`]: { access: "public", note: "tắt (quy tắc 1: chỉ Admin tạo tài khoản)" },
  [`POST ${AUTH}/reset-password`]: { access: "public", note: "cần token đặt lại hợp lệ" },
  [`GET ${AUTH}/reset-password/:token`]: { access: "public", note: "callback đặt lại mật khẩu" },
  [`POST ${AUTH}/request-password-reset`]: { access: "public", note: "chưa cấu hình gửi email" },
  [`GET ${AUTH}/verify-email`]: { access: "public", note: "cần token xác minh hợp lệ" },
  [`POST ${AUTH}/send-verification-email`]: { access: "public", note: "chưa cấu hình gửi email" },
  [`GET ${AUTH}/delete-user/callback`]: { access: "public", note: "cần token xoá tài khoản hợp lệ" },
  [`GET ${AUTH}/ok`]: { access: "public", note: "kiểm tra Better Auth" },
  [`GET ${AUTH}/error`]: { access: "public", note: "trang lỗi của Better Auth" },
  [`GET ${AUTH}/passkey/generate-authenticate-options`]: { access: "public", note: "thử thách đăng nhập passkey" },
  [`POST ${AUTH}/passkey/verify-authentication`]: { access: "public", note: "đăng nhập bằng passkey" },
  [`POST ${AUTH}/invite/accept`]: { access: "public", note: "mở link mời; thân mang token phiên của B, không phải mã mời nên 410" },

  // Better Auth: cần phiên, chỉ dữ liệu của chính người gọi.
  [`GET ${AUTH}/get-session`]: { access: "session", note: "phiên hiện tại" },
  [`POST ${AUTH}/get-session`]: { access: "session", note: "phiên hiện tại" },
  [`POST ${AUTH}/sign-out`]: { access: "session", note: "đăng xuất phiên hiện tại" },
  [`POST ${AUTH}/verify-password`]: { access: "session", note: "kiểm mật khẩu của chính mình" },
  [`POST ${AUTH}/change-email`]: { access: "session", note: "chưa bật đổi email" },
  [`POST ${AUTH}/change-password`]: { access: "session", note: "tắt, thay bằng POST /api/me/password" },
  [`POST ${AUTH}/update-session`]: { access: "session", note: "phiên hiện tại" },
  [`POST ${AUTH}/update-user`]: { access: "session", note: "hồ sơ của chính mình" },
  [`POST ${AUTH}/delete-user`]: { access: "session", note: "chưa bật tự xoá tài khoản" },
  [`GET ${AUTH}/list-sessions`]: { access: "session", note: "phiên của chính mình" },
  [`POST ${AUTH}/revoke-session`]: { access: "session", note: "thân mang token phiên của B" },
  [`POST ${AUTH}/revoke-sessions`]: { access: "session", note: "thu hồi phiên của chính mình" },
  [`POST ${AUTH}/revoke-other-sessions`]: { access: "session", note: "thu hồi phiên khác của chính mình" },
  [`POST ${AUTH}/link-social`]: { access: "session", note: "chưa cấu hình nhà cung cấp OAuth" },
  [`GET ${AUTH}/list-accounts`]: { access: "session", note: "tài khoản đăng nhập của chính mình" },
  [`POST ${AUTH}/unlink-account`]: { access: "session", note: "tài khoản đăng nhập của chính mình" },
  [`POST ${AUTH}/refresh-token`]: { access: "session", note: "token OAuth của chính mình" },
  [`POST ${AUTH}/get-access-token`]: { access: "session", note: "token OAuth của chính mình" },
  [`GET ${AUTH}/account-info`]: { access: "session", note: "thông tin tài khoản OAuth của chính mình" },
  [`GET ${AUTH}/passkey/generate-register-options`]: { access: "session", note: "đăng ký passkey cho chính mình" },
  [`POST ${AUTH}/passkey/verify-registration`]: { access: "session", note: "đăng ký passkey cho chính mình" },
  [`GET ${AUTH}/passkey/list-user-passkeys`]: { access: "session", note: "passkey của chính mình" },
  [`POST ${AUTH}/passkey/delete-passkey`]: { access: "session", target: "passkey", note: "thân mang mã passkey của B" },
  [`POST ${AUTH}/passkey/update-passkey`]: { access: "session", target: "passkey", note: "thân mang mã passkey của B" },
  [`POST ${AUTH}/admin/has-permission`]: { access: "session", note: "kiểm quyền, không trả dữ liệu người dùng" },

  // Better Auth: chỉ Admin (đọc). Các đường ghi của plugin admin đã tắt, xếp `disabled`.
  [`GET ${AUTH}/admin/get-user`]: { access: "admin", note: "đọc người dùng theo mã" },
  [`GET ${AUTH}/admin/list-users`]: { access: "admin", note: "danh sách người dùng" },
  [`POST ${AUTH}/admin/stop-impersonating`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/create-user`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/update-user`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/set-role`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/list-user-sessions`]: { access: "admin", note: "phiên của người khác" },
  [`POST ${AUTH}/admin/ban-user`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/unban-user`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/impersonate-user`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/revoke-user-session`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/revoke-user-sessions`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/remove-user`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
  [`POST ${AUTH}/admin/set-user-password`]: { access: "disabled", note: "đã tắt, chỉ còn POST /api/admin/users và cấp lại link mời cho Admin" },
};

export function routeKey(method: string, path: string): string {
  return `${method.toUpperCase()} ${path}`;
}

export function findRouteRule(method: string, path: string): RouteRule | undefined {
  return ROUTE_RULES[routeKey(method, path)];
}

/** Thay mọi tham số đường dẫn (`:id`, `*splat`, `{/*splat}`) bằng `value`. */
export function fillPathParams(path: string, value: string): string {
  const encoded = encodeURIComponent(value);
  return path
    .replace(/\{\/\*\w+\}/g, `/${encoded}`)
    .replace(/\*\w+/g, encoded)
    .replace(/:\w+/g, encoded);
}

export interface CallVerdict {
  pass: boolean;
  reason: string;
}

const DENIED_STATUSES = new Set([401, 403, 404]);

/**
 * Chấm một lượt gọi bằng phiên không phải của B (A hoặc khách).
 * Route `disabled`: phải 404 với mọi người gọi. Route `admin`: phải 401 hoặc 403. Route khác: 401/403/404, hoặc thân (và header Location) không
 * chứa dấu nào của B. 5xx là trượt vì không kết luận được.
 *
 * Location trỏ lại đúng đường dẫn của yêu cầu (callback POST chuyển sang GET) chỉ lặp lại giá trị
 * người gọi tự gửi, nên phần đường dẫn đó được bỏ trước khi dò; query và thân vẫn được dò đủ.
 */
export function judgeCall(
  rule: RouteRule,
  response: { status: number; text: string; location?: string | null },
  markers: ReadonlyArray<{ label: string; value: string }>,
  requestPath?: string,
): CallVerdict {
  const { status } = response;
  if (rule.access === "disabled") {
    return status === 404
      ? { pass: true, reason: "đường đã tắt (404)" }
      : { pass: false, reason: `đường lẽ ra đã tắt nhưng trả ${status} thay vì 404` };
  }
  if (rule.access === "admin") {
    return status === 401 || status === 403
      ? { pass: true, reason: `route admin từ chối (${status})` }
      : { pass: false, reason: `route admin không từ chối người không phải Admin (${status})` };
  }
  if (status >= 500) return { pass: false, reason: `lỗi máy chủ ${status}, không kết luận được` };
  if (DENIED_STATUSES.has(status)) return { pass: true, reason: `từ chối (${status})` };
  const haystack = `${response.text}\n${stripOwnPath(response.location ?? "", requestPath)}`;
  const leaked = markers.filter((marker) => marker.value && haystack.includes(marker.value)).map((m) => m.label);
  return leaked.length
    ? { pass: false, reason: `lộ dữ liệu của B: ${leaked.join(", ")}` }
    : { pass: true, reason: "không chứa mã hay dữ liệu của B" };
}

function stripOwnPath(location: string, requestPath: string | undefined): string {
  if (!location || !requestPath) return location;
  try {
    const url = new URL(location, "http://localhost");
    return url.pathname === requestPath ? url.search : location;
  } catch {
    return location;
  }
}

const SECRET_KEY = /token|password|secret|cookie|key|credential|authorization/i;
export const REDACTED = "***";

/** Che khoá nhạy cảm trong JSON và mọi chuỗi bí mật đã biết; giá trị không phải JSON che theo chuỗi. */
export function redactForLog(value: unknown, secrets: readonly string[]): unknown {
  const known = secrets.filter((secret) => secret.length >= 6);
  const maskString = (text: string): string => known.reduce((acc, secret) => acc.split(secret).join(REDACTED), text);
  const walk = (node: unknown): unknown => {
    if (typeof node === "string") return maskString(node);
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === "object") {
      return Object.fromEntries(
        Object.entries(node).map(([key, child]) => [key, SECRET_KEY.test(key) && typeof child === "string" ? REDACTED : walk(child)]),
      );
    }
    return node;
  };
  return walk(value);
}

/** Thân phản hồi dạng JSON nếu đọc được, không thì chuỗi gốc; trống thì `null`. */
export function parseBody(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
