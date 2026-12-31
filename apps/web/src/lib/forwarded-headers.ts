import { headers } from "next/headers";

/**
 * Header chuyển tiếp khi server component gọi API thay trình duyệt: cookie phiên, và IP khách để API giới hạn tần suất
 * theo từng người. Thiếu IP thì mọi người dùng chung hạn mức của máy chủ web. API chỉ tin header này khi yêu cầu tới từ
 * proxy đã khai báo (`KINETIQ_TRUST_PROXY`).
 */
export async function forwardedHeaders(): Promise<Record<string, string>> {
  const incoming = await headers();
  const cookie = incoming.get("cookie");
  const client = incoming.get("x-forwarded-for");
  return { ...(cookie ? { cookie } : {}), ...(client ? { "x-forwarded-for": client } : {}) };
}
