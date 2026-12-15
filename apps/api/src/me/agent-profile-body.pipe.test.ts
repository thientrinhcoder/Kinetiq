import { describe, expect, it } from "vitest";
import { ApiException } from "../common/api-exception.js";
import { AGENT_PROFILE_NOTE_MESSAGE, AGENT_PROFILE_OTHER_NOTE_MESSAGE, AgentProfileBodyPipe } from "./agent-profile-body.pipe.js";

const valid = {
  hrMedication: "beta_blocker",
  conditions: ["hypertension"],
  injuries: [{ area: "knee", note: "đầu gối phải" }],
  pregnant: false,
};

function detailsOf(body: unknown): Array<{ path: string; message: string }> {
  try {
    new AgentProfileBodyPipe().transform(body);
  } catch (error) {
    if (error instanceof ApiException) {
      return (error.getResponse() as { error: { details?: Array<{ path: string; message: string }> } }).error.details ?? [];
    }
    throw error;
  }
  throw new Error("pipe lẽ ra phải từ chối thân này");
}

describe("AgentProfileBodyPipe", () => {
  it("nhận hồ sơ đủ bốn trường, cắt khoảng trắng hai đầu của ghi chú", () => {
    expect(new AgentProfileBodyPipe().transform({ ...valid, injuries: [{ area: "knee", note: "  đầu gối phải " }] })).toEqual(valid);
  });

  it("biên: ghi chú đúng 80 ký tự được nhận; 81 ký tự thì 400 với câu tiếng Việt", () => {
    expect(() => new AgentProfileBodyPipe().transform({ ...valid, injuries: [{ area: "ankle", note: "a".repeat(80) }] })).not.toThrow();
    expect(detailsOf({ ...valid, injuries: [{ area: "ankle", note: "a".repeat(81) }] })).toEqual([
      { path: "injuries.0.note", message: AGENT_PROFILE_NOTE_MESSAGE },
    ]);
  });

  it("lỗi: vùng khác thiếu ghi chú thì 400", () => {
    expect(detailsOf({ ...valid, injuries: [{ area: "other", note: null }] })).toEqual([
      { path: "injuries.0.note", message: AGENT_PROFILE_OTHER_NOTE_MESSAGE },
    ]);
  });

  it("lỗi: trường lạ (userId của người khác) hoặc thiếu trường thì 400", () => {
    expect(detailsOf({ ...valid, userId: "nguoi-b" }).length).toBeGreaterThan(0);
    expect(detailsOf({ hrMedication: "none" }).map((d) => d.path)).toEqual(["conditions", "injuries", "pregnant"]);
  });

  it.todo("thiếu trường injuries và pregnant: câu nói đúng Thiếu trường injuries (chấn thương), không nói giới hạn 10 chấn thương");
  it.todo("trường có mặt nhưng sai kiểu (injuries là chuỗi): vẫn dùng câu theo trường, không nói thiếu trường");

  it("lỗi: thuốc ngoài danh mục, bệnh nền trùng thì 400 với câu theo trường", () => {
    expect(detailsOf({ ...valid, hrMedication: "metoprolol" })[0]?.path).toBe("hrMedication");
    expect(detailsOf({ ...valid, conditions: ["diabetes", "diabetes"] })[0]?.path).toBe("conditions");
  });
});

describe("AgentProfileService", () => {
  it.todo("get chưa có dòng trả DEFAULT_AGENT_PROFILE với updatedAt null, không ghi gì");
  it.todo("PUT rồi GET thì khớp, updatedAt là thời điểm lưu");
  it.todo("lỗi: pregnant khi hồ sơ giới tính nam thì 400 path pregnant, không ghi dòng nào");
  it.todo("PUT xoá bản lời khuyên buổi sáng đã lưu của hôm nay và ngày mai (tin sáng 00:00–00:14 thuộc ngày mai) trong cùng giao dịch");
  it.todo("cách ly: người A không đọc hay ghi được hồ sơ của người B (isolation:check)");
});
