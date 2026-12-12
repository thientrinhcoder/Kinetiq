import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { createMockAuthClient } from "./mock";
import { fetchSession, signOutRequest } from "./session";
import { signInWithEmail } from "./sign-in";
import type { AuthClient } from "./types";

/** Độ trễ giả lập ở chế độ mock để thấy trạng thái đang gửi. */
const MOCK_DELAY_MS = 400;

export function createApiAuthClient(): AuthClient {
  return {
    getSession: () => fetchSession(),
    signIn: (credentials) => signInWithEmail(credentials),
    signOut: () => signOutRequest(),
  };
}

let client: AuthClient | undefined;

/** Điểm vào duy nhất của giao diện: `mock` dùng phiên giả theo fixture, `api` gọi Better Auth. */
export function getAuthClient(): AuthClient {
  client ??= DATA_SOURCE_KIND === "mock" ? createMockAuthClient({ delayMs: MOCK_DELAY_MS }) : createApiAuthClient();
  return client;
}

export { DEFAULT_LOCK_SECONDS, toAuthFailure, type AuthErrorSource } from "./errors";
export {
  CHANGE_PASSWORD_PATH,
  INVITE_PATH,
  isPublicPath,
  needsPasskey,
  resolveRoute,
  sanitizeNextPath,
  SIGN_IN_PATH,
  signInHref,
  type RouteDecision,
  type SessionState,
} from "./route-guard";
export type { AuthClient, AuthFailure, EmailCredentials, SessionResult, SignInResult, SignOutResult } from "./types";
