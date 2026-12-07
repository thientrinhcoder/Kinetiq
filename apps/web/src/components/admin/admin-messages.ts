/*
 * Lời giao diện của màn Quản trị gia đình. Câu lỗi `EMAIL_TAKEN` chép nguyên văn từ hợp đồng API
 * của F1.3 (docs/auth-account-rules.md sau khi luồng BE merge).
 */

/** Họ tên tối đa 80 ký tự sau khi bỏ khoảng trắng hai đầu, như máy chủ kiểm. */
export const MEMBER_NAME_MAX_LENGTH = 80;

export const ADMIN_MESSAGES = {
  pageTitle: "Quản trị gia đình",
  pageDescription: "Thêm người thân vào Kinetiq và xem ai đã có tài khoản.",

  createTitle: "Thêm thành viên",
  createDescription: "Tài khoản mới luôn là Thành viên. Thành viên sẽ phải đặt mật khẩu mới ở lần đăng nhập đầu.",
  noPublicSignUp: "Chỉ Admin thêm được thành viên; Kinetiq không có trang đăng ký.",
  nameRequired: "Nhập họ tên của thành viên.",
  nameTooLong: `Họ tên tối đa ${MEMBER_NAME_MAX_LENGTH} ký tự.`,
  emailInvalid: "Email chưa đúng định dạng, ví dụ lan.tran@kinetiq.local.",
  emailTaken: "Email này đã có tài khoản trong gia đình.",
  validationFailed: "Thông tin chưa hợp lệ. Kiểm tra lại các ô được đánh dấu.",
  passwordGenerated: "Đã tạo mật khẩu tạm mới và hiện trong ô.",
  created: (name: string, email: string) => `Đã tạo tài khoản cho ${name} (${email}).`,
  createdHint: "Gửi mật khẩu tạm cho họ qua kênh riêng.",

  listTitle: (count?: number) => (count === undefined ? "Thành viên" : `Thành viên (${count})`),
  listLabel: "Tài khoản trong gia đình",
  listLoading: "Đang tải danh sách thành viên…",
  listErrorTitle: "Không tải được danh sách thành viên",
  listErrorDescription: "Máy chủ Kinetiq chưa phản hồi. Hãy thử lại sau ít phút.",
  listEmptyTitle: "Chưa có thành viên nào",
  listEmptyDescription: "Gia đình mới có Admin. Thêm người thân ở mục Thêm thành viên để họ đăng nhập được.",
  roleAdmin: "Admin",
  roleMember: "Thành viên",
  pendingPassword: "Chờ đổi mật khẩu",
  justAdded: "Vừa thêm",
  createdOn: (date: string) => `Tạo ngày ${date}`,

  forbiddenTitle: "Bạn không có quyền xem trang này",
  forbiddenDescription:
    "Quản trị gia đình chỉ dành cho Admin. Cần thêm người thân vào Kinetiq thì hãy nhờ Admin của gia đình.",
  backToToday: "Về Hôm nay",
} as const;
