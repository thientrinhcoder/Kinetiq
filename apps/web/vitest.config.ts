import { fileURLToPath } from "node:url";
import { mergeConfig } from "vitest/config";
import shared from "../../vitest.shared.ts";

// Cùng bí danh `@/*` với tsconfig để test nạp được thành phần dùng đường dẫn `@/`.
export default mergeConfig(shared, {
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
