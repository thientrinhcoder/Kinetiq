import { describe, expect, it } from "vitest";
import { HANDLERS } from "../handlers/index.js";
import { QUEUES } from "../queues.js";
import { bossOverridesFor, DISABLE_SCHEDULE_ENV, handlersFor, isScheduleDisabled } from "./schedule-switch.js";

describe("isScheduleDisabled", () => {
  it.each(["1", "true", "TRUE", " 1 "])("%j tắt lịch", (value) => {
    expect(isScheduleDisabled({ [DISABLE_SCHEDULE_ENV]: value })).toBe(true);
  });

  it.each([undefined, "", "0", "false", "yes"])("%j giữ lịch bật", (value) => {
    expect(isScheduleDisabled(value === undefined ? {} : { [DISABLE_SCHEDULE_ENV]: value })).toBe(false);
  });
});

describe("handlersFor", () => {
  it("tắt lịch: bỏ đúng hàng đợi sync-schedule, giữ các hàng đợi còn lại", () => {
    const queues = handlersFor(HANDLERS, true).map((h) => h.queue);
    expect(queues).not.toContain(QUEUES.syncSchedule);
    expect(queues).toEqual(HANDLERS.map((h) => h.queue).filter((q) => q !== QUEUES.syncSchedule));
    expect(queues).toContain(QUEUES.syncUser);
    expect(queues).toContain(QUEUES.recomputeScores);
  });

  it("bật lịch: giữ nguyên mọi handler", () => {
    expect(handlersFor(HANDLERS, false)).toEqual([...HANDLERS]);
  });
});

describe("bossOverridesFor", () => {
  it("tắt lịch thì tắt bộ lập lịch cron của pg-boss; bật lịch thì không đổi cấu hình", () => {
    expect(bossOverridesFor(true)).toEqual({ schedule: false });
    expect(bossOverridesFor(false)).toEqual({});
  });
});
