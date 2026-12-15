import { describe, expect, it } from "vitest";
import {
  PatchNotificationPrefsBodyPipe,
  ProactiveAlertRangeQueryPipe,
  WeeklyLimitQueryPipe,
} from "./weekly-summaries-body.pipe.js";

describe("WeeklySummariesController: kiểm tham số", () => {
  it("limit vắng thì 4; '1' và '12' được nhận; '0', '13', 'abc', '4.5' là 400", () => {
    const pipe = new WeeklyLimitQueryPipe();
    expect(pipe.transform({})).toBe(4);
    expect(pipe.transform({ limit: "1" })).toBe(1);
    expect(pipe.transform({ limit: "12" })).toBe(12);
    for (const limit of ["0", "13", "abc", "4.5"]) expect(() => pipe.transform({ limit })).toThrow();
  });

  it("proactive-alerts: 30 ngày được nhận; thiếu from, from sau to, hoặc 91 ngày là 400", () => {
    const pipe = new ProactiveAlertRangeQueryPipe();
    expect(pipe.transform({ from: "2026-11-16", to: "2026-12-15" })).toEqual({ from: "2026-11-16", to: "2026-12-15" });
    expect(() => pipe.transform({ to: "2026-12-15" })).toThrow();
    expect(() => pipe.transform({ from: "2026-12-16", to: "2026-12-15" })).toThrow();
    expect(() => pipe.transform({ from: "2026-09-16", to: "2026-12-15" })).toThrow();
  });

  it("notification-prefs: 18:00, 21:00, 23:30 được nhận; 17:45, 23:45, 21:10 và trường lạ là 400", () => {
    const pipe = new PatchNotificationPrefsBodyPipe();
    for (const t of ["18:00", "21:00", "23:30"]) expect(pipe.transform({ weeklySummaryTime: t })).toEqual({ weeklySummaryTime: t });
    for (const t of ["17:45", "23:45", "21:10", "9:00"]) expect(() => pipe.transform({ weeklySummaryTime: t })).toThrow();
    expect(() => pipe.transform({ weeklySummaryTime: "21:00", userId: "b" })).toThrow();
  });

  it.todo("GET /api/me/weekly-summaries?limit=4 trả 200 { summaries }, tuần mới nhất ở đầu");
  it.todo("GET /api/me/proactive-alerts?from=…&to=… trả 200 { alerts }, mới nhất trước");
  it.todo("GET /api/me/notification-prefs chưa có dòng cài đặt thì trả { weeklySummaryTime: '21:00' }");
  it.todo("PATCH /api/me/notification-prefs { weeklySummaryTime: '20:00' } trả 200 và lần GET sau trả 20:00");
  it.todo("lỗi: không có phiên đăng nhập thì 401");
  it.todo("lỗi: đang dùng mật khẩu tạm thì 403 PASSWORD_CHANGE_REQUIRED");
  it.todo("cách ly: query mang userId của B bị bỏ qua, A không đọc được tổng kết hay cảnh báo của B");
});
