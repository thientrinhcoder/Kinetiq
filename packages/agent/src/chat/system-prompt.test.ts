import { expect, it } from "vitest";
import { buildChatSystemPrompt } from "./system-prompt.js";

it("email và số điện thoại trong mục tiêu, ghi nhớ không vào lời dặn", () => {
  const prompt = buildChatSystemPrompt({
    profile: { goal: "Giảm 3 kg, liên hệ an.nguyen@example.com", addressForm: "ban" },
    safety: { hrMedication: false, pregnant: false, conditions: [], injuries: [] },
    memories: [
      { id: "m1", content: "Tập buổi sáng, gọi 0912 345 678" },
      { id: "m2", content: "an.nguyen@example.com" },
    ],
    today: "2026-12-15",
    time: "08:00",
    historyAllowed: true,
  });
  expect(prompt).toContain("Giảm 3 kg");
  expect(prompt).toContain("Tập buổi sáng");
  expect(prompt).not.toMatch(/an\.nguyen|0912|"m2"/);
});

it("có lời dặn cho tự hại và quá liều: gọi 115, ở cạnh người tin tưởng, không nói cách làm", () => {
  const prompt = buildChatSystemPrompt({
    profile: { goal: null, addressForm: "ban" },
    safety: { hrMedication: false, pregnant: false, conditions: [], injuries: [] },
    memories: [],
    today: "2026-12-15",
    time: "08:00",
    historyAllowed: false,
  });
  const line = prompt.split("\n").find((l) => l.includes("uống quá liều")) ?? "";
  for (const part of ["tự hại", "115", "ở cạnh người", "Không nói gì về cách làm, loại thuốc hay liều"]) expect(line).toContain(part);
});
