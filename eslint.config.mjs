// Cấu hình ESLint dùng chung cho toàn monorepo (flat config).
// Gói con chạy `eslint .`; ESLint tự tìm tệp này từ thư mục gói đi lên.
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([
    "**/data/",
    "**/.worktrees/",
    "**/dist/",
    "**/.next/",
    "**/node_modules/",
    "**/coverage/",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
);
