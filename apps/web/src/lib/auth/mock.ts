import {
  accountLockedMessage,
  AUTH_ERROR_MESSAGES,
  CreateMemberRequestSchema,
  invalidCredentialsMessage,
  PasswordSchema,
  SessionUserSchema,
  type AuthApiError,
  type AuthErrorCode,
  type ChangePasswordRequest,
  type CreateMemberRequest,
  type MemberInvite,
  type MemberSummary,
  type SessionUser,
} from "@kinetiq/contracts";
import {
  changePasswordRequestFixture,
  meAdminFixture,
  meMemberMustChangePasswordFixture,
} from "@kinetiq/contracts/fixtures";
import { readStorage, removeStorage, writeStorage } from "@/lib/pwa/safe-storage";
import type {
  AcceptInviteResult,
  AuthClient,
  ChangePasswordResult,
  CreateMemberFieldErrors,
  CreateMemberResult,
  EmailCredentials,
  IssueInviteResult,
  ListMembersResult,
  SessionResult,
  SignInResult,
  SignOutResult,
} from "./types";

/** Quy tắc 5 của docs/auth-account-rules.md. */
export const MOCK_MAX_FAILURES = 5;
export const MOCK_WINDOW_MS = 15 * 60 * 1000;
export const MOCK_LOCK_MS = 15 * 60 * 1000;

/** Mật khẩu của tài khoản giả. Chỉ dùng ở chế độ mock; không phải mật khẩu thật nào. */
export const MOCK_ADMIN_PASSWORD = "QuanTri2026kq";

export interface MockAccount {
  user: SessionUser;
  /** `null`: thành viên không có mật khẩu, chỉ vào bằng link mời (quy tắc 1, 3). */
  password: string | null;
  /** Thời điểm tạo (ISO 8601) cho danh sách ở /quan-tri; thiếu thì coi như `MOCK_SEED_CREATED_AT`. */
  createdAt?: string;
}

/** Thời điểm tạo mặc định của tài khoản giả có sẵn. */
export const MOCK_SEED_CREATED_AT = "2026-11-14T02:00:00.000Z";

/**
 * Tài khoản giả dùng chung cho phiên, mật khẩu và quản trị. Không `readonly`: thành viên Admin tạo
 * ở chế độ mock được thêm vào đây để vào được bằng link mời giả.
 */
export const MOCK_ACCOUNTS: MockAccount[] = [
  { user: meAdminFixture.user, password: MOCK_ADMIN_PASSWORD, createdAt: MOCK_SEED_CREATED_AT },
  // Tài khoản cũ còn mật khẩu tạm: đăng nhập xong phải sang /doi-mat-khau.
  {
    user: meMemberMustChangePasswordFixture.user,
    password: changePasswordRequestFixture.currentPassword,
    createdAt: "2026-12-07T01:15:00.000Z",
  },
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
  const initial = storage.read(MOCK_AUTH_STORAGE_KEY);
  let memory: MockAuthState = parseState(initial);
  // localStorage đọc hoặc ghi được thì nó là nguồn đúng: khoá biến mất nghĩa là phiên đã bị xoá
  // (tab khác đăng xuất, người dùng xoá dữ liệu trang), không phải bộ nhớ bị chặn.
  let storageWorks = initial !== null;

  const load = (): MockAuthState => {
    const raw = storage.read(MOCK_AUTH_STORAGE_KEY);
    if (raw !== null) memory = parseState(raw);
    else if (storageWorks) memory = { attempts: {} };
    return memory;
  };
  const save = (state: MockAuthState) => {
    memory = state;
    if (storage.write(MOCK_AUTH_STORAGE_KEY, JSON.stringify(state))) storageWorks = true;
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
      if (account && account.password !== null && account.password === password) {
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

/** Mật khẩu đã đổi ở chế độ mock, theo email đã chuẩn hoá; sống qua lần tải lại trang. */
export const MOCK_PASSWORD_STORAGE_KEY = "kinetiq.mockPasswords";

interface PasswordOverride {
  password: string;
  mustChangePassword: boolean;
}

type MockStorage = NonNullable<MockAuthClientOptions["storage"]>;

function parseOverrides(raw: string | null): Record<string, PasswordOverride> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return {};
    const clean: Record<string, PasswordOverride> = {};
    for (const [email, entry] of Object.entries(value)) {
      const { password, mustChangePassword } = (entry ?? {}) as Record<string, unknown>;
      if (typeof password === "string" && typeof mustChangePassword === "boolean") {
        clean[email] = { password, mustChangePassword };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

/**
 * Áp mật khẩu đã đổi (lưu ở localStorage) lên danh sách tài khoản giả, để `signIn` của
 * `createMockAuthClient` từ chối mật khẩu cũ và `getSession` thấy đúng `mustChangePassword`.
 * Thay `user` bằng bản mới, không sửa fixture dùng chung.
 */
export function applyMockPasswordOverrides(
  accounts: readonly MockAccount[] = MOCK_ACCOUNTS,
  storage: MockStorage = browserStorage,
): void {
  const overrides = parseOverrides(storage.read(MOCK_PASSWORD_STORAGE_KEY));
  for (const account of accounts) {
    const override = overrides[normalizeEmail(account.user.email)];
    if (!override) continue;
    account.password = override.password;
    account.user = { ...account.user, mustChangePassword: override.mustChangePassword };
  }
}

function rejected(code: AuthErrorCode): { kind: "rejected"; error: AuthApiError } {
  return { kind: "rejected", error: { error: { code, message: AUTH_ERROR_MESSAGES[code] } } };
}

export interface MockPasswordService {
  changePassword(request: ChangePasswordRequest): Promise<ChangePasswordResult>;
}

/**
 * Đổi mật khẩu ở chế độ mock, theo quy tắc 4, 10 và thứ tự kiểm của API: mật khẩu yếu trước, rồi tới
 * từng mã riêng. Dùng chung phiên giả với `createMockAuthClient`. Chỉ có một phiên giả nên "thu hồi
 * phiên khác" không có gì để làm.
 */
export function createMockPasswordService({
  accounts = MOCK_ACCOUNTS,
  delayMs = 0,
  storage = browserStorage,
}: Pick<MockAuthClientOptions, "accounts" | "delayMs" | "storage"> = {}): MockPasswordService {
  applyMockPasswordOverrides(accounts, storage);

  const wait = async () => {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  };
  const findAccount = (email: string) => accounts.find((account) => normalizeEmail(account.user.email) === email);
  const sessionAccount = () => {
    const { sessionEmail } = parseState(storage.read(MOCK_AUTH_STORAGE_KEY));
    return sessionEmail ? findAccount(sessionEmail) : undefined;
  };
  const save = (account: MockAccount, password: string, mustChangePassword: boolean) => {
    account.password = password;
    account.user = { ...account.user, mustChangePassword };
    const overrides = parseOverrides(storage.read(MOCK_PASSWORD_STORAGE_KEY));
    overrides[normalizeEmail(account.user.email)] = { password, mustChangePassword };
    storage.write(MOCK_PASSWORD_STORAGE_KEY, JSON.stringify(overrides));
  };

  return {
    async changePassword({ currentPassword, newPassword }) {
      await wait();
      const account = sessionAccount();
      if (!account) return rejected("UNAUTHENTICATED");
      if (!PasswordSchema.safeParse(newPassword).success) return rejected("WEAK_PASSWORD");
      if (newPassword === currentPassword) return { kind: "same-password" };
      if (account.password === null || account.password !== currentPassword) return rejected("WRONG_CURRENT_PASSWORD");
      save(account, newPassword, false);
      return { kind: "changed" };
    },
  };
}

/** Thành viên Admin đã tạo ở chế độ mock (không mật khẩu); sống qua lần tải lại trang. */
export const MOCK_MEMBERS_STORAGE_KEY = "kinetiq.mockMembers";

/** Link mời giả đã phát ở chế độ mock; sống qua lần tải lại trang. */
export const MOCK_INVITES_STORAGE_KEY = "kinetiq.mockInvites";

/** Link mời hết hạn sau 24 giờ (quy tắc 8). */
export const MOCK_INVITE_TTL_MS = 24 * 60 * 60 * 1000;

interface StoredMember {
  user: SessionUser;
  createdAt: string;
}

/**
 * Link mời giả. Chế độ mock không có máy chủ nên giữ nguyên mã trong localStorage của trình duyệt này;
 * máy chủ thật chỉ lưu SHA-256 của mã.
 */
interface StoredInvite {
  token: string;
  email: string;
  expiresAt: string;
  used: boolean;
  revoked: boolean;
}

function parseStoredMembers(raw: string | null): StoredMember[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const clean: StoredMember[] = [];
    for (const entry of value) {
      const { user, createdAt } = (entry ?? {}) as Record<string, unknown>;
      const parsedUser = SessionUserSchema.safeParse(user);
      if (!parsedUser.success || typeof createdAt !== "string") continue;
      clean.push({ user: parsedUser.data, createdAt });
    }
    return clean;
  } catch {
    return [];
  }
}

function parseStoredInvites(raw: string | null): StoredInvite[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((entry): entry is StoredInvite => {
      const { token, email, expiresAt, used, revoked } = (entry ?? {}) as Record<string, unknown>;
      return (
        typeof token === "string" &&
        typeof email === "string" &&
        typeof expiresAt === "string" &&
        typeof used === "boolean" &&
        typeof revoked === "boolean"
      );
    });
  } catch {
    return [];
  }
}

/** Thêm thành viên đã tạo (lưu ở localStorage) vào danh sách tài khoản giả, bỏ qua email đã có. */
export function applyMockMembers(accounts: MockAccount[] = MOCK_ACCOUNTS, storage: MockStorage = browserStorage): void {
  for (const member of parseStoredMembers(storage.read(MOCK_MEMBERS_STORAGE_KEY))) {
    const key = normalizeEmail(member.user.email);
    if (accounts.some((account) => normalizeEmail(account.user.email) === key)) continue;
    accounts.push({ user: member.user, password: null, createdAt: member.createdAt });
  }
}

/** Hạn của link mời đang chờ (chưa dùng, chưa bị thay) của một email; `null` khi không có. */
function pendingInviteExpiry(invites: readonly StoredInvite[], email: string): string | null {
  const pending = invites.find((invite) => invite.email === email && !invite.used && !invite.revoked);
  return pending?.expiresAt ?? null;
}

function toMemberSummary({ user, createdAt }: MockAccount, invites: readonly StoredInvite[]): MemberSummary {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    hasPasskey: user.hasPasskey,
    inviteExpiresAt: user.role === "admin" ? null : pendingInviteExpiry(invites, normalizeEmail(user.email)),
    createdAt: createdAt ?? MOCK_SEED_CREATED_AT,
  };
}

/** Lời lỗi theo trường từ các vấn đề Zod; mỗi trường giữ lời đầu tiên. */
function fieldErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]): CreateMemberFieldErrors {
  const fields: CreateMemberFieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if ((field === "name" || field === "email") && !fields[field]) fields[field] = issue.message;
  }
  return fields;
}

function randomHex(bytes: number): string {
  const values = globalThis.crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Mã tài khoản giả. `getRandomValues` có cả ở trang http qua mạng LAN, khác `randomUUID`. */
function mockUserId(): string {
  return `usr_mock_${randomHex(8)}`;
}

/** Mã mời giả cùng dạng mã thật: 32 byte ngẫu nhiên, base64url không đệm (43 ký tự). */
function mockInviteToken(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function currentOrigin(): string {
  return typeof window === "undefined" ? "http://localhost:3000" : window.location.origin;
}

export interface MockMemberService {
  listMembers(): Promise<ListMembersResult>;
  createMember(request: CreateMemberRequest): Promise<CreateMemberResult>;
  issueInvite(userId: string): Promise<IssueInviteResult>;
  acceptInvite(token: string): Promise<AcceptInviteResult>;
}

/**
 * `GET`/`POST /api/admin/users`, `POST /api/admin/users/{id}/invite` và `POST /api/auth/invite/accept`
 * ở chế độ mock, theo đúng thứ tự kiểm của API: chưa đăng nhập `UNAUTHENTICATED`; đang dùng mật khẩu tạm
 * `PASSWORD_CHANGE_REQUIRED`; không phải Admin `FORBIDDEN`; thân sai `VALIDATION_FAILED`; email đã có
 * (không phân biệt hoa thường) `EMAIL_TAKEN`. Người mới là `member` không mật khẩu, kèm link mời 24 giờ.
 * Danh sách: Admin trước, rồi theo thời điểm tạo tăng dần.
 */
export function createMockMemberService({
  accounts = MOCK_ACCOUNTS,
  now = Date.now,
  delayMs = 0,
  storage = browserStorage,
  newId = mockUserId,
  newToken = mockInviteToken,
  origin = currentOrigin,
}: Pick<MockAuthClientOptions, "now" | "delayMs" | "storage"> & {
  accounts?: MockAccount[];
  newId?: () => string;
  newToken?: () => string;
  origin?: () => string;
} = {}): MockMemberService {
  applyMockMembers(accounts, storage);
  applyMockPasswordOverrides(accounts, storage);

  const wait = async () => {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
  };
  const findAccount = (email: string) => accounts.find((account) => normalizeEmail(account.user.email) === email);
  const readInvites = () => parseStoredInvites(storage.read(MOCK_INVITES_STORAGE_KEY));
  /** Quyền gọi API quản trị; trả mã lỗi nếu bị chặn. */
  const guard = (): AuthErrorCode | undefined => {
    const { sessionEmail } = parseState(storage.read(MOCK_AUTH_STORAGE_KEY));
    const account = sessionEmail ? findAccount(sessionEmail) : undefined;
    if (!account) return "UNAUTHENTICATED";
    if (account.user.mustChangePassword) return "PASSWORD_CHANGE_REQUIRED";
    if (account.user.role !== "admin") return "FORBIDDEN";
    return undefined;
  };
  /** Phát link mới cho một email; link cũ chưa dùng bị thay (quy tắc 9). */
  const issue = (email: string): MemberInvite => {
    const token = newToken();
    const expiresAt = new Date(now() + MOCK_INVITE_TTL_MS).toISOString();
    const invites = readInvites().map((invite) =>
      invite.email === email && !invite.used ? { ...invite, revoked: true } : invite,
    );
    storage.write(MOCK_INVITES_STORAGE_KEY, JSON.stringify([...invites, { token, email, expiresAt, used: false, revoked: false }]));
    return { url: `${origin()}/moi#${token}`, expiresAt };
  };

  return {
    async listMembers() {
      await wait();
      const blocked = guard();
      if (blocked) return rejected(blocked);
      const invites = readInvites();
      const users = accounts
        .map((account) => toMemberSummary(account, invites))
        .sort(
          (a, b) =>
            Number(a.role !== "admin") - Number(b.role !== "admin") ||
            a.createdAt.localeCompare(b.createdAt) ||
            a.id.localeCompare(b.id),
        );
      return { kind: "listed", users };
    },

    async createMember(request) {
      await wait();
      const blocked = guard();
      if (blocked) return rejected(blocked);
      const parsed = CreateMemberRequestSchema.safeParse(request);
      if (!parsed.success) return { kind: "validation-failed", fields: fieldErrors(parsed.error.issues) };
      const { name, email } = parsed.data;
      if (findAccount(email)) return rejected("EMAIL_TAKEN");

      const createdAt = new Date(now()).toISOString();
      const user: SessionUser = { id: newId(), email, name, role: "member", mustChangePassword: false, hasPasskey: false };
      const account: MockAccount = { user, password: null, createdAt };
      accounts.push(account);
      const stored = parseStoredMembers(storage.read(MOCK_MEMBERS_STORAGE_KEY));
      storage.write(MOCK_MEMBERS_STORAGE_KEY, JSON.stringify([...stored, { user, createdAt }]));
      const invite = issue(email);
      return { kind: "created", user: toMemberSummary(account, readInvites()), invite };
    },

    async issueInvite(userId) {
      await wait();
      const blocked = guard();
      if (blocked) return rejected(blocked);
      const account = accounts.find((item) => item.user.id === userId);
      if (!account) return rejected("MEMBER_NOT_FOUND");
      if (account.user.role === "admin") return rejected("CANNOT_INVITE_ADMIN");
      const email = normalizeEmail(account.user.email);
      const invite = issue(email);
      // Mọi phiên của người đó bị thu hồi: phiên giả duy nhất đang là của Admin nên chỉ cần bỏ mật khẩu cũ.
      account.password = null;
      account.user = { ...account.user, mustChangePassword: false };
      const overrides = parseOverrides(storage.read(MOCK_PASSWORD_STORAGE_KEY));
      delete overrides[email];
      storage.write(MOCK_PASSWORD_STORAGE_KEY, JSON.stringify(overrides));
      return { kind: "issued", user: toMemberSummary(account, readInvites()), invite };
    },

    async acceptInvite(token) {
      await wait();
      const invites = readInvites();
      const at = now();
      const match = invites.find(
        (invite) => invite.token === token && !invite.used && !invite.revoked && Date.parse(invite.expiresAt) > at,
      );
      const account = match ? findAccount(match.email) : undefined;
      if (!match || !account) return rejected("INVITE_INVALID");
      storage.write(
        MOCK_INVITES_STORAGE_KEY,
        JSON.stringify(invites.map((invite) => (invite === match ? { ...invite, used: true } : invite))),
      );
      const state = parseState(storage.read(MOCK_AUTH_STORAGE_KEY));
      storage.write(MOCK_AUTH_STORAGE_KEY, JSON.stringify({ ...state, sessionEmail: match.email }));
      return { kind: "accepted", user: { id: account.user.id, name: account.user.name } };
    },
  };
}

// Thành viên đã tạo và mật khẩu đã đổi phải có hiệu lực ngay từ lần đăng nhập đầu sau khi tải lại trang.
applyMockMembers();
applyMockPasswordOverrides();
