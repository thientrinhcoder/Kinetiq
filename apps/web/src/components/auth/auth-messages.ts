/*
 * Lời hiển thị cho đăng nhập và tài khoản. Câu nào có trong docs/auth-account-rules.md thì chép
 * nguyên văn từ đó; sửa quy tắc phải sửa tài liệu trước. Câu còn lại là lời giao diện của màn.
 */

/** Số phút còn khoá, làm tròn lên: 690 giây → 12. Không âm. */
export function lockMinutes(retryAfterSeconds: number): number {
  if (!Number.isFinite(retryAfterSeconds) || retryAfterSeconds <= 0) return 0;
  return Math.ceil(retryAfterSeconds / 60);
}

export const AUTH_MESSAGES = {
  invalidCredentials: "Email hoặc mật khẩu không đúng.",
  invalidCredentialsLastTry:
    "Email hoặc mật khẩu không đúng. Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.",
  /** Câu thứ hai của `invalidCredentialsLastTry`, khi hiện tách thành dòng mô tả. */
  lastTryHint: "Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.",
  accountLocked: (minutes: number) =>
    `Tài khoản tạm khoá do nhập sai nhiều lần. Thử lại sau ${minutes} phút.`,
  passwordChangeRequired: "Bạn cần đặt mật khẩu mới trước khi tiếp tục.",
  weakPassword: "Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số.",
  unauthenticated: "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.",
  forbidden: "Bạn không có quyền thực hiện thao tác này.",
  passkeyCancelled: "Đã huỷ đăng nhập bằng passkey.",
  passkeyUnsupported: "Thiết bị này chưa hỗ trợ passkey. Hãy đăng nhập bằng mật khẩu.",

  offlineTitle: "Bạn đang ngoại tuyến",
  offlineDescription: "Cần kết nối mạng để tiếp tục. Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.",
  /** Máy chủ lỗi hoặc trả lỗi không nhận ra; cùng câu với lỗi chung của `@/lib/api`. */
  unavailable: "Đã có lỗi xảy ra. Vui lòng thử lại sau.",
  lockExpired: "Đã hết thời gian khoá. Bạn có thể đăng nhập lại.",
  emailRequired: "Nhập email của bạn.",
  passwordRequired: "Nhập mật khẩu.",
  currentPasswordRequired: "Nhập mật khẩu hiện tại.",
  currentPasswordWrong: "Mật khẩu hiện tại không đúng.",
  newPasswordRequired: "Nhập mật khẩu mới.",
  confirmPasswordRequired: "Nhập lại mật khẩu mới.",
  passwordMismatch: "Mật khẩu nhập lại chưa khớp.",
  passwordChanged: "Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.",
  forgotPassword: "Quên mật khẩu? Nhờ Admin đặt lại cho bạn.",
  memberEmailRequired: "Nhập email của thành viên.",
  memberNotFound: "Không tìm thấy thành viên có email này trong gia đình.",
  temporaryPasswordRequired: "Nhập mật khẩu tạm.",
  newPasswordSameAsCurrent: "Mật khẩu mới phải khác mật khẩu hiện tại.",
  cannotResetOwnPassword: "Bạn không thể tự đặt lại mật khẩu của mình ở đây. Hãy dùng mục Đổi mật khẩu.",
  passkeyAddCancelled: "Đã huỷ thêm passkey.",
  passkeyAddUnsupported: "Thiết bị này chưa hỗ trợ passkey.",
  passkeyAddFailed: "Chưa thêm được passkey. Hãy thử lại sau ít phút.",
} as const;
