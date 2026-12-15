import { describe, expect, it } from "vitest";
import { PutAgentProfileRequestSchema, agentProfilePregnancyIssue } from "./agent-profile.js";

const body = { hrMedication: "none", conditions: [], injuries: [], pregnant: false };

describe("agent-profile: thân PUT", () => {
  it("injuries note 81 ký tự bị từ chối", () => {
    const at = (n: number) => ({ ...body, injuries: [{ area: "knee", note: "đ".repeat(n) }] });
    expect(PutAgentProfileRequestSchema.safeParse(at(80)).success).toBe(true);
    expect(PutAgentProfileRequestSchema.safeParse(at(81)).success).toBe(false);
  });
  it.todo("hồ sơ mặc định (none, [], [], false) được nhận");
  it.todo("beta_blocker, other_rate_control, unspecified đều được nhận; 'bisoprolol' bị từ chối");
  it.todo("conditions ['hypertension', 'diabetes'] được nhận; 'flu' bị từ chối; trùng 'asthma' hai lần bị từ chối");
  it.todo("injuries [{ area: 'knee', note: 'đầu gối phải' }] được nhận; area 'hip' bị từ chối");
  it.todo("biên: note có khoảng trắng hai đầu được cắt rồi mới đếm 80 ký tự");
  it.todo("area other thiếu note bị từ chối; area knee với note null được nhận");
  it.todo("11 chấn thương bị từ chối, 10 được nhận");
  it.todo("trường lạ như userId bị từ chối (strict)");
});

describe("agent-profile: thai kỳ theo giới tính", () => {
  it("pregnant khi giới tính nam trả lỗi tiếng Việt; nữ và chưa rõ thì hợp lệ", () => {
    expect(agentProfilePregnancyIssue(true, "male")).not.toBeNull();
    expect(agentProfilePregnancyIssue(true, "female")).toBeNull();
    expect(agentProfilePregnancyIssue(true, "unspecified")).toBeNull();
    expect(agentProfilePregnancyIssue(false, "male")).toBeNull();
  });
});

describe("agent-profile: phản hồi GET", () => {
  it.todo("updatedAt null khi chưa lưu hồ sơ; có giá trị ISO kèm độ lệch múi giờ khi đã lưu");
  it.todo("DEFAULT_AGENT_PROFILE qua được AgentProfileSchema");
});
