/*
 * Lời giao diện của màn Quản trị gia đình. Câu lỗi của API (`EMAIL_TAKEN`, `MEMBER_NOT_FOUND`…) chép
 * nguyên văn từ docs/auth-account-rules.md.
 */
import { formatDate, formatTime } from "@/lib/format";

/** Họ tên tối đa 80 ký tự sau khi bỏ khoảng trắng hai đầu, như máy chủ kiểm. */
export const MEMBER_NAME_MAX_LENGTH = 80;

export const ADMIN_MESSAGES = {
  pageTitle: "Quản trị gia đình",
  pageDescription: "Thêm người thân vào Kinetiq và xem ai đã có tài khoản.",

  createTitle: "Thêm thành viên",
  createDescription:
    "Tài khoản mới luôn là Thành viên và không có mật khẩu. Bạn nhận một link mời để gửi cho người đó qua Zalo hoặc tin nhắn.",
  noPublicSignUp: "Chỉ Admin thêm được thành viên; Kinetiq không có trang đăng ký.",
  nameRequired: "Nhập họ tên của thành viên.",
  nameTooLong: `Họ tên tối đa ${MEMBER_NAME_MAX_LENGTH} ký tự.`,
  emailInvalid: "Email chưa đúng định dạng, ví dụ lan.tran@kinetiq.local.",
  emailTaken: "Email này đã có tài khoản trong gia đình.",
  validationFailed: "Thông tin chưa hợp lệ. Kiểm tra lại các ô được đánh dấu.",
  created: (name: string, email: string) => `Đã tạo tài khoản cho ${name} (${email}).`,
  createdHint: "Gửi link này cho họ qua Zalo hoặc tin nhắn. Họ mở link, tạo passkey bằng Face ID hoặc vân tay là vào được.",
  inviteLinkLabel: "Link mời",
  inviteOneTime: "Link chỉ dùng được một lần.",
  copyLink: "Sao chép link",
  copiedLink: "Đã chép",
  copyLinkFailed: "Trình duyệt không cho chép tự động. Hãy chọn link rồi chép tay.",
  /** Ví dụ "Hết hạn lúc 22:45 ngày 12/12/2026". */
  inviteExpiresAt: (iso: string) => `Hết hạn lúc ${formatTime(new Date(iso))} ngày ${formatDate(new Date(iso))}`,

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
  hasPasskey: "Có passkey",
  noPasskey: "Chưa có passkey",
  invitePending: "Link chờ dùng",
  inviteExpired: "Link hết hạn",
  /** Dòng phụ của thành viên còn link chờ, ví dụ "Link mời hết hạn lúc 22:45 ngày 12/12/2026". */
  inviteRowExpiry: (iso: string, expired: boolean) =>
    `Link mời ${expired ? "đã hết hạn" : "hết hạn"} lúc ${formatTime(new Date(iso))} ngày ${formatDate(new Date(iso))}`,
  reissueAction: "Tạo link mới",
  reissueConfirmTitle: (name: string) => `Tạo link mời mới cho ${name}?`,
  reissueConfirmBody:
    "Người này sẽ bị đăng xuất khỏi mọi thiết bị, link cũ chưa dùng hết hiệu lực. Passkey đã tạo vẫn giữ nguyên. Dùng khi họ mất máy hoặc link cũ đã hết hạn.",
  reissueConfirm: "Tạo link và đăng xuất",
  reissueCancel: "Để sau",
  reissuing: "Đang tạo link…",
  reissued: (name: string) => `Đã tạo link mới cho ${name}. Gửi link này cho họ.`,
  reissueMemberNotFound: "Không tìm thấy thành viên này trong gia đình.",
  reissueAdmin: "Tài khoản Admin đăng nhập bằng mật khẩu hoặc passkey, không dùng link mời.",
  justAdded: "Vừa thêm",
  createdOn: (date: string) => `Tạo ngày ${date}`,

  forbiddenTitle: "Bạn không có quyền xem trang này",
  forbiddenDescription:
    "Quản trị gia đình chỉ dành cho Admin. Cần thêm người thân vào Kinetiq thì hãy nhờ Admin của gia đình.",
  backToToday: "Về Hôm nay",
} as const;
