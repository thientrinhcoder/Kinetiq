import { describe, it } from "vitest";

describe("JournalDaysController", () => {
  it.todo("GET /api/me/journal/days?from&to trả mỗi ngày một phần tử, ngày chưa ghi là empty");
  it.todo("PUT /api/me/journal/days/:date ghi cả ngày trong một request và trả ngày đã lưu");
  it.todo("POST /api/me/journal/days/:date/skip trả 200 với status skipped");
  it.todo("GET /api/me/journal/days/:date/suggestion chưa có ngày đã điền thì 404");
  it.todo("GET và PUT /api/me/journal/settings đọc, ghi reminderTime và autoPrompt");
  it.todo("GET /api/me/journal/prompt trả null hoặc { kind, date }");
});
