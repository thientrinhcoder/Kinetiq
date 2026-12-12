// Bảng của Better Auth (lõi + plugin admin, bearer, passkey) và các cột riêng của Kinetiq.
// Tên thuộc tính phải trùng tên trường Better Auth (camelCase) vì adapter Drizzle tra theo đó;
// tên cột trong Postgres dùng snake_case. Tệp không import tương đối để drizzle-kit nạp được.
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    // Plugin admin.
    role: text("role").notNull().default("member"),
    banned: boolean("banned").notNull().default(false),
    banReason: text("ban_reason"),
    banExpires: timestamptz("ban_expires"),
    // Riêng của Kinetiq.
    /** Đang dùng mật khẩu tạm Admin đặt; phải đổi ở lần đăng nhập kế. */
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    /** Số lần sai mật khẩu trong cửa sổ hiện tại (5 lần trong 15 phút thì khoá). */
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    /** Thời điểm lần sai đầu tiên của cửa sổ 15 phút đang đếm. */
    failedLoginWindowStart: timestamptz("failed_login_window_start"),
    /** Khoá đăng nhập tới thời điểm này; null là không khoá. */
    lockedUntil: timestamptz("locked_until"),
  },
  (t) => [
    check("user_role_check", sql`${t.role} in ('admin', 'member')`),
    check("user_failed_login_count_check", sql`${t.failedLoginCount} >= 0`),
  ],
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamptz("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Plugin admin.
    impersonatedBy: text("impersonated_by"),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamptz("access_token_expires_at"),
    refreshTokenExpiresAt: timestamptz("refresh_token_expires_at"),
    scope: text("scope"),
    /** Băm mật khẩu (scrypt của Better Auth) với providerId = "credential". */
    password: text("password"),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("account_user_id_idx").on(t.userId),
    uniqueIndex("account_provider_account_uidx").on(t.providerId, t.accountId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Plugin passkey (`@better-auth/passkey`). */
export const passkey = pgTable(
  "passkey",
  {
    id: text("id").primaryKey(),
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: boolean("backed_up").notNull(),
    transports: text("transports"),
    createdAt: timestamptz("created_at").defaultNow(),
    aaguid: text("aaguid"),
  },
  (t) => [
    index("passkey_user_id_idx").on(t.userId),
    uniqueIndex("passkey_credential_id_uidx").on(t.credentialID),
  ],
);

/**
 * Bộ đếm sai mật khẩu cho email KHÔNG có tài khoản, cùng ý nghĩa với ba cột đếm của `user`. Nhờ đó
 * email lạ nhận `attemptsRemaining` và bị khoá y hệt tài khoản thật, không lộ email có tồn tại.
 * Không thuộc Better Auth; dòng hết hạn được dọn khi ghi lần sai kế tiếp.
 */
export const loginThrottle = pgTable(
  "login_throttle",
  {
    /** Email đã trim và chuyển chữ thường. */
    email: text("email").primaryKey(),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    failedLoginWindowStart: timestamptz("failed_login_window_start"),
    lockedUntil: timestamptz("locked_until"),
  },
  (t) => [check("login_throttle_failed_login_count_check", sql`${t.failedLoginCount} >= 0`)],
);

/**
 * Link mời thành viên (docs/auth-account-rules.md, quy tắc 8 và 9): chỉ lưu SHA-256 của mã, dùng một
 * lần, hết hạn sau 24 giờ. Mỗi thành viên có tối đa một link còn hiệu lực (index unique một phần).
 * Không thuộc Better Auth; được đọc khi nhận link, trước khi có phiên, nên không bật RLS.
 */
export const memberInvite = pgTable(
  "member_invite",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** SHA-256 (hex) của mã trong link; mã gốc không bao giờ lưu. */
    tokenHash: text("token_hash").notNull().unique(),
    /** Admin tạo link; null khi Admin đó đã bị xoá. */
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
    /** Thời điểm người nhận mở link thành công. */
    usedAt: timestamptz("used_at"),
    /** Thời điểm link bị thay bằng link mới. */
    revokedAt: timestamptz("revoked_at"),
  },
  (t) => [
    index("member_invite_user_id_idx").on(t.userId),
    uniqueIndex("member_invite_one_active_per_user_uidx")
      .on(t.userId)
      .where(sql`${t.usedAt} is null and ${t.revokedAt} is null`),
    check("member_invite_expiry_check", sql`${t.expiresAt} > ${t.createdAt}`),
  ],
);

/** Toàn bộ bảng auth, truyền thẳng cho `drizzleAdapter(db, { schema: authSchema })`. */
export const authSchema = { user, session, account, verification, passkey };
