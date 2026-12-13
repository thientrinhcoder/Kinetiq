import { drizzle } from "drizzle-orm/node-postgres";
import { describe, expect, it } from "vitest";
import type { UserContextService } from "../database/user-context.service.js";
import { LabExtractUsageService } from "./lab-extract-usage.service.js";

const session = { user: { id: "u-lan", role: "member" } };
const config = { apiKey: "khoa-gia", model: "claude-sonnet-5-5", dailyLimit: 10 };

interface Captured {
  sql: string;
  params: unknown[];
}

/** UserContext giả: dựng câu lệnh thật bằng drizzle (không kết nối), ghi lại SQL rồi trả các dòng cho trước. */
function fakeUserContext(rows: unknown[], captured: Captured[]): UserContextService {
  const db = drizzle.mock();
  return {
    run: (_session: unknown, fn: (tx: unknown) => unknown) => {
      const query = fn(db) as { toSQL(): Captured };
      captured.push(query.toSQL());
      return Promise.resolve(rows);
    },
  } as unknown as UserContextService;
}

describe("LabExtractUsageService.consume", () => {
  it("lượt đầu tiên trong ngày: còn 9 lượt", async () => {
    const captured: Captured[] = [];
    const usage = new LabExtractUsageService(fakeUserContext([{ count: 1 }], captured), config);
    expect(await usage.consume(session)).toBe(9);
  });

  it("lượt thứ 10 còn 0 lượt; không có dòng trả về nghĩa là đã hết lượt nên trả null", async () => {
    expect(await new LabExtractUsageService(fakeUserContext([{ count: 10 }], []), config).consume(session)).toBe(0);
    expect(await new LabExtractUsageService(fakeUserContext([], []), config).consume(session)).toBeNull();
  });

  it("giới hạn lấy từ cấu hình: đặt 3 lượt thì lượt thứ hai còn 1", async () => {
    const usage = new LabExtractUsageService(fakeUserContext([{ count: 2 }], []), { ...config, dailyLimit: 3 });
    expect(await usage.consume(session)).toBe(1);
  });

  it("một câu insert on conflict tăng nguyên tử và chỉ khi count còn dưới giới hạn", async () => {
    const captured: Captured[] = [];
    await new LabExtractUsageService(fakeUserContext([{ count: 1 }], captured), { ...config, dailyLimit: 7 }).consume(session);
    const [query] = captured;
    expect(query?.sql).toMatch(/insert into "lab_extract_usage"/);
    expect(query?.sql).toMatch(/on conflict \("user_id","day"\) do update set "count" = "lab_extract_usage"\."count" \+ 1/);
    expect(query?.sql).toMatch(/where "lab_extract_usage"\."count" < \$/);
    expect(query?.params).toContain(7);
    expect(query?.params).toContain("u-lan");
  });

  it("ngày tính theo giờ Việt Nam: 23:30 UTC ngày 12/12 đã là ngày 13/12", async () => {
    const captured: Captured[] = [];
    const usage = new LabExtractUsageService(fakeUserContext([{ count: 1 }], captured), config);
    await usage.consume(session, new Date("2026-12-12T23:30:00.000Z"));
    await usage.consume(session, new Date("2026-12-13T16:59:59.000Z"));
    await usage.consume(session, new Date("2026-12-13T17:00:00.000Z"));
    expect(captured.map((query) => query.params.find((param) => typeof param === "string" && /^\d{4}-\d{2}-\d{2}$/.test(param)))).toEqual([
      "2026-12-13",
      "2026-12-13",
      "2026-12-14",
    ]);
  });
});

describe("LabExtractUsageService.remaining", () => {
  it("chưa có dòng của hôm nay thì còn đủ lượt; đã dùng 4 thì còn 6; vượt giới hạn (đã hạ giới hạn) thì 0", async () => {
    expect(await new LabExtractUsageService(fakeUserContext([], []), config).remaining(session)).toBe(10);
    expect(await new LabExtractUsageService(fakeUserContext([{ count: 4 }], []), config).remaining(session)).toBe(6);
    expect(await new LabExtractUsageService(fakeUserContext([{ count: 9 }], []), { ...config, dailyLimit: 5 }).remaining(session)).toBe(0);
  });
});

describe("LabExtractUsageService.release", () => {
  it("trả một lượt nhưng không xuống dưới 0, chỉ trong dòng của chính người đó", async () => {
    const captured: Captured[] = [];
    await new LabExtractUsageService(fakeUserContext([], captured), config).release(session, new Date("2026-12-13T05:00:00.000Z"));
    expect(captured[0]?.sql).toMatch(/update "lab_extract_usage" set "count" = greatest\("lab_extract_usage"\."count" - 1, 0\)/);
    expect(captured[0]?.params).toContain("u-lan");
    expect(captured[0]?.params).toContain("2026-12-13");
  });
});
