import { describe, expect, it } from "vitest";
import { AiChatRequestSchema, AiCoachProfileSchema, AiMemorySchema } from "./assistant.js";

const ID = "00000000-0000-4000-8000-000000000001";
const accepts = (text: string) => [
  AiChatRequestSchema.safeParse({ conversationId: null, clientMessageId: ID, text }).success,
  AiCoachProfileSchema.safeParse({ goal: text, addressForm: "ban" }).success,
  AiMemorySchema.safeParse({ id: ID, content: text, createdAt: "2026-12-15T08:00:00+07:00" }).success,
];

describe("chữ người dùng gõ: câu hỏi, mục tiêu, ghi nhớ", () => {
  it.each(["a\u0000b", "a\u0007b", "a\u001bb", "a\u007fb"])("từ chối ký tự điều khiển %j", (text) => expect(accepts(text)).toEqual([false, false, false]));
  it("nhận tiếng Việt, xuống dòng và tab", () => expect(accepts("Ngủ đủ giấc\nvà\ttập đều 💪")).toEqual([true, true, true]));
});
