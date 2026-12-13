import { activities, hrSamples, type Database } from "@kinetiq/db";
import type * as DbModule from "@kinetiq/db";
import { describe, expect, it, vi } from "vitest";
import { readStressDays, type StressNight } from "./stress-input.js";

const fakeContext = vi.hoisted(() => ({ tx: undefined as unknown, asked: [] as unknown[] }));

vi.mock("@kinetiq/db", async (importOriginal) => ({
  ...(await importOriginal<typeof DbModule>()),
  withUserContext: async (_db: unknown, ctx: unknown, fn: (tx: unknown) => Promise<unknown>) => {
    fakeContext.asked.push(ctx);
    return fn(fakeContext.tx);
  },
}));

const at = (iso: string) => new Date(iso);

/** `tx.select().from(bảng).where().orderBy()` trả về dòng của bảng đó; ghi lại bảng đã hỏi. */
function fakeTx(rows: Map<unknown, unknown[]>, queried: unknown[]) {
  return {
    select: () => ({
      from: (table: unknown) => {
        queried.push(table);
        const result = Promise.resolve(rows.get(table) ?? []);
        return { where: () => Object.assign(result, { orderBy: () => result }) };
      },
    }),
  };
}

const window = { start: at("2026-12-05T23:00:00Z"), end: at("2026-12-06T15:30:00Z") };
const hrDays = [{ date: "2026-12-06", window, samples: [], activities: [] }];
const nights: StressNight[] = [
  { date: "2026-12-06", start: at("2026-12-05T15:30:00Z"), end: window.start },
  { date: "2026-12-07", start: window.end, end: at("2026-12-06T23:00:00Z") },
];

describe("readStressDays", () => {
  it("dựng đầu vào theo cửa sổ Strain: giấc ngủ chính, hai giấc ngủ kề, buổi tập đổi sang khoảng [bắt đầu, kết thúc]", async () => {
    const queried: unknown[] = [];
    const samples = [{ ts: at("2026-12-05T22:58:00Z"), bpm: 58 }];
    fakeContext.tx = fakeTx(
      new Map<unknown, unknown[]>([
        [hrSamples, samples],
        [activities, [{ startAt: at("2026-12-06T01:00:00Z"), durationSeconds: 1800 }]],
      ]),
      queried,
    );
    const [row] = await readStressDays({} as Database, "u-lan", "garmin", ["2026-12-06"], hrDays, nights);
    expect(row).toEqual({
      date: "2026-12-06",
      window,
      samples,
      sleepWindows: [
        { start: nights[0]!.start, end: nights[0]!.end },
        { start: nights[1]!.start, end: nights[1]!.end },
      ],
      mainSleep: { start: nights[0]!.start, end: nights[0]!.end },
      activities: [{ start: at("2026-12-06T01:00:00Z"), end: at("2026-12-06T01:30:00Z") }],
    });
    expect(queried).toEqual([hrSamples, activities]);
    expect(fakeContext.asked.at(-1)).toEqual({ userId: "u-lan", role: "member" });
  });

  it("ngày không có giờ ngủ vẫn có cửa sổ: mainSleep null, sleepWindows rỗng; ngày không có cửa sổ thì bị bỏ", async () => {
    fakeContext.tx = fakeTx(new Map(), []);
    const rows = await readStressDays({} as Database, "u-lan", "garmin", ["2026-12-06", "2026-12-20"], hrDays, []);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ mainSleep: null, sleepWindows: [], samples: [], activities: [] });
  });
});
