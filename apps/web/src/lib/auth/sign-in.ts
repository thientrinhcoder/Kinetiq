import { authRequest, type AuthFetch } from "./http";
import { fetchSession } from "./session";
import type { EmailCredentials, SignInResult } from "./types";

/**
 * Đăng nhập bằng email và mật khẩu qua `POST /api/auth/sign-in/email`, rồi đọc `GET /api/me` để
 * có `SessionUser` đúng hợp đồng (vai trò, `mustChangePassword`), vì thân trả về của Better Auth
 * không mang các trường đó.
 */
export async function signInWithEmail(
  { email, password }: EmailCredentials,
  fetchImpl?: AuthFetch,
): Promise<SignInResult> {
  const response = await authRequest("POST", "/api/auth/sign-in/email", {
    body: { email, password },
    context: "sign-in",
    fetch: fetchImpl,
  });
  if (!response.ok) return response.failure;

  const session = await fetchSession(fetchImpl);
  if (session.kind === "authenticated") return { kind: "signed-in", user: session.user };
  if (session.kind === "anonymous") return { kind: "unavailable" };
  return session;
}
