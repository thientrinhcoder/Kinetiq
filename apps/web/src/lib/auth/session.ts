import { MeResponseSchema } from "@kinetiq/contracts";
import { authRequest, type AuthFetch } from "./http";
import type { SessionResult, SignOutResult } from "./types";

/** Phiên hiện tại qua `GET /api/me`. 401 nghĩa là chưa đăng nhập, không phải lỗi. */
export async function fetchSession(fetchImpl?: AuthFetch): Promise<SessionResult> {
  const response = await authRequest("GET", "/api/me", { context: "session", fetch: fetchImpl });
  if (!response.ok) {
    const { failure } = response;
    if (failure.kind !== "rejected") return failure;
    return failure.error.error.code === "UNAUTHENTICATED"
      ? { kind: "anonymous" }
      : { kind: "unavailable" };
  }
  const parsed = MeResponseSchema.safeParse(response.body);
  return parsed.success
    ? { kind: "authenticated", user: parsed.data.user }
    : { kind: "unavailable", status: response.status };
}

/** Đăng xuất qua `POST /api/auth/sign-out`. Phiên đã hết (401) cũng coi là đã đăng xuất. */
export async function signOutRequest(fetchImpl?: AuthFetch): Promise<SignOutResult> {
  const response = await authRequest("POST", "/api/auth/sign-out", { body: {}, context: "session", fetch: fetchImpl });
  if (response.ok) return { kind: "signed-out" };
  const { failure } = response;
  if (failure.kind !== "rejected") return failure;
  return failure.error.error.code === "UNAUTHENTICATED" ? { kind: "signed-out" } : { kind: "unavailable" };
}
