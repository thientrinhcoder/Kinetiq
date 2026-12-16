import { describe, expect, it } from "vitest";
import { ApiException } from "../common/api-exception.js";
import { PROFILE_EMPTY_BODY_MESSAGE, PROFILE_WEIGHT_MOVED_MESSAGE, profileFieldMessages, ProfileBodyPipe } from "./profile-body.pipe.js";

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
  it.todo("lỗi: mỗi trường sai nhận câu tiếng Việt trong profileFieldMessages, không lộ câu tiếng Anh của Zod");
  it.todo("lỗi: thân rỗng nhận PROFILE_EMPTY_BODY_MESSAGE với path chuỗi rỗng");
  it.todo("lỗi: thân không phải đối tượng nhận PROFILE_NOT_OBJECT_MESSAGE với path chuỗi rỗng");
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
    expect(detailsOf({ heightCm: 99.9 })).toEqual([{ path: "heightCm", message: profileFieldMessages().heightCm }]);
    expect(detailsOf({ heightCm: "172" })).toEqual([{ path: "heightCm", message: profileFieldMessages().heightCm }]);
  });
  it("từ chối tình trạng hút thuốc ngoài danh sách", () => {
    expect(detailsOf({ smokingStatus: "quit" })).toEqual([{ path: "smokingStatus", message: profileFieldMessages().smokingStatus }]);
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
  it("thân rỗng nhận câu liệt kê đủ chín trường", () => {
    expect(detailsOf({})).toEqual([{ path: "", message: PROFILE_EMPTY_BODY_MESSAGE }]);
    for (const field of [
      "birthYear",
      "sex",
      "sleepNeedBaseMin",
      "heightCm",
      "smokingStatus",
      "smokingQuitYear",
      "weeklyIntensityGoalMin",
      "trainingGoal",
      "morningTime",
    ]) {
      expect(PROFILE_EMPTY_BODY_MESSAGE).toContain(field);
    }
    expect(PROFILE_EMPTY_BODY_MESSAGE).not.toContain("weightKg");
  });
  it("thân còn weightKg (bản cũ) trả 400 chỉ chỗ nhập lần khám, kể cả khi có trường hợp lệ khác", () => {
    expect(detailsOf({ weightKg: 68.5, heightCm: 172 })).toEqual([{ path: "weightKg", message: PROFILE_WEIGHT_MOVED_MESSAGE }]);
  });
});

describe("ProfileBodyPipe: mục tiêu phút cường độ, mục tiêu thể lực và giờ buổi sáng", () => {
  const pipe = new ProfileBodyPipe();
  const messages = profileFieldMessages();

  it("nhận ba trường hợp lệ cùng lúc và null để bỏ mục tiêu phút đã đặt", () => {
    expect(pipe.transform({ weeklyIntensityGoalMin: 180, trainingGoal: "biohack", morningTime: "06:25" })).toEqual({
      weeklyIntensityGoalMin: 180,
      trainingGoal: "biohack",
      morningTime: "06:25",
    });
    expect(pipe.transform({ weeklyIntensityGoalMin: null })).toEqual({ weeklyIntensityGoalMin: null });
  });
  it("biên: mục tiêu phút 30 và 1.500 được nhận", () => {
    expect(pipe.transform({ weeklyIntensityGoalMin: 30 })).toEqual({ weeklyIntensityGoalMin: 30 });
    expect(pipe.transform({ weeklyIntensityGoalMin: 1500 })).toEqual({ weeklyIntensityGoalMin: 1500 });
  });
  it("lỗi: mục tiêu phút 29, 1.501, số lẻ hay chuỗi nhận câu tiếng Việt của trường", () => {
    expect(messages.weeklyIntensityGoalMin).toBe("Mục tiêu phút cường độ phải là số nguyên từ 30 đến 1.500 phút mỗi tuần.");
    for (const bad of [29, 1501, 150.5, "150"]) {
      expect(detailsOf({ weeklyIntensityGoalMin: bad })).toEqual([{ path: "weeklyIntensityGoalMin", message: messages.weeklyIntensityGoalMin }]);
    }
  });
  it("lỗi: mục tiêu thể lực ngoài danh sách", () => {
    expect(detailsOf({ trainingGoal: "giam_can" })).toEqual([
      { path: "trainingGoal", message: "Hãy chọn Duy trì, Tăng cường hoặc Biohacking." },
    ]);
  });
  it("lỗi: giờ buổi sáng sai dạng 6:25, 24:00 hay 06:25:00", () => {
    for (const bad of ["6:25", "24:00", "06:25:00"]) {
      expect(detailsOf({ morningTime: bad })).toEqual([{ path: "morningTime", message: messages.morningTime }]);
    }
  });
  it("biên: nhiều trường sai cùng lúc thì mỗi trường một mục", () => {
    expect(detailsOf({ weeklyIntensityGoalMin: 10, morningTime: "25:00" }).map((d) => d.path)).toEqual([
      "weeklyIntensityGoalMin",
      "morningTime",
    ]);
  });
});
