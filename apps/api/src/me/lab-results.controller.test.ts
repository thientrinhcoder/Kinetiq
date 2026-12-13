import { describe, it } from "vitest";

describe("GET /api/me/lab-results", () => {
  it.todo("Nguyễn Minh Anh có hai lần khám (05/12/2026 và 03/06/2026) thì trả 200 { results } với lần 05/12 trước");
  it.todo("chưa có kết quả nào thì 200 { results: [] }");
  it.todo("HbA1c 6,1 % có refHigh 5,7 thì outOfRange true; không có khoảng tham chiếu số thì outOfRange null");
  it.todo("biên: người A gọi khi người B đã có kết quả thì A nhận danh sách của A, không có dòng hay nơi khám nào của B");
  it.todo("lỗi: không cookie, không bearer thì 401 UNAUTHENTICATED; đang dùng mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED");
});

describe("POST /api/me/lab-results", () => {
  it.todo("gửi 4 dòng mỡ máu của lần khám 05/12/2026 thì 201 { results } 4 dòng với id, source, outOfRange và đúng một giao dịch");
  it.todo("biên: 40 dòng được nhận; chỉ số other có tên \"Vitamin D\" và đơn vị trống được nhận");
  it.todo("thân mang userId của người B thì bị bỏ, dòng lưu cho người gọi");
  it.todo("lỗi: 41 dòng hoặc 0 dòng thì 400 VALIDATION_FAILED với path items");
  it.todo("lỗi: dòng thứ 2 có đơn vị \"mg\" cho LDL-C thì 400, details[0] path items.1.unit \"Dòng 2: Đơn vị phải là một trong: mmol/L, mg/dL\" và không dòng nào được lưu");
  it.todo("lỗi: measuredOn \"05/12/2026\", source \"scan\", value là chuỗi \"6.1\" đều 400 với câu tiếng Việt theo trường");
  it.todo("lỗi: thân rỗng hoặc không phải đối tượng thì 400, không lộ câu tiếng Anh của Zod");
});

describe("PATCH /api/me/lab-results/:id", () => {
  it.todo("gửi { value: 5.9 } thì 200 trả dòng với value 5.9 và outOfRange tính lại; trường khác và source giữ nguyên");
  it.todo("gửi { refLow: null, refHigh: null } thì outOfRange null");
  it.todo("thân có source \"photo\" thì bị bỏ; thân chỉ có source thì 400 \"Cần ít nhất một trường để cập nhật\"");
  it.todo("lỗi: đổi analyte sang other khi dòng chưa có tên thì 400 path name; đổi unit không thuộc chỉ số thì 400 path unit");
  it.todo("lỗi: mã dòng của người B hoặc mã không tồn tại hoặc không phải UUID thì 404 NOT_FOUND và dòng của B không đổi");
  it.todo("lỗi: không có phiên thì 401; mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED");
});

describe("DELETE /api/me/lab-results/:id", () => {
  it.todo("xoá dòng của mình thì 204 không thân; GET sau đó không còn dòng đó");
  it.todo("xoá lần thứ hai cùng mã thì 404");
  it.todo("lỗi: mã dòng của người B thì 404 và dòng của B còn nguyên; Admin xoá dòng của thành viên cũng 404");
  it.todo("lỗi: không có phiên thì 401");
});
