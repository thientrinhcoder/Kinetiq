import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { readStorage, writeStorage } from "@/lib/pwa/safe-storage";
import { authRequest, type AuthFetch } from "./http";
import type { AuthFailure } from "./types";

/*
 * Passkey qua plugin `@better-auth/passkey` của apps/api, gọi thẳng endpoint (không thêm thư viện):
 * - `GET  /api/auth/passkey/generate-authenticate-options` → `navigator.credentials.get`
 *   → `POST /api/auth/passkey/verify-authentication { response }` (tạo phiên cookie).
 * - `GET  /api/auth/passkey/generate-register-options` → `navigator.credentials.create`
 *   → `POST /api/auth/passkey/verify-registration { response, name }` (cần phiên).
 * - `GET  /api/auth/passkey/list-user-passkeys`, `POST /api/auth/passkey/delete-passkey { id }`.
 * Máy chủ trả tuỳ chọn WebAuthn dạng JSON (base64url); trình duyệt mới có sẵn
 * `parse…OptionsFromJSON`/`toJSON()`, trình duyệt cũ hơn dùng bộ chuyển đổi bên dưới.
 */

const PASSKEY_PATH = "/api/auth/passkey";

/** Một passkey trong danh sách của `/toi`. Better Auth không ghi lần dùng cuối nên không có `lastUsedAt`. */
export interface PasskeySummary {
  id: string;
  name: string;
  createdAt: Date;
}

/** `aborted`: yêu cầu bị huỷ bằng `signal` (rời trang, bấm nút passkey), không báo gì cho người dùng. */
export type PasskeySignInResult =
  | { kind: "signed-in" }
  | { kind: "cancelled" }
  | { kind: "unsupported" }
  | { kind: "aborted" }
  | { kind: "failed" }
  | AuthFailure;

export type PasskeyAddResult =
  | { kind: "added" }
  | { kind: "cancelled" }
  | { kind: "unsupported" }
  | { kind: "failed" }
  | AuthFailure;

export type PasskeyListResult = { kind: "listed"; passkeys: PasskeySummary[] } | AuthFailure;

export type PasskeyRemoveResult = { kind: "removed" } | AuthFailure;

export interface PasskeySignInOptions {
  /** Yêu cầu chạy nền cho gợi ý passkey trong ô email (conditional mediation). */
  conditional?: boolean;
  signal?: AbortSignal;
}

/** Cùng một giao diện cho API thật và chế độ mock. */
export interface PasskeyClient {
  /** Trình duyệt có WebAuthn. Đồng bộ để dùng trong `useSyncExternalStore`. */
  isSupported(): boolean;
  /** Trình duyệt gợi ý được passkey ngay trong ô `autocomplete="username webauthn"`. */
  isConditionalAvailable(): Promise<boolean>;
  signIn(options?: PasskeySignInOptions): Promise<PasskeySignInResult>;
  add(name: string): Promise<PasskeyAddResult>;
  list(): Promise<PasskeyListResult>;
  remove(id: string): Promise<PasskeyRemoveResult>;
}

// ---------------------------------------------------------------------------------------------
// base64url và chuyển đổi tuỳ chọn WebAuthn

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function bytesToBase64Url(data: ArrayBuffer | ArrayBufferView): string {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeDescriptors(value: unknown): PublicKeyCredentialDescriptor[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter(isRecord).map((descriptor) => ({
    ...(descriptor as object),
    type: "public-key",
    id: base64UrlToBytes(String(descriptor.id)),
  })) as PublicKeyCredentialDescriptor[];
}

type JsonParsers = {
  parseCreationOptionsFromJSON?: (options: unknown) => PublicKeyCredentialCreationOptions;
  parseRequestOptionsFromJSON?: (options: unknown) => PublicKeyCredentialRequestOptions;
};

function nativeParsers(): JsonParsers {
  return typeof PublicKeyCredential === "undefined" ? {} : (PublicKeyCredential as unknown as JsonParsers);
}

/** JSON của `generate-register-options` → tuỳ chọn cho `navigator.credentials.create`. */
export function toCreationOptions(json: unknown): PublicKeyCredentialCreationOptions {
  if (!isRecord(json) || typeof json.challenge !== "string" || !isRecord(json.user)) {
    throw new TypeError("Tuỳ chọn tạo passkey không hợp lệ");
  }
  const native = nativeParsers().parseCreationOptionsFromJSON;
  if (native) return native(json);
  const user = json.user;
  return {
    ...(json as object),
    challenge: base64UrlToBytes(json.challenge),
    user: { ...(user as object), id: base64UrlToBytes(String(user.id)) },
    excludeCredentials: decodeDescriptors(json.excludeCredentials),
  } as unknown as PublicKeyCredentialCreationOptions;
}

/** JSON của `generate-authenticate-options` → tuỳ chọn cho `navigator.credentials.get`. */
export function toRequestOptions(json: unknown): PublicKeyCredentialRequestOptions {
  if (!isRecord(json) || typeof json.challenge !== "string") {
    throw new TypeError("Tuỳ chọn đăng nhập passkey không hợp lệ");
  }
  const native = nativeParsers().parseRequestOptionsFromJSON;
  if (native) return native(json);
  return {
    ...(json as object),
    challenge: base64UrlToBytes(json.challenge),
    allowCredentials: decodeDescriptors(json.allowCredentials),
  } as unknown as PublicKeyCredentialRequestOptions;
}

type CredentialLike = {
  id: string;
  rawId: ArrayBuffer;
  type: string;
  authenticatorAttachment?: string | null;
  response: AuthenticatorResponse & {
    attestationObject?: ArrayBuffer;
    authenticatorData?: ArrayBuffer;
    signature?: ArrayBuffer;
    userHandle?: ArrayBuffer | null;
    getTransports?: () => string[];
  };
  getClientExtensionResults?: () => unknown;
  toJSON?: () => unknown;
};

/** Credential trả về từ WebAuthn → JSON gửi cho `verify-*` của máy chủ. */
export function credentialToJSON(credential: Credential): unknown {
  const value = credential as unknown as CredentialLike;
  if (typeof value.toJSON === "function") return value.toJSON();
  const { response } = value;
  const encoded: JsonRecord = { clientDataJSON: bytesToBase64Url(response.clientDataJSON) };
  if (response.attestationObject) {
    encoded.attestationObject = bytesToBase64Url(response.attestationObject);
    encoded.transports = response.getTransports?.() ?? [];
  }
  if (response.authenticatorData) encoded.authenticatorData = bytesToBase64Url(response.authenticatorData);
  if (response.signature) encoded.signature = bytesToBase64Url(response.signature);
  if (response.userHandle) encoded.userHandle = bytesToBase64Url(response.userHandle);
  return {
    id: value.id,
    rawId: bytesToBase64Url(value.rawId),
    type: value.type,
    authenticatorAttachment: value.authenticatorAttachment ?? undefined,
    response: encoded,
    clientExtensionResults: value.getClientExtensionResults?.() ?? {},
  };
}

// ---------------------------------------------------------------------------------------------
// Phân loại lỗi và tên mặc định

export type WebAuthnErrorKind = "aborted" | "cancelled" | "unsupported" | "failed";

/**
 * Lỗi của `navigator.credentials.create/get`. `NotAllowedError` là người dùng huỷ hoặc hết giờ;
 * `SecurityError` nghĩa là origin không khớp rpID (ví dụ mở qua http://<ip>), coi như máy không hỗ trợ.
 */
export function classifyWebAuthnError(error: unknown, signal?: AbortSignal): WebAuthnErrorKind {
  if (signal?.aborted) return "aborted";
  const name = error instanceof Error || isRecord(error) ? String((error as { name?: unknown }).name) : "";
  switch (name) {
    case "NotAllowedError":
    case "AbortError":
      return "cancelled";
    case "NotSupportedError":
    case "SecurityError":
      return "unsupported";
    default:
      return "failed";
  }
}

/** Tên đặt cho passkey mới theo thiết bị, để danh sách trong `/toi` phân biệt được. */
export function defaultPasskeyName(userAgent: string, maxTouchPoints?: number): string {
  if (/iPhone|iPod/.test(userAgent)) return "iPhone";
  if (/iPad/.test(userAgent) || (userAgent.includes("Macintosh") && (maxTouchPoints ?? 0) > 1)) return "iPad";
  if (userAgent.includes("Macintosh")) return "Mac";
  if (userAgent.includes("Android")) return "Điện thoại Android";
  if (userAgent.includes("Windows")) return "Máy Windows";
  if (userAgent.includes("CrOS")) return "Chromebook";
  if (userAgent.includes("Linux")) return "Máy Linux";
  return "Thiết bị này";
}

/** Đọc từ trình duyệt rồi gọi `defaultPasskeyName`. Chỉ gọi ở client. */
export function readDefaultPasskeyName(): string {
  return defaultPasskeyName(navigator.userAgent, navigator.maxTouchPoints);
}

function toSummary(value: unknown): PasskeySummary | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  const name = typeof value.name === "string" && value.name.trim() !== "" ? value.name : "Passkey";
  // Better Auth luôn trả `createdAt` (chuỗi ISO); thiếu hoặc hỏng thì vẫn giữ dòng để xoá được.
  const parsed = typeof value.createdAt === "string" ? Date.parse(value.createdAt) : Number.NaN;
  return { id: value.id, name, createdAt: new Date(Number.isNaN(parsed) ? 0 : parsed) };
}

// ---------------------------------------------------------------------------------------------
// Banner gợi ý cho Admin: trạng thái ẩn lưu theo user id

export const PASSKEY_BANNER_DISMISSED_PREFIX = "kinetiq.passkeyBanner.dismissed.";

export function isPasskeyBannerDismissed(userId: string): boolean {
  return readStorage(`${PASSKEY_BANNER_DISMISSED_PREFIX}${userId}`) !== null;
}

export function dismissPasskeyBanner(userId: string, now: number = Date.now()): void {
  writeStorage(`${PASSKEY_BANNER_DISMISSED_PREFIX}${userId}`, String(now));
}

// ---------------------------------------------------------------------------------------------
// Client

export interface WebAuthnBridge {
  supported(): boolean;
  conditionalAvailable(): Promise<boolean>;
  create(options: CredentialCreationOptions): Promise<Credential | null>;
  get(options: CredentialRequestOptions): Promise<Credential | null>;
}

const browserWebAuthn: WebAuthnBridge = {
  supported: () =>
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials?.get === "function",
  conditionalAvailable: async () => {
    if (!browserWebAuthn.supported()) return false;
    const check = (PublicKeyCredential as { isConditionalMediationAvailable?: () => Promise<boolean> })
      .isConditionalMediationAvailable;
    try {
      return check ? await check.call(PublicKeyCredential) : false;
    } catch {
      return false;
    }
  },
  create: (options) => navigator.credentials.create(options),
  get: (options) => navigator.credentials.get(options),
};

export function createApiPasskeyClient({
  webAuthn = browserWebAuthn,
  fetch: fetchImpl,
}: { webAuthn?: WebAuthnBridge; fetch?: AuthFetch } = {}): PasskeyClient {
  return {
    isSupported: () => webAuthn.supported(),
    isConditionalAvailable: () => webAuthn.conditionalAvailable(),

    async signIn({ conditional = false, signal } = {}) {
      if (!webAuthn.supported()) return { kind: "unsupported" };
      const options = await authRequest("GET", `${PASSKEY_PATH}/generate-authenticate-options`, {
        context: "session",
        fetch: fetchImpl,
      });
      if (signal?.aborted) return { kind: "aborted" };
      if (!options.ok) return options.failure;

      let credential: Credential | null;
      try {
        credential = await webAuthn.get({
          publicKey: toRequestOptions(options.body),
          signal,
          ...(conditional ? { mediation: "conditional" as CredentialMediationRequirement } : {}),
        });
      } catch (error) {
        return { kind: classifyWebAuthnError(error, signal) };
      }
      if (signal?.aborted) return { kind: "aborted" };
      if (!credential) return { kind: "cancelled" };

      // Lỗi xác minh (passkey đã bị xoá trên máy chủ, chữ ký sai) không mang mã của hợp đồng.
      const verify = await authRequest("POST", `${PASSKEY_PATH}/verify-authentication`, {
        body: { response: credentialToJSON(credential) },
        context: "session",
        fetch: fetchImpl,
      });
      return verify.ok ? { kind: "signed-in" } : verify.failure;
    },

    async add(name) {
      if (!webAuthn.supported()) return { kind: "unsupported" };
      const options = await authRequest("GET", `${PASSKEY_PATH}/generate-register-options`, {
        context: "session",
        fetch: fetchImpl,
      });
      if (!options.ok) return options.failure;

      let credential: Credential | null;
      try {
        credential = await webAuthn.create({ publicKey: toCreationOptions(options.body) });
      } catch (error) {
        const kind = classifyWebAuthnError(error);
        return { kind: kind === "aborted" ? "cancelled" : kind };
      }
      if (!credential) return { kind: "cancelled" };

      const verify = await authRequest("POST", `${PASSKEY_PATH}/verify-registration`, {
        body: { response: credentialToJSON(credential), name },
        context: "session",
        fetch: fetchImpl,
      });
      return verify.ok ? { kind: "added" } : verify.failure;
    },

    async list() {
      const response = await authRequest("GET", `${PASSKEY_PATH}/list-user-passkeys`, { context: "session", fetch: fetchImpl });
      if (!response.ok) return response.failure;
      if (!Array.isArray(response.body)) return { kind: "unavailable", status: response.status };
      const passkeys = response.body.map(toSummary).filter((item): item is PasskeySummary => item !== null);
      return { kind: "listed", passkeys };
    },

    async remove(id) {
      const response = await authRequest("POST", `${PASSKEY_PATH}/delete-passkey`, {
        body: { id },
        context: "session",
        fetch: fetchImpl,
      });
      return response.ok ? { kind: "removed" } : response.failure;
    },
  };
}

/**
 * Chế độ mock không có máy chủ WebAuthn: mọi thao tác passkey báo `unsupported`, danh sách rỗng.
 * Màn đăng nhập hiện "Thiết bị này chưa hỗ trợ passkey…", banner Admin không hiện.
 */
export function createMockPasskeyClient(): PasskeyClient {
  return {
    isSupported: () => false,
    isConditionalAvailable: async () => false,
    signIn: async () => ({ kind: "unsupported" }),
    add: async () => ({ kind: "unsupported" }),
    list: async () => ({ kind: "listed", passkeys: [] }),
    remove: async () => ({ kind: "unavailable" }),
  };
}

let passkeyClient: PasskeyClient | undefined;

export function getPasskeyClient(): PasskeyClient {
  passkeyClient ??= DATA_SOURCE_KIND === "mock" ? createMockPasskeyClient() : createApiPasskeyClient();
  return passkeyClient;
}
