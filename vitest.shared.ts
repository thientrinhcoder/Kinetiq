// Cấu hình Vitest dùng chung. Mỗi gói có `vitest.config.ts` gộp cấu hình này
// và có thể ghi đè (ví dụ apps/web đổi environment sang jsdom).
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    environment: "node",
    passWithNoTests: false,
  },
});
