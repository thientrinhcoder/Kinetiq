import { describe, it } from "vitest";

describe("isolation:check — tham số và cổng", () => {
  it.todo("không tham số: chạy trên cổng KINETIQ_ISOLATION_PORT, thiếu thì KINETIQ_API_PORT (4511 ở worktree api-iso)");
  it.todo("--out evidence/16 và --out=evidence/16 đều ghi JSON từng lượt gọi vào thư mục đó, tự tạo thư mục");
  it.todo("lỗi: tham số lạ hoặc --out thiếu giá trị thì thoát mã 2 kèm cách dùng");
  it.todo("lỗi: cổng đang có tiến trình nghe thì dừng trước khi dựng app, gợi ý lsof -i :<cổng>, thoát khác 0");
});

describe("isolation:check — dựng dữ liệu", () => {
  it.todo("tạo C admin qua API server của Better Auth, A và B member qua POST /api/admin/users bằng bearer của C");
  it.todo("thành viên A và B vào bằng link mời qua POST /api/auth/invite/accept và được gắn passkey giả, nên không bị chặn PASSKEY_REQUIRED khi bị chấm");
  it.todo("A tự thu hồi phiên giữa chừng thì C cấp link mới và A vào lại, các lượt sau vẫn chấm bằng phiên sống");
  it.todo("lỗi: POST /api/admin/users không trả 201 kèm invite.url hoặc mở link không trả 200 thì dừng với thông báo nêu mã trạng thái");
  it.todo("chèn một dòng của B vào đủ 20 bảng cá nhân (kể cả profiles, source_hr_profiles, lab_results, lab_extract_usage) bằng withUserContext của B, kèm dấu dữ liệu riêng của lượt chạy");
  it.todo("biên: chạy lại liên tiếp không lỗi trùng email vì email ngẫu nhiên và tài khoản thử cũ được dọn trước");
  it.todo("mật khẩu thử sinh ngẫu nhiên, không xuất hiện trong stdout hay tệp JSON");
});

describe("isolation:check — liệt kê và gọi route", () => {
  it.todo("liệt kê route từ router Express của app Nest; /api/auth/*splat được mở rộng thành từng endpoint của Better Auth");
  it.todo("mỗi route được gọi hai lần: bearer của A và không phiên, tham số đường dẫn thay bằng mã của B");
  it.todo("thân yêu cầu nhắm vào B (id, userId, email, token phiên của B, mật khẩu mới, role admin)");
  it.todo("sau mỗi lượt gọi so trạng thái B (user, mật khẩu băm, passkey, phiên, 20 bảng) với trước đó; đổi thì lượt đó trượt");
  it.todo("A bị thu hồi phiên bởi route của chính A (sign-out, revoke-sessions) thì đăng nhập lại trước lượt kế tiếp");
  it.todo("lỗi: A bị nâng thành admin sau một lượt gọi thì lượt đó trượt");
  it.todo("GET /api/sources/garmin của A trả not_connected, không chứa giờ kiểm tra hay trạng thái needs_reauth của B");
  it.todo("DELETE /api/sources/garmin của A trả 204 mà dòng source_connections của B còn nguyên (dấu băm 20 bảng không đổi)");
  it.todo("PUT /api/sources/garmin với thân nhắm vào B (không có apiKey) trả 400, không tạo hay sửa kết nối của B");
  it.todo("POST /api/sources/garmin/check của A (chưa kết nối) trả 404, không gọi nguồn bằng key của B");
  it.todo("khách gọi bốn route /api/sources/garmin nhận 401");
});

describe("isolation:check — ca tầng DB qua tiến trình API", () => {
  it.todo("UserContextService với phiên A đọc sleeps và 8 bảng còn lại nhận 0 dòng của B");
  it.todo("đối chứng: UserContextService với phiên B thấy đúng 1 dòng mỗi bảng, chứng minh dữ liệu B có thật");
});

describe("isolation:check — kết quả và dọn dẹp", () => {
  it.todo("mọi lượt đạt thì in bảng kết quả, dòng tổng kết và thoát mã 0");
  it.todo("lỗi: có lượt trượt thì thoát mã 1, bảng ghi TRƯỢT kèm lý do");
  it.todo("lỗi: có route chưa phân loại thì ghi \"chưa phân loại\" và thoát mã 1");
  it.todo("luôn xoá A, B, C (cascade dữ liệu 20 bảng) và đóng app kể cả khi lượt chạy lỗi giữa chừng");
});

describe("isolation:check: hồ sơ", () => {
  it.todo("B có dòng profiles { birthYear: 1987, sex: \"female\", sleepNeedBaseMin: 495 }; GET /api/me/profile của A trả hồ sơ mặc định của A");
  it.todo("PUT /api/me/profile của A với thân mang userId của B trả 400 và dấu băm profiles của B không đổi");
  it.todo("ca tầng DB: UserContextService.run(phiên A) đếm 0 dòng profiles của B, đối chứng bằng phiên B đếm 1");
});

describe("isolation:check: hồ sơ nhịp tim nguồn", () => {
  it.todo("B có dòng source_hr_profiles (HRmax 186, năm mốc vùng); không route nào của A trả HRmax hay mốc vùng của B");
  it.todo("ca tầng DB: UserContextService.run(phiên A) đếm 0 dòng source_hr_profiles của B, phiên B đếm 1");
});

describe("isolation:check: màn Chỉ số, xu hướng và hoạt động", () => {
  it.todo("route metricScreen sinh sáu yêu cầu, mỗi màn một, với query date là ngày B có dữ liệu");
  it.todo("A gọi xu hướng hrv.night_avg 7 ngày kết thúc ở ngày B có số: thân không chứa dấu dữ liệu của B");
  it.todo("A gọi /api/activities/act-<dấu> của B nhận 404; khách nhận 401");
});

describe("isolation:check: bảng của trợ lý AI", () => {
  it.todo("admin C đọc sáu bảng ai_* của B qua UserContextService thấy 0 dòng, B tự thấy ít nhất một dòng");
  it.todo("đối chứng: admin C vẫn thấy đủ dòng của B ở các bảng cá nhân còn lại");
  it.todo("policy SELECT của một bảng ai_* bị nới cho admin thì lệnh báo TRƯỢT và thoát mã 1");
});
