# Kịch bản kiểm thử tay: không có bộ chọn thành viên trên màn Hôm nay (#75)

Quyết định: [`reports/po-member-picker.md`](../reports/po-member-picker.md). Bộ chọn thành viên chỉ hiện
cho chủ gia đình đã có ít nhất một thành viên khác, và được làm ở E9. Trong E4, màn `/` không hiện bộ chọn
cho bất kỳ tài khoản nào; đầu trang chỉ có chữ "Kinetiq".

## Chuẩn bị

1. Bản production trên cổng 4853 (`pnpm --filter @kinetiq/web start -p 4853`), API cổng 4852, database
   `kinetiq_e4_qaui`.
2. Ba tài khoản, mật khẩu chỉ ở tệp tạm quyền 600 ngoài repo, không in:
   - `member` có dữ liệu: tạo qua `POST /api/admin/users` (Admin), đổi mật khẩu tạm qua `POST /api/me/password`;
   - `member` không có gia đình: tạo theo cùng cách;
   - Admin: `seed:admin`.
3. Cookie phiên đưa vào trình duyệt từ tệp jar curl, không chụp cookie lên ảnh hay log.

## Ca kiểm

| Mã | Tài khoản | Bước | Kết quả mong đợi |
|---|---|---|---|
| MT-75-01 | Chủ gia đình có ít nhất một thành viên khác | Mở `/` ở 402×874 | **Chưa chạy ở E4**: cần tạo gia đình và mời thành viên, luồng này thuộc E9. Khi E9 xong, ca này kiểm bộ chọn hiện |
| MT-75-02 | Người có vai trò `member`, đã có dữ liệu | Mở `/`, đo `combobox`, `listbox`, `select` và chữ "thành viên" trong đầu trang | 0 phần tử, không có chữ "thành viên" trong đầu trang; đầu trang chỉ có "Kinetiq" |
| MT-75-03 | Người chưa có gia đình | Như MT-75-02 | Như MT-75-02 |
| MT-75-04 | Admin hệ thống | Như MT-75-02 | Như MT-75-02 |

Kết quả ghi trong `evidence/76/MT-76-25-*.json` (cùng đo DOM với MT-76-25) và `evidence/76/MT-76-25-402x874.png`.
Lần chạy E4: MT-75-02, MT-75-03, MT-75-04 đạt; MT-75-01 chưa chạy.
