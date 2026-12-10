// In bảng job đồng bộ dự kiến của một ngày cho mỗi người (6 mốc cố định + mốc trước tin sáng).
// Mặc định tạo ba người thử (tin 06:30, 07:00 và 06:15) trước khi đọc `list_sync_targets()`; `--no-seed` để bỏ.
// Chạy: pnpm --filter @kinetiq/worker schedule:preview -- --date 2026-12-09 (đọc apps/worker/.env).
import { pathToFileURL } from "node:url";
import { createDatabase, type SyncTarget } from "@kinetiq/db";
import { loadSyncTargets } from "../list-sync-targets.js";
import { plannedJobKey, plannedSlotsForDay, type PlannedSlot } from "../schedule/slots.js";
import { parseScheduleArgs, seedScheduleTestUsers, workerDatabaseUrl } from "./schedule-test-users.js";

/** Bảng chữ của các job dự kiến, một dòng mỗi job, nhóm theo người. */
export function formatPlanTable(date: string, targets: readonly SyncTarget[], planned: readonly PlannedSlot[]): string {
  const morning = new Map(targets.map((t) => [`${t.userId}:${t.source}`, t.morningTime.slice(0, 5)]));
  const header = ["Người dùng", "Nguồn", "Tin sáng", "Mốc (giờ VN)", "Loại", "Khoá chống trùng"];
  const rows = planned.map((p) => [
    p.userId,
    p.source,
    morning.get(`${p.userId}:${p.source}`) ?? "",
    p.slot,
    p.trigger === "morning" ? "morning (trước tin sáng)" : "schedule",
    plannedJobKey(p),
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i]!)).join("  ").trimEnd();
  const users = new Set(planned.map((p) => p.userId));
  const perUser = [...users].map((u) => `${u}: ${planned.filter((p) => p.userId === u).length}`).join(", ");
  return [
    `Lịch đồng bộ dự kiến ngày ${date} (Asia/Ho_Chi_Minh)`,
    line(header),
    line(widths.map((w) => "-".repeat(w))),
    ...rows.map(line),
    `Tổng: ${users.size} người, ${planned.length} job (${perUser || "không có người nào"})`,
  ].join("\n");
}

async function main(): Promise<void> {
  const options = parseScheduleArgs(process.argv.slice(2));
  const { db, pool } = createDatabase(workerDatabaseUrl());
  try {
    if (options.seed) await seedScheduleTestUsers(db);
    const targets = await loadSyncTargets(db);
    console.log(formatPlanTable(options.date, targets, plannedSlotsForDay(targets, options.date)));
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error("[schedule:preview] lỗi:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
