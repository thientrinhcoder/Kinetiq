import { describe, it } from "vitest";

describe("ProfileService", () => {
  it.todo("get đọc qua UserContextService.run với phiên người gọi và lọc theo user_id của phiên");
  it.todo("get trả DEFAULT_PROFILE khi không có dòng, không ghi gì vào DB");
  it.todo("update chưa có dòng thì insert với mặc định cho trường không gửi");
  it.todo("update đã có dòng thì chỉ set trường có trong thân và updated_at");
  it.todo("biên: hai yêu cầu PUT đồng thời của cùng người không lỗi khoá chính, kết quả cuối là một dòng");
  it.todo("update thành công xếp một job recompute-scores { userId, dates } với 28 ngày liền nhau kết thúc hôm nay giờ Việt Nam");
  it.todo("biên: 23:30 UTC ngày 31/12/2026 (06:30 ngày 01/01/2027 giờ Việt Nam) lấy ngày kết thúc 2027-01-01");
  it.todo("lỗi: hàng đợi lỗi thì ném 503 SERVICE_UNAVAILABLE với thông báo tiếng Việt và ghi log lỗi");
  it.todo("lỗi: hàng đợi lỗi thì giao dịch rollback, dòng profiles giữ giá trị cũ (hoặc vẫn chưa có dòng)");
  it.todo("job được xếp trước khi giao dịch commit; commit lỗi sau đó chỉ để lại một job tính lại vô hại");
  it.todo("update lỗi (RLS, CHECK) thì không xếp job nào");
  it.todo("lỗi: RLS chặn ghi (ngữ cảnh không khớp user_id) thì lỗi lan ra thành 500, không nuốt lỗi");
  it.todo("lỗi: CHECK profiles_sleep_need_base_min_check từ chối (23514) thì không trả hồ sơ nửa vời");
});

describe("ProfileService: chiều cao và hút thuốc", () => {
  it.todo("DEFAULT_PROFILE có heightCm null, smokingStatus \"unspecified\", smokingQuitYear null");
  it.todo("update chỉ có heightCm hoặc smokingStatus thì không gọi RecomputeScoresQueueService.send");
  it.todo("update có một trong birthYear, sex, sleepNeedBaseMin, weightKg thì gọi send đúng một lần");
  it.todo("biên: thân { weightKg: null } vẫn tính là đổi đầu vào điểm và xếp job");
  it.todo("update gộp thân với dòng hiện có rồi kiểm lại: { smokingQuitYear: 2019 } khi dòng đang \"never\" ném 400 VALIDATION_FAILED trước khi ghi");
  it.todo("update chưa có dòng thì gộp với DEFAULT_PROFILE: { smokingStatus: \"former\", smokingQuitYear: 2019 } được nhận");
  it.todo("lỗi: kiểm sau khi gộp thất bại thì không insert và không xếp job");
});
