// JSON chuẩn hoá thứ tự khoá và băm SHA-256, dùng cho `raw_payloads.payload_hash` và cho lệnh so
// sánh nội dung bảng trước và sau khi chuẩn hoá lại.
import { createHash } from "node:crypto";

/**
 * JSON với khoá object sắp theo thứ tự mã Unicode ở mọi tầng; thứ tự mảng giữ nguyên. `Date` ghi
 * dạng ISO 8601 UTC, khoá có giá trị `undefined` bị bỏ (như `JSON.stringify`). Số không hữu hạn,
 * `bigint`, hàm thì ném lỗi để băm không lặng lẽ sai.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  switch (typeof value) {
    case "string":
    case "boolean":
      return JSON.stringify(value);
    case "number":
      if (!Number.isFinite(value)) throw new TypeError("canonicalJson: số không hữu hạn");
      return JSON.stringify(value);
    case "object": {
      if (Array.isArray(value)) {
        return `[${value.map((v) => (v === undefined ? "null" : canonicalJson(v))).join(",")}]`;
      }
      const rec = value as Record<string, unknown>;
      const keys = Object.keys(rec)
        .filter((k) => rec[k] !== undefined)
        .sort();
      return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(rec[k])}`).join(",")}}`;
    }
    default:
      throw new TypeError(`canonicalJson: không hỗ trợ kiểu ${typeof value}`);
  }
}

/** SHA-256 hex của `canonicalJson(value)`. */
export function canonicalHash(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}
