/**
 * Mô tả lỗi để log, không có `message`: lỗi truy vấn của Drizzle kèm tham số (chữ lời khuyên, chữ tin, số sức khoẻ),
 * nên chỉ ghi tên lỗi và mã lỗi Postgres hay HTTP.
 */
export function errorText(err: unknown): string {
  if (!(err instanceof Error)) return "lỗi không rõ";
  const cause = err.cause as { code?: unknown } | undefined;
  const code = (err as { code?: unknown }).code ?? cause?.code;
  return typeof code === "string" || typeof code === "number" ? `${err.name} ${code}` : err.name;
}
