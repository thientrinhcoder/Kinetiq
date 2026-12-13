import { describe, expect, it } from "vitest";
import { ApiException } from "../common/api-exception.js";
import { PROFILE_EMPTY_BODY_MESSAGE, PROFILE_FIELD_MESSAGES, ProfileBodyPipe } from "./profile-body.pipe.js";

function detailsOf(body: unknown): Array<{ path: string; message: string }> {
  try {
    new ProfileBodyPipe().transform(body);
  } catch (error) {
    if (error instanceof ApiException) {
      const payload = error.getResponse() as { error: { details?: Array<{ path: string; message: string }> } };
      return payload.error.details ?? [];
    }
    throw error;
  }
  throw new Error("pipe lẽ ra phải từ chối thân này");
}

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

describe("ProfileBodyPipe: chiều cao và hút thuốc", () => {
  const pipe = new ProfileBodyPipe();

  it("nhận thân đã bỏ thuốc năm 2019 kèm chiều cao 172", () => {
    expect(pipe.transform({ heightCm: 172, smokingStatus: "former", smokingQuitYear: 2019 })).toEqual({
      heightCm: 172,
      smokingStatus: "former",
      smokingQuitYear: 2019,
    });
  });
  it("nhận hai biên 100 và 230 cm và null để xoá", () => {
    expect(pipe.transform({ heightCm: 100 })).toEqual({ heightCm: 100 });
    expect(pipe.transform({ heightCm: 230 })).toEqual({ heightCm: 230 });
    expect(pipe.transform({ heightCm: null })).toEqual({ heightCm: null });
  });
  it("từ chối chiều cao ngoài khoảng bằng câu tiếng Việt của trường", () => {
    expect(detailsOf({ heightCm: 99.9 })).toEqual([{ path: "heightCm", message: PROFILE_FIELD_MESSAGES.heightCm }]);
    expect(detailsOf({ heightCm: "172" })).toEqual([{ path: "heightCm", message: PROFILE_FIELD_MESSAGES.heightCm }]);
  });
  it("từ chối tình trạng hút thuốc ngoài danh sách", () => {
    expect(detailsOf({ smokingStatus: "quit" })).toEqual([{ path: "smokingStatus", message: PROFILE_FIELD_MESSAGES.smokingStatus }]);
  });
  it("từ chối năm bỏ thuốc đi cùng trạng thái khác former bằng câu của hợp đồng", () => {
    expect(detailsOf({ smokingStatus: "never", smokingQuitYear: 2019 })).toEqual([
      { path: "smokingQuitYear", message: "Năm bỏ thuốc chỉ dùng khi đã bỏ thuốc" },
    ]);
  });
  it("từ chối năm bỏ thuốc trước năm sinh trong cùng thân", () => {
    expect(detailsOf({ birthYear: 1988, smokingStatus: "former", smokingQuitYear: 1980 })).toEqual([
      { path: "smokingQuitYear", message: "Năm bỏ thuốc không được trước năm sinh" },
    ]);
  });
  it("năm bỏ thuốc ở tương lai nhận câu về năm bỏ thuốc, không phải câu về năm sinh", () => {
    expect(detailsOf({ smokingQuitYear: 2999 })).toEqual([{ path: "smokingQuitYear", message: "Năm bỏ thuốc không được ở tương lai" }]);
  });
  it("thân chỉ có smokingQuitYear qua pipe; API kiểm tiếp trên hồ sơ sau khi gộp", () => {
    expect(pipe.transform({ smokingQuitYear: 2019 })).toEqual({ smokingQuitYear: 2019 });
  });
  it("thân rỗng nhận câu liệt kê đủ bảy trường", () => {
    expect(detailsOf({})).toEqual([{ path: "", message: PROFILE_EMPTY_BODY_MESSAGE }]);
    for (const field of ["birthYear", "sex", "sleepNeedBaseMin", "weightKg", "heightCm", "smokingStatus", "smokingQuitYear"]) {
      expect(PROFILE_EMPTY_BODY_MESSAGE).toContain(field);
    }
  });
});
