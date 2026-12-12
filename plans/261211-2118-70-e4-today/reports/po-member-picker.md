# PO: bộ chọn thành viên trên màn Hôm nay (#75)

Ngày: 11/12/2026 · Trạng thái: chốt theo quyết định ngày 06/12/2026.

## Quyết định

Bộ chọn thành viên trên màn Hôm nay chỉ hiện cho **chủ gia đình** (`family_members.role = owner`) khi
gia đình có ít nhất một thành viên khác. Bộ chọn được làm ở E9 (F9.x). Epic E4 không render bộ chọn
cho bất kỳ ai; đầu trang chỉ giữ chỗ ảnh đại diện theo [app-frame](../../../docs/design/app-frame.md).

## Ai thấy gì

| Vai trò | Thấy bộ chọn |
|---|---|
| Chủ gia đình có ít nhất một thành viên | Có (từ E9) |
| Chủ gia đình chưa mời ai | Không |
| `member` | Không |
| Người chưa có gia đình | Không |
| Admin hệ thống | Không |

## Lý do

Admin hệ thống chỉ quản lý tài khoản và không đọc dữ liệu sức khoẻ của người khác (RLS, F1.1). Người
xem dữ liệu của thành viên là chủ gia đình, ở chế độ chỉ đọc. Tên issue #75 còn ghi "Admin" vì viết
trước ngày 06/12/2026; báo cáo [brainstorm 06/12/2026](../../reports/brainstorm-261206-1256-self-signup-and-family-roles.md)
và backlog đã đổi sang chủ gia đình.

## Hệ quả cho E4

Thiết kế (#76) và giao diện (#77, #78) không vẽ và không dựng bộ chọn. Màn Hôm nay luôn hiển thị dữ
liệu của chính người đang đăng nhập.
