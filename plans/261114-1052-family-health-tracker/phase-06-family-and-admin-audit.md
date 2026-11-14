---
title: "Phase 6: Gia đình và chế độ Audit của Admin"
status: todo
priority: P2
effort: "2w"
dependencies: [5]
---

# Phase 6: Gia đình và chế độ Audit của Admin

## Overview

Thêm bảng tổng quan gia đình do từng người tự chọn chia sẻ, chế độ Audit cho Admin xem toàn bộ dữ
liệu của một thành viên ở chế độ chỉ đọc, các công cụ quản trị, và ước tính tuổi sinh học.

Liên kết: [báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md) mục 4.4.

## Key Insights

- Quyền đọc của Admin đã có ở tầng cơ sở dữ liệu từ giai đoạn 2 (chính sách đọc cho
  `app.role = 'admin'`). Giai đoạn này chỉ thêm giao diện và các kiểm tra.
- Quyết định của người dùng: Audit gồm cả hội thoại và ghi nhớ của trợ lý AI, và không ghi nhật ký
  các lần xem.

## Requirements

- [ ] Bảng Gia đình: mỗi thành viên hiện Hồi phục, Giấc ngủ, Strain hôm nay nếu người đó bật chia sẻ; mặc định tắt.
- [ ] Mỗi người chọn chia sẻ theo nhóm: điểm số, giấc ngủ, hoạt động.
- [ ] Chế độ Audit: Admin chọn một thành viên và xem mọi màn hình của họ ở chế độ chỉ đọc, gồm số liệu, nhật ký, hội thoại và ghi nhớ của trợ lý.
- [ ] Trong chế độ Audit luôn có dải báo "Đang xem dữ liệu của <tên>" và nút thoát; mọi nút ghi bị ẩn.
- [ ] Admin không nhắn thay thành viên, không sửa hay xoá dữ liệu, ghi nhớ của họ.
- [ ] Không tạo bảng hay dòng nhật ký nào cho các lần xem.
- [ ] Trang quản trị: danh sách tài khoản, đặt lại mật khẩu, khoá tài khoản, trạng thái và lỗi đồng bộ từng người, lượng dùng AI.
- [ ] Tuổi sinh học và tốc độ lão hoá ước tính, ghi rõ là ước tính.

## Architecture

- Bảng `share_settings(user_id, scores, sleep, activities)`. Bảng Gia đình đọc qua một view chỉ
  trả các cột được bật chia sẻ; chính sách RLS của view cho phép mọi tài khoản đã đăng nhập đọc.
- Chế độ Audit là một tham số phiên phía máy chủ `viewAsUserId`, chỉ được đặt khi vai trò là
  `admin`. Các trang dùng lại nguyên thành phần của người dùng thường nhưng truy vấn với
  `user_id = viewAsUserId`; ngữ cảnh cơ sở dữ liệu vẫn là Admin, nên chính sách ghi (chỉ chủ sở hữu)
  tự chặn mọi thao tác ghi lên dữ liệu của thành viên.
- Trợ lý AI không chạy trong chế độ Audit: đường API trò chuyện từ chối khi có `viewAsUserId`.
- Tuổi sinh học: hàm trong `packages/scoring` từ VO2 max, nhịp tim nghỉ, HRV, giấc ngủ và mức vận
  động trung bình 90 ngày so với chuẩn theo tuổi và giới; lưu `algo_version`.

## Files to Create / Modify

- Modify: `packages/db/` (bảng `share_settings`, view gia đình, migration)
- Create: `apps/web/src/app/toi/gia-dinh/`, `apps/web/src/app/toi/chia-se/`
- Create: `apps/web/src/app/quan-tri/` (tài khoản, đồng bộ, lượng dùng AI, vào chế độ Audit)
- Create: `apps/web/src/lib/view-as.ts`, `apps/web/src/components/audit-banner.tsx`
- Modify: các trang dữ liệu để nhận `viewAsUserId` và ẩn nút ghi
- Modify: `apps/web/src/app/api/agent/chat/route.ts` (từ chối trong chế độ Audit)
- Create: `packages/scoring/src/biological-age.ts` (và test)

## Implementation Steps

1. Sao lưu cơ sở dữ liệu; migration `share_settings` và view gia đình.
2. Dựng màn Chia sẻ và bảng Gia đình.
3. Viết `view-as.ts`: đặt và xoá `viewAsUserId`, kiểm tra vai trò ở phía máy chủ trong mỗi request.
4. Cho các trang dữ liệu nhận `viewAsUserId`; thêm dải báo; ẩn nút ghi.
5. Thêm trang xem hội thoại và ghi nhớ của thành viên cho Admin (chỉ đọc).
6. Viết test: `member` gửi `viewAsUserId` bị từ chối; Admin trong chế độ Audit gọi các đường ghi
   (nhật ký, ghi nhớ, tin nhắn trợ lý) đều bị từ chối; không bảng nào ghi lại lần xem.
7. Dựng trang quản trị tài khoản, trạng thái đồng bộ, lượng dùng AI.
8. Viết `biological-age.ts` cùng unit test; thêm vào màn Thể lực.

## Todo

- [ ] `share_settings` và view gia đình
- [ ] Màn Chia sẻ và bảng Gia đình
- [ ] Cơ chế xem thay và dải báo
- [ ] Xem hội thoại và ghi nhớ ở chế độ chỉ đọc
- [ ] Test phân quyền Audit
- [ ] Trang quản trị
- [ ] Tuổi sinh học

## Success Criteria

- Thành viên chưa bật chia sẻ không xuất hiện số liệu trên bảng Gia đình của người khác.
- Admin xem được mọi màn hình và hội thoại AI của một thành viên; tài khoản `member` thử cùng
  đường dẫn nhận lỗi không có quyền.
- Mọi thao tác ghi của Admin lên dữ liệu thành viên bị từ chối ở cả giao diện lẫn cơ sở dữ liệu
  (có test).
- `pnpm test` qua.

## Risk Assessment

- Sót một trang không nhận `viewAsUserId`: trang đó hiện dữ liệu của chính Admin, không gây rò rỉ;
  kiểm tra bằng danh sách trang trong test Playwright.
- Chuẩn tuổi sinh học thiếu căn cứ cho người lớn tuổi hoặc trẻ em: chỉ hiện cho 18–80 tuổi.

## Security Considerations

- `viewAsUserId` chỉ lưu ở phiên phía máy chủ, không nhận từ tham số URL hay nội dung request của
  trình duyệt mà không kiểm tra vai trò.
- Tài khoản Admin bắt buộc dùng passkey hoặc mật khẩu mạnh, vì tài khoản này đọc được dữ liệu của
  cả nhà.
