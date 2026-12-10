import { describe, it } from "vitest";

describe("createApiClient: gọi thành công", () => {
  it.todo("GET /api/health trả HealthResponse đã parse bằng HealthResponseSchema");
  it.todo("POST /api/sync gửi thân JSON, header Content-Type application/json và nhận SyncRun (202)");
  it.todo("luôn gửi credentials: include để kèm cookie phiên");
  it.todo("trình duyệt dùng đường dẫn tương đối /api/... cùng origin (baseUrl rỗng)");
  it.todo("trên server ghép KINETIQ_API_URL, mặc định http://localhost:3001, vào trước /api/...");
  it.todo("bỏ dấu / thừa ở cuối baseUrl, không sinh // trong URL");
  it.todo("searchParams được mã hoá vào query, bỏ qua khoá có giá trị undefined");
  it.todo("header tuỳ chỉnh từ tuỳ chọn client được gộp vào mọi yêu cầu");
});

describe("createApiClient: lỗi HTTP có kiểu", () => {
  it.todo("401 ném ApiClientError kind unauthorized và gọi onUnauthorized đúng một lần");
  it.todo("401 không có onUnauthorized vẫn ném lỗi, không ném lỗi phụ");
  it.todo("403 ném ApiClientError kind forbidden, không gọi onUnauthorized");
  it.todo("429 có Retry-After dạng số giây đặt retryAfterSec đúng số đó");
  it.todo("429 có Retry-After dạng ngày HTTP đổi thành số giây còn lại, làm tròn lên");
  it.todo("429 không có Retry-After để retryAfterSec undefined, thông điệp 'thử lại sau ít phút'");
  it.todo("429 có Retry-After rác (chữ, số âm) coi như không có");
  it.todo("429 có thân SyncCooldownError retryAfterSec 252 đặt retryAfterSec 252, ưu tiên thân hơn header Retry-After");
  it.todo("429 thân không có retryAfterSec hợp lệ thì dùng header Retry-After");
  it.todo("429 thân SyncCooldownError vẫn giữ code RATE_LIMITED và message của máy chủ");
  it.todo("thân lỗi đúng ApiErrorSchema thì giữ code, message và details của máy chủ");
  it.todo("thân lỗi không phải JSON hoặc lệch ApiErrorSchema vẫn phân loại theo mã HTTP");
  it.todo("500 ném kind http với thông điệp tiếng Việt chung");
  it.todo("400 VALIDATION_FAILED trả details theo trường để form hiển thị");
});

describe("createApiClient: lỗi mạng và lệch hợp đồng", () => {
  it.todo("fetch reject (mất mạng) ném kind network với thông điệp kiểm tra kết nối");
  it.todo("navigator.onLine false thì thông điệp nói đang ngoại tuyến");
  it.todo("AbortError từ signal được ném lại nguyên trạng, không bọc thành network");
  it.todo("phản hồi 200 nhưng JSON hỏng ném kind contract");
  it.todo("phản hồi 200 nhưng lệch schema ném kind contract kèm danh sách issue");
  it.todo("thân rỗng khi endpoint cần dữ liệu ném kind contract");
});
