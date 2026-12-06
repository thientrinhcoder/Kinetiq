import {
  accountLockedMessage,
  invalidCredentialsMessage,
  type AuthApiError,
  type SessionUser,
} from "@kinetiq/contracts";
import {
  changePasswordRequestFixture,
  meAdminFixture,
  meMemberMustChangePasswordFixture,
} from "@kinetiq/contracts/fixtures";
import { readStorage, removeStorage, writeStorage } from "@/lib/pwa/safe-storage";
import type { AuthClient, EmailCredentials, SessionResult, SignInResult, SignOutResult } from "./types";

/** Quy tắc 5 của docs/auth-account-rules.md. */
export const MOCK_MAX_FAILURES = 5;
export const MOCK_WINDOW_MS = 15 * 60 * 1000;
export const MOCK_LOCK_MS = 15 * 60 * 1000;

/** Mật khẩu của tài khoản giả. Chỉ dùng ở chế độ mock; không phải mật khẩu thật nào. */
export const MOCK_ADMIN_PASSWORD = "QuanTri2026kq";

export interface MockAccount {
  user: SessionUser;
  password: string;
}

export const MOCK_ACCOUNTS: readonly MockAccount[] = [
  { user: meAdminFixture.user, password: MOCK_ADMIN_PASSWORD },
  // Thành viên vừa được Admin đặt mật khẩu tạm: đăng nhập xong phải sang /doi-mat-khau.
  { user: meMemberMustChangePasswordFixture.user, password: changePasswordRequestFixture.currentPassword },
];

export const MOCK_AUTH_STORAGE_KEY = "kinetiq.mockAuth";

interface AttemptRecord {
  /** Thời điểm các lần sai còn trong cửa sổ 15 phút. */
  failures: number[];
  lockedUntil?: number;
}

interface MockAuthState {
  sessionEmail?: string;
  attempts: Record<string, AttemptRecord>;
}

export interface MockAuthClientOptions {
  accounts?: readonly MockAccount[];
  now?: () => number;
  /** Độ trễ giả lập mỗi lần gọi, để thấy "Đang đăng nhập…". */
  delayMs?: number;
  storage?: { read(key: string): string | null; write(key: string, value: string): boolean; remove(key: string): void };
}

const browserStorage = { read: readStorage, write: writeStorage, remove: removeStorage };

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === "number");
}

function parseState(raw: string | null): MockAuthState {
  if (!raw) return { attempts: {} };
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return { attempts: {} };
    const { sessionEmail, attempts } = value as Record<string, unknown>;
    const clean: MockAuthState = { attempts: {} };
    if (typeof sessionEmail === "string") clean.sessionEmail = sessionEmail;
    if (typeof attempts === "object" && attempts !== null) {
      for (const [email, record] of Object.entries(attempts)) {
        const { failures, lockedUntil } = (record ?? {}) as Record<string, unknown>;
        if (!isNumberArray(failures)) continue;
        clean.attempts[email] = { failures, ...(typeof lockedUntil === "number" ? { lockedUntil } : {}) };
      }
    }
    return clean;
  } catch {
    return { attempts: {} };
  }
}

function locked(retryAfterSeconds: number): SignInResult {
  const error: AuthApiError = {
    error: { code: "ACCOUNT_LOCKED", message: accountLockedMessage(retryAfterSeconds), details: { retryAfterSeconds } },
  };
  return { kind: "rejected", error };
}

function invalid(attemptsRemaining: number): SignInResult {
  const error: AuthApiError = {
    error: {
      code: "INVALID_CREDENTIALS",
      message: invalidCredentialsMessage(attemptsRemaining),
      details: { attemptsRemaining },
    },
  };
  return { kind: "rejected", error };
}

/**
 * Phiên giả cho `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock`: tài khoản lấy từ fixture của
 * `@kinetiq/contracts`, phiên và bộ đếm sai lưu ở localStorage để sống qua lần tải lại trang.
 * Mô phỏng đúng quy tắc khoá: sai lần 4 còn 1 lần thử, lần 5 khoá 15 phút, đang khoá thì nhập
 * đúng vẫn bị từ chối, đăng nhập thành công đặt lại bộ đếm.
 */
export function createMockAuthClient({
  accounts = MOCK_ACCOUNTS,
  now = Date.now,
  delayMs = 0,
  storage = browserStorage,
}: MockAuthClientOptions = {}): AuthClient {
  // Bản trong bộ nhớ, dùng khi localStorage bị chặn (Safari riêng tư).
  let memory: MockAuthState = parseState(storage.read(MOCK_AUTH_STORAGE_KEY));

  const load = (): MockAuthState => {
    const raw = storage.read(MOCK_AUTH_STORAGE_KEY);
    if (raw !== null) memory = parseState(raw);
    return memory;
  };
  const save = (state: MockAuthState) => {
    memory = state;
    storage.write(MOCK_AUTH_STORAGE_KEY, JSON.stringify(state));
  };
  const wait = async () => {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  };
  const findAccount = (email: string) => accounts.find((account) => normalizeEmail(account.user.email) === email);

  return {
    async getSession(): Promise<SessionResult> {
      await wait();
      const { sessionEmail } = load();
      const account = sessionEmail ? findAccount(sessionEmail) : undefined;
      return account ? { kind: "authenticated", user: structuredClone(account.user) } : { kind: "anonymous" };
    },

    async signIn({ email, password }: EmailCredentials): Promise<SignInResult> {
      await wait();
      const key = normalizeEmail(email);
      const state = load();
      const at = now();
      const record: AttemptRecord = state.attempts[key] ?? { failures: [] };

      if (record.lockedUntil !== undefined) {
        if (record.lockedUntil > at) return locked(Math.ceil((record.lockedUntil - at) / 1000));
        record.failures = [];
        delete record.lockedUntil;
      }

      const account = findAccount(key);
      if (account && account.password === password) {
        const { [key]: _cleared, ...rest } = state.attempts;
        save({ sessionEmail: key, attempts: rest });
        return { kind: "signed-in", user: structuredClone(account.user) };
      }

      // Email lạ và sai mật khẩu nhận cùng lỗi, cùng bộ đếm (không tiết lộ email có tồn tại).
      record.failures = [...record.failures.filter((time) => at - time < MOCK_WINDOW_MS), at];
      if (record.failures.length >= MOCK_MAX_FAILURES) {
        record.lockedUntil = at + MOCK_LOCK_MS;
        save({ ...state, attempts: { ...state.attempts, [key]: record } });
        return locked(MOCK_LOCK_MS / 1000);
      }
      save({ ...state, attempts: { ...state.attempts, [key]: record } });
      return invalid(MOCK_MAX_FAILURES - record.failures.length);
    },

    async signOut(): Promise<SignOutResult> {
      await wait();
      const { sessionEmail: _ended, ...rest } = load();
      save(rest);
      return { kind: "signed-out" };
    },
  };
}
