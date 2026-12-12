import {
  AcceptInviteRequestSchema,
  AuthApiErrorSchema,
  ChangePasswordRequestSchema,
  MeResponseSchema,
  accountLockedMessage,
  invalidCredentialsMessage,
} from "../auth.js";

/** Admin đã có passkey, đăng nhập bình thường. */
export const meAdminFixture = MeResponseSchema.parse({
  user: {
    id: "usr_7Hq2mK9pXa4LzR1c",
    email: "admin@kinetiq.local",
    name: "Nguyễn Minh Anh",
    role: "admin",
    mustChangePassword: false,
    hasPasskey: true,
  },
});

/** Tài khoản cũ vừa được Admin đặt mật khẩu tạm, chưa có passkey. */
export const meMemberMustChangePasswordFixture = MeResponseSchema.parse({
  user: {
    id: "usr_3Fd8Wn5tQy6VbE2k",
    email: "lan.tran@kinetiq.local",
    name: "Trần Thị Lan",
    role: "member",
    mustChangePassword: true,
    hasPasskey: false,
  },
});

export const changePasswordRequestFixture = ChangePasswordRequestSchema.parse({
  currentPassword: "TamThoi2026a",
  newPassword: "BuoiSang07giay",
});

/** Thành viên vừa vào bằng link mời, chưa tạo passkey: mọi API khác trả `PASSKEY_REQUIRED`. */
export const meMemberNeedsPasskeyFixture = MeResponseSchema.parse({
  user: {
    id: "usr_9Kp4Rt2nWx7HcM5a",
    email: "khoi.nguyen@kinetiq.local",
    name: "Nguyễn Minh Khôi",
    role: "member",
    mustChangePassword: false,
    hasPasskey: false,
  },
});

export const acceptInviteRequestFixture = AcceptInviteRequestSchema.parse({
  token: "q8Zt3VbN1xR7mK2pL9sW4yHc6Fj0Ud5Ga_EiOn-Te3A",
});

export const invalidCredentialsErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "INVALID_CREDENTIALS", message: invalidCredentialsMessage(), details: { attemptsRemaining: 3 } },
});

/** Lần sai thứ 4 trong cửa sổ 15 phút: cảnh báo còn 1 lần thử. */
export const invalidCredentialsLastAttemptErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "INVALID_CREDENTIALS", message: invalidCredentialsMessage(1), details: { attemptsRemaining: 1 } },
});

/** Đang khoá, còn 690 giây (hiển thị 12 phút). */
export const accountLockedErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "ACCOUNT_LOCKED", message: accountLockedMessage(690), details: { retryAfterSeconds: 690 } },
});

export const passwordChangeRequiredErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "PASSWORD_CHANGE_REQUIRED", message: "Bạn cần đặt mật khẩu mới trước khi tiếp tục." },
});

export const weakPasswordErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "WEAK_PASSWORD", message: "Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số." },
});

export const unauthenticatedErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "UNAUTHENTICATED", message: "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại." },
});

export const forbiddenErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "FORBIDDEN", message: "Bạn không có quyền thực hiện thao tác này." },
});

export const wrongCurrentPasswordErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "WRONG_CURRENT_PASSWORD", message: "Mật khẩu hiện tại không đúng." },
});

export const memberNotFoundErrorFixture = AuthApiErrorSchema.parse({
  error: { code: "MEMBER_NOT_FOUND", message: "Không tìm thấy thành viên có email này trong gia đình." },
});
