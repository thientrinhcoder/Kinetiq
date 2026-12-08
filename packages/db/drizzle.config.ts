import { defineConfig } from "drizzle-kit";

// Migration chạy bằng role kinetiq_owner (chủ schema). Biến đọc từ `.env` ở gốc repo nếu có.
try {
  process.loadEnvFile("../../.env");
} catch {
  // Không có `.env`: dùng biến môi trường sẵn có.
}

export default defineConfig({
  dialect: "postgresql",
  // Liệt kê từng tệp schema (glob sẽ nạp cả *.test.ts).
  schema: ["./src/schema/auth.ts", "./src/schema/health.ts"],
  out: "./drizzle",
  dbCredentials: { url: process.env.KINETIQ_DATABASE_OWNER_URL ?? "" },
  strict: true,
  verbose: true,
});
