import { describe, it } from "vitest";

describe("ProfileBodyPipe", () => {
  it.todo("thân { sex: \"female\" } trả đúng { sex: \"female\" }, không thêm trường không gửi");
  it.todo("giữ null tường minh: { sleepNeedBaseMin: null } trả { sleepNeedBaseMin: null }");
  it.todo("bỏ trường lạ: { sex: \"male\", userId: \"<mã người B>\" } trả { sex: \"male\" }");
  it.todo("biên: nhiều trường sai cùng lúc thì details có một mục cho từng trường, theo thứ tự trường");
  it.todo("lỗi: mỗi trường sai nhận câu tiếng Việt trong PROFILE_FIELD_MESSAGES, không lộ câu tiếng Anh của Zod");
  it.todo("lỗi: thân rỗng nhận PROFILE_EMPTY_BODY_MESSAGE với path chuỗi rỗng");
  it.todo("lỗi: thân không phải đối tượng nhận PROFILE_NOT_OBJECT_MESSAGE với path chuỗi rỗng");
});

describe("ProfileBodyPipe: cân nặng", () => {
  it.todo("thân { weightKg: 72.4 } trả đúng { weightKg: 72.4 }");
  it.todo("giữ null tường minh: { weightKg: null } trả { weightKg: null }");
  it.todo("biên: 30 và 250 được nhận; 29.9 và 250.1 nhận PROFILE_FIELD_MESSAGES.weightKg với path weightKg");
  it.todo("lỗi: weightKg là chuỗi \"72\" nhận PROFILE_FIELD_MESSAGES.weightKg");
});
