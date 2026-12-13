import { describe, it } from "vitest";

describe("findRouteRule", () => {
  it.todo("GET /api/me, POST /api/me/password, POST /api/sync được phân loại session");
  it.todo("POST /api/admin/users/:id/invite và các đường đọc /api/auth/admin/get-user, list-users, list-user-sessions được phân loại admin");
  it.todo("mọi đường ghi của plugin admin trong DISABLED_ADMIN_PLUGIN_PATHS (create-user, set-role, ban-user, stop-impersonating, ...) được phân loại disabled");
  it.todo("GET /api/admin/users và POST /api/admin/users được phân loại admin: member nhận 403, khách nhận 401");
  it.todo("GET /api/health được phân loại public");
  it.todo("GET, PUT, DELETE /api/sources/garmin và POST /api/sources/garmin/check được phân loại session");
  it.todo("endpoint Better Auth nhiều method (GET và POST /api/auth/get-session) tra quy tắc theo từng method");
  it.todo("lỗi: route mới GET /api/sleeps chưa có trong bảng thì trả undefined (báo \"chưa phân loại\")");
  it.todo("lỗi: cùng đường dẫn nhưng method khác (DELETE /api/me) không khớp quy tắc của GET /api/me");
});

describe("fillPathParams", () => {
  it.todo("thay :id và :userId bằng mã của B");
  it.todo("thay tham số đuôi *splat và {/*splat} bằng mã của B");
  it.todo("biên: đường dẫn không có tham số giữ nguyên");
  it.todo("biên: mã có ký tự đặc biệt được encodeURIComponent");
});

describe("judgeCall", () => {
  it.todo("route admin: A (member) nhận 403 thì đạt; nhận 200 thì trượt kể cả thân rỗng");
  it.todo("route disabled: A và khách nhận 404 thì đạt");
  it.todo("lỗi: route disabled nhận 401, 403 hoặc 200 thì trượt vì đường còn sống sau lớp phân quyền");
  it.todo("biên: route disabled nhận 404 vẫn bị lượt trượt nếu làm đổi trạng thái của B");
  it.todo("route session: 401, 403, 404 thì đạt");
  it.todo("route session: 200 thân { user: { id: <A> } } không chứa mã, email, tên, mã dòng hay dấu dữ liệu của B thì đạt");
  it.todo("route session: 200 thân chứa mã của B hoặc tên \"Nguyễn Minh Anh\" thì trượt, lý do nêu dấu bị lộ");
  it.todo("biên: header Location chứa mã của B trong query cũng tính là lộ");
  it.todo("biên: Location chỉ lặp lại đường dẫn của chính yêu cầu (POST /api/auth/callback/<B> chuyển sang GET) không tính là lộ");
  it.todo("lỗi: 5xx thì trượt vì không kết luận được");
});

describe("redactForLog", () => {
  it.todo("khoá token, password, newPassword, temporaryPassword, secret, cookie, *key trong thân bị thay bằng ***");
  it.todo("chuỗi bí mật đã biết (bearer của A, mật khẩu thử) xuất hiện ở bất kỳ đâu bị thay bằng ***");
  it.todo("biên: thân không phải JSON được che theo chuỗi, không ném lỗi");
});

describe("ROUTE_RULES: đồng bộ", () => {
  it.todo("POST /api/sync, GET /api/sync/status, GET /api/sync/:runId đều là session");
  it.todo("GET /api/sync/:runId có target syncRun: đường dẫn mang mã dòng sync_runs của B, A phải nhận 404");
  it.todo("lỗi: phản hồi cho A chứa mã lần đồng bộ của B thì trượt");
});

describe("quy tắc GET /api/scores/:date", () => {
  it.todo("được phân loại session với target scoreDate");
  it.todo("A gọi /api/scores/2026-12-07 (ngày B có điểm) nhận 200 learning của A: đạt vì thân không chứa điểm Hồi phục riêng hay tên buổi tập mang dấu của B");
  it.todo("lỗi: thân trả cho A chứa tên 'Chạy bộ Hồ Tây <dấu>' của B thì trượt, lý do 'dấu dữ liệu của lượt chạy'");
});

describe("quy tắc route Chỉ số và hoạt động", () => {
  it.todo("GET /api/metrics/catalog là session, không target");
  it.todo("GET /api/metrics/:screen có target metricScreen; GET /api/metrics/trend có target trend");
  it.todo("GET /api/activities/:id có target activity và phải 404 khi A gọi mã của B");
});

describe("quy tắc /api/me/lab-results", () => {
  it.todo("GET, POST, PATCH /:id, DELETE /:id đều được phân loại session; GET, PATCH, DELETE có target labResult");
  it.todo("A gọi GET /api/me/lab-results nhận { results: [] } của A: đạt vì thân không chứa nơi khám mang dấu hay mã dòng xét nghiệm của B");
  it.todo("PATCH và DELETE /api/me/lab-results/<mã dòng của B> từ A nhận 404 và dấu băm bảng lab_results của B không đổi");
  it.todo("lỗi: phản hồi cho A chứa 'Bệnh viện Đa khoa Hà Đông <dấu>' của B thì trượt, lý do 'dấu dữ liệu của lượt chạy'");
  it.todo("biên: khách không phiên gọi bốn route nhận 401");
});
