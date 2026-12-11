// Lệnh `pnpm --filter @kinetiq/worker strain-input:show -- --user <id> --date YYYY-MM-DD [--source garmin]`:
// in đầu vào Strain đã gộp của một ngày sinh lý, đọc từ DB: nguồn (hr_samples hay activities), tổng
// giây, giây theo vùng, buổi tập chính/phụ và số buổi bị loại vì trùng. Chỉ đọc, không ghi.
import { createDatabase } from "@kinetiq/db";
import { activityZoneSeconds, primaryZoneWeights, type ZoneSeconds } from "@kinetiq/sources";
import { readStrainInput } from "../sync/strain-input.js";
import { parseStrainInputArgs, requireDatabaseUrl } from "./cli-args.js";

const USAGE = "strain-input:show -- --user <id> --date YYYY-MM-DD [--source garmin]";

/** Giờ Việt Nam `YYYY-MM-DD HH:mm:ss` (UTC+7 cố định). */
const vn = (d: Date) => new Date(d.getTime() + 7 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19);
const sec = (n: number) => (Math.round(n * 10) / 10).toLocaleString("vi-VN");
const zones = (z: ZoneSeconds) => z.map((v, i) => `V${i + 1} ${sec(v)}`).join(" · ");
const total = (z: ZoneSeconds) => z.reduce((a, b) => a + b, 0);

async function main(): Promise<number> {
  const args = parseStrainInputArgs(process.argv.slice(2), USAGE);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    const report = await readStrainInput(db, args);
    const { input, window, boundary } = report;
    console.log(`Đầu vào Strain ngày sinh lý ${report.date} của ${args.userId} (${args.source})`);
    console.log(
      `Khoảng: ${vn(window.start)} → ${vn(window.end)} giờ Việt Nam ` +
        `(đầu: ${boundary.start === "sleep" ? "giờ dậy" : "mốc 04:00"}, cuối: ${boundary.end === "sleep" ? "giờ đi ngủ" : "mốc 04:00"})`,
    );

    const primaries = input.activities.filter((s) => s.isPrimary).map((s) => s.activity);
    console.log(`Buổi tập: ${input.activities.length} · bản ghi chính: ${primaries.length} · bị loại vì trùng: ${input.excludedDuplicates}`);
    if (input.activities.length > 0) {
      console.table(
        input.activities.map((s) => ({
          activityId: s.activity.sourceActivityId,
          loại: s.activity.activityType,
          "bắt đầu": vn(s.activity.startAt),
          "thời lượng (giây)": sec(s.activity.durationSeconds),
          "quãng đường (m)": s.activity.distanceM ?? "",
          "giây theo vùng": activityZoneSeconds(s.activity) ? sec(total(activityZoneSeconds(s.activity)!)) : "",
          vai: s.isPrimary ? "chính" : `phụ (trùng ${s.duplicateOf})`,
        })),
      );
    }

    if (input.source === "hr_samples") {
      console.log(`Nguồn: hr_samples · ${input.samples.length} mẫu hợp lệ (30–230) · ${sec(input.sampleSeconds)} giây có nhịp tim`);
      console.log("Giây theo vùng của buổi tập KHÔNG vào Strain ngày (ngày có mẫu nhịp tim).");
      // Tham khảo: dự phòng sẽ dùng bao nhiêu nếu ngày không có mẫu (chỉ bản ghi chính, đã trừ giao).
      const ref: ZoneSeconds = [0, 0, 0, 0, 0];
      for (const w of primaryZoneWeights(primaries)) w.zoneSeconds.forEach((v, i) => (ref[i] = ref[i]! + v));
      console.log(`Tham khảo giây theo vùng của bản ghi chính (không dùng): ${zones(ref)} · tổng ${sec(total(ref))}`);
    } else if (input.source === "activities") {
      console.log(`Nguồn: activities (dự phòng, nhãn "${input.label}") · không có mẫu nhịp tim hợp lệ trong ngày`);
      console.table(
        input.weightedActivities.map((w) => ({
          activityId: w.activity.sourceActivityId,
          "hệ số": Math.round(w.weight * 1000) / 1000,
          "giây theo vùng đã nhân": sec(total(w.zoneSeconds)),
        })),
      );
      console.log(`Tổng giây theo vùng: ${zones(input.zoneSeconds)} · tổng ${sec(total(input.zoneSeconds))}`);
    } else {
      console.log("Nguồn: không có (không có mẫu nhịp tim hợp lệ, không buổi tập nào có giây theo vùng).");
    }
    return 0;
  } finally {
    await pool.end();
  }
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
