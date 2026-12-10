import { describe, it } from "vitest";

describe("ProfileService", () => {
  it.todo("get đọc qua UserContextService.run với phiên người gọi và lọc theo user_id của phiên");
  it.todo("get trả DEFAULT_PROFILE khi không có dòng, không ghi gì vào DB");
  it.todo("update chưa có dòng thì insert với mặc định cho trường không gửi");
  it.todo("update đã có dòng thì chỉ set trường có trong thân và updated_at");
  it.todo("biên: hai yêu cầu PUT đồng thời của cùng người không lỗi khoá chính, kết quả cuối là một dòng");
  it.todo("lỗi: RLS chặn ghi (ngữ cảnh không khớp user_id) thì lỗi lan ra thành 500, không nuốt lỗi");
  it.todo("lỗi: CHECK profiles_sleep_need_base_min_check từ chối (23514) thì không trả hồ sơ nửa vời");
});
