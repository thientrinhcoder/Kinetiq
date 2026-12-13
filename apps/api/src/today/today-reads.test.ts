import type { UserTransaction } from "@kinetiq/db";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { readBodyBattery, readGarminSleepScore } from "./today-reads.js";

/** Tx giả ghi lại điều kiện `where` và trả `rows` cho chuỗi select, leftJoin, where. */
function fakeTx(rows: unknown[]) {
  const seen: { where?: SQL } = {};
  const chain = {
    from: () => chain,
    leftJoin: () => chain,
    where: (condition: SQL) => {
      seen.where = condition;
      return Promise.resolve(rows);
    },
  };
  return { tx: { select: () => chain } as unknown as UserTransaction, seen };
}

describe("readBodyBattery", () => {
  it("chỉ đọc dòng nguồn garmin của đúng người và đúng ngày", async () => {
    const { tx, seen } = fakeTx([]);
    expect(await readBodyBattery(tx, "user-1", "2026-12-11")).toBeUndefined();
    const query = new PgDialect().sqlToQuery(seen.where!);
    expect(query.sql).toContain('"daily_metrics"."source" = $');
    expect(query.params).toEqual(["user-1", "garmin", "2026-12-11"]);
  });

  it("thời điểm dữ liệu lấy fetched_at của bản thô", async () => {
    const fetchedAt = new Date("2026-12-11T09:10:00Z");
    const { tx } = fakeTx([{ latest: 40, max: 85, min: 28, fetchedAt, updatedAt: new Date("2026-12-12T01:00:00Z") }]);
    expect(await readBodyBattery(tx, "user-1", "2026-12-11")).toEqual({ latest: 40, max: 85, min: 28, fetchedAt });
  });

  it("không có bản thô thì dự phòng updated_at của dòng", async () => {
    const updatedAt = new Date("2026-12-12T01:00:00Z");
    const { tx } = fakeTx([{ latest: 40, max: 85, min: 28, fetchedAt: null, updatedAt }]);
    expect((await readBodyBattery(tx, "user-1", "2026-12-11"))?.fetchedAt).toEqual(updatedAt);
  });
});

describe("readGarminSleepScore", () => {
  it("chỉ đọc dòng ngủ nguồn garmin của đúng người và đúng ngày sinh lý", async () => {
    const { tx, seen } = fakeTx([]);
    expect(await readGarminSleepScore(tx, "user-1", "2026-12-11")).toBeUndefined();
    const query = new PgDialect().sqlToQuery(seen.where!);
    expect(query.sql).toContain('"sleeps"."source" = $');
    expect(query.params).toEqual(["user-1", "garmin", "2026-12-11"]);
  });

  it("trả vendor_score, kể cả null khi Garmin không chấm điểm", async () => {
    expect(await readGarminSleepScore(fakeTx([{ vendorScore: 84 }]).tx, "user-1", "2026-12-11")).toBe(84);
    expect(await readGarminSleepScore(fakeTx([{ vendorScore: null }]).tx, "user-1", "2026-12-11")).toBeNull();
  });
});
