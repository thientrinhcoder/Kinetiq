import { describe, it } from "vitest";

describe("GET /api/me/profile", () => {
  it.todo("Trần Thị Lan chưa lưu hồ sơ thì trả 200 { birthYear: null, sex: \"unspecified\", sleepNeedBaseMin: null }, không tạo dòng profiles");
  it.todo("Nguyễn Minh Anh đã lưu { birthYear: 1988, sex: \"male\", sleepNeedBaseMin: 480 } thì trả đúng ba trường đó, không có userId hay createdAt");
  it.todo("gọi bằng Authorization: Bearer <token từ set-auth-token> cho cùng kết quả như cookie phiên");
  it.todo("biên: Admin (chủ gia đình) gọi thì nhận hồ sơ của chính Admin, không nhận hồ sơ thành viên dù RLS cho Admin đọc mọi dòng");
  it.todo("biên: người A gọi khi người B đã có hồ sơ thì A vẫn nhận hồ sơ mặc định của A, không có giá trị nào của B");
  it.todo("lỗi: không cookie, không bearer thì 401 UNAUTHENTICATED \"Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.\"");
  it.todo("lỗi: tài khoản cũ đang dùng mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED; thành viên chưa có passkey thì 403 PASSKEY_REQUIRED");
  it.todo("lỗi: dòng profiles có sex ngoài danh sách (sửa tay trong DB) thì 500 INTERNAL, không trả dữ liệu lệch hợp đồng");
});

describe("PUT /api/me/profile", () => {
  it.todo("chưa có dòng, gửi { birthYear: 1990 } thì 200 { birthYear: 1990, sex: \"unspecified\", sleepNeedBaseMin: null } và tạo đúng một dòng profiles");
  it.todo("đã có { birthYear: 1990, sex: \"female\", sleepNeedBaseMin: 450 }, gửi { sleepNeedBaseMin: 510 } thì chỉ đổi nền ngủ, giữ năm sinh và giới tính");
  it.todo("gửi { birthYear: null } thì xoá năm sinh, trả birthYear null; trường không gửi giữ nguyên");
  it.todo("PUT thành công xếp đúng một job recompute-scores { userId, dates } với 28 ngày kết thúc hôm nay giờ Việt Nam trong pgboss.job");
  it.todo("gửi lại cùng thân hai lần cho cùng kết quả (upsert, không lỗi khoá chính) và updated_at tăng");
  it.todo("trường lạ (userId của người B, role \"admin\") bị bỏ; nếu còn trường hợp lệ thì chỉ cập nhật hồ sơ của người gọi");
  it.todo("biên: birthYear 1900 và năm hiện tại (2026) được nhận; sleepNeedBaseMin 390 và 570 được nhận");
  it.todo("biên: Admin gửi PUT chỉ ghi hồ sơ của chính Admin, dòng của thành viên giữ nguyên");
  it.todo("lỗi: birthYear 1899 hoặc 2027 thì 400 VALIDATION_FAILED, details[0] { path: \"birthYear\", message: \"Năm sinh phải là số nguyên từ 1900 đến năm hiện tại, hoặc null để xoá.\" }");
  it.todo("lỗi: birthYear 1990.5 hoặc \"1990\" (chuỗi) thì 400 VALIDATION_FAILED với path birthYear");
  it.todo("lỗi: sex \"nam\" thì 400 VALIDATION_FAILED \"Giới tính chỉ nhận male, female hoặc unspecified.\"");
  it.todo("lỗi: sleepNeedBaseMin 389 hoặc 571 thì 400 VALIDATION_FAILED với câu nhắc 390 đến 570 phút");
  it.todo("lỗi: thân {} hoặc chỉ có trường lạ thì 400 VALIDATION_FAILED \"Cần gửi ít nhất một trường: birthYear, sex hoặc sleepNeedBaseMin.\"");
  it.todo("lỗi: thân là mảng [] hoặc null thì 400 VALIDATION_FAILED \"Thân yêu cầu phải là một đối tượng JSON.\"");
  it.todo("lỗi: thân sai thì không có dòng nào bị tạo hay đổi trong profiles");
  it.todo("lỗi: không có phiên thì 401 UNAUTHENTICATED; đang dùng mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED");
});

describe("cân nặng trong hồ sơ", () => {
  it.todo("Nguyễn Minh Anh gửi PUT { weightKg: 68.5 } thì 200 trả weightKg 68.5; GET sau đó trả đúng 68.5 và giữ nguyên các trường khác");
  it.todo("chưa có dòng hồ sơ thì GET trả weightKg null cùng ba trường mặc định");
  it.todo("biên: weightKg 30 và 250 được nhận và lưu nguyên");
  it.todo("gửi { weightKg: null } thì xoá cân nặng, trả weightKg null; các trường khác giữ nguyên");
  it.todo("đổi cân nặng xếp đúng một job recompute-scores { userId, dates } với 28 ngày kết thúc hôm nay giờ Asia/Saigon");
  it.todo("lỗi: weightKg 29.9 hoặc 250.1 thì 400 VALIDATION_FAILED, details[0] { path: \"weightKg\", message: câu nhắc 30 đến 250 kg }");
  it.todo("lỗi: weightKg \"68\" (chuỗi) hoặc true thì 400 VALIDATION_FAILED với path weightKg và không đổi dòng profiles");
});

describe("chiều cao và hút thuốc trong hồ sơ", () => {
  it.todo("Nguyễn Minh Anh gửi PUT { heightCm: 172, smokingStatus: \"former\", smokingQuitYear: 2019 } thì 200 trả đủ ba trường; GET sau đó trả đúng như vậy");
  it.todo("chưa có dòng hồ sơ thì GET trả heightCm null, smokingStatus \"unspecified\", smokingQuitYear null");
  it.todo("đổi riêng heightCm hoặc smokingStatus thì không xếp job recompute-scores nào trong pgboss.job");
  it.todo("đổi weightKg cùng heightCm trong một thân thì xếp đúng một job recompute-scores");
  it.todo("gửi { smokingStatus: \"current\" } khi đang \"former\" kèm năm bỏ thuốc 2019 thì 400 ở smokingQuitYear; gửi kèm { smokingQuitYear: null } thì 200");
  it.todo("biên: heightCm 100 và 230 được nhận; năm bỏ thuốc bằng năm sinh được nhận");
  it.todo("lỗi: thân chỉ có { smokingQuitYear: 2019 } khi hồ sơ đang \"never\" thì 400 VALIDATION_FAILED, details[0] path smokingQuitYear \"Năm bỏ thuốc chỉ dùng khi đã bỏ thuốc\"");
  it.todo("lỗi: { birthYear: 2020 } khi hồ sơ đang có smokingQuitYear 2019 thì 400 \"Năm bỏ thuốc không được trước năm sinh\" và dòng profiles giữ nguyên");
  it.todo("lỗi: heightCm 99.9, 230.1 hoặc \"172\" thì 400 với câu nhắc 100 đến 230 cm; smokingStatus \"quit\" thì 400 liệt kê bốn giá trị");
  it.todo("lỗi: dòng profiles bị sửa tay thành smoking_status ngoài danh sách thì DB từ chối bằng CHECK profiles_smoking_status_check");
});
