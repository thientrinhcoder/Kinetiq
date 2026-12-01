// Chạy sau `tsc` trong `pnpm build`: ghi `apps/api/openapi.json`.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildOpenApiDocument } from "./openapi-document.js";

const target = fileURLToPath(new URL("../../openapi.json", import.meta.url));
writeFileSync(target, `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`);
console.log(`Đã ghi ${target}`);
