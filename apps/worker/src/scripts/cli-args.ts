// Đọc tham số chung của lệnh `sync:once` và `renormalize`.
import { parseArgs } from "node:util";
import { dataSources, type DataSource } from "@kinetiq/db";

export interface CommonCliArgs {
  userId: string;
  source: DataSource;
  from: string;
  to: string;
  compare: boolean;
}

/** `pnpm … -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--source garmin] [--compare]`. */
export function parseCommonArgs(argv: readonly string[], usage: string): CommonCliArgs {
  // pnpm chuyển nguyên dấu `--` vào argv; bỏ đi trước khi phân tích.
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  const { values } = parseArgs({
    args,
    options: {
      user: { type: "string" },
      source: { type: "string", default: "garmin" },
      from: { type: "string" },
      to: { type: "string" },
      compare: { type: "boolean", default: false },
    },
    strict: true,
  });
  if (!values.user || !values.from || !values.to) throw new Error(`Thiếu tham số. Cách dùng: ${usage}`);
  if (!dataSources.includes(values.source as DataSource)) {
    throw new Error(`Nguồn "${values.source}" chưa được hỗ trợ (chỉ: ${dataSources.join(", ")}).`);
  }
  return {
    userId: values.user,
    source: values.source as DataSource,
    from: values.from,
    to: values.to,
    compare: values.compare,
  };
}

export function requireDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = env.KINETIQ_DATABASE_URL?.trim();
  if (!url) throw new Error("Thiếu KINETIQ_DATABASE_URL (role kinetiq_app); xem apps/worker/.env.example.");
  return url;
}

export interface BackfillCliArgs {
  userId: string;
  source: DataSource;
  /** Ngày cuối cửa sổ khi tạo tiến độ lần đầu; bỏ trống là hôm nay giờ Việt Nam. */
  endDate?: string;
}

/** `pnpm … -- --user <id> [--end-date YYYY-MM-DD] [--source garmin]`. */
export function parseBackfillArgs(argv: readonly string[], usage: string): BackfillCliArgs {
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  const { values } = parseArgs({
    args,
    options: {
      user: { type: "string" },
      source: { type: "string", default: "garmin" },
      "end-date": { type: "string" },
    },
    strict: true,
  });
  if (!values.user) throw new Error(`Thiếu tham số. Cách dùng: ${usage}`);
  if (!dataSources.includes(values.source as DataSource)) {
    throw new Error(`Nguồn "${values.source}" chưa được hỗ trợ (chỉ: ${dataSources.join(", ")}).`);
  }
  return {
    userId: values.user,
    source: values.source as DataSource,
    ...(values["end-date"] ? { endDate: values["end-date"] } : {}),
  };
}
