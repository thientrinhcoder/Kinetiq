---
title: "Phase 6: Gia đình, chế độ xem thay và quản trị"
status: todo
priority: P2
effort: "2w"
dependencies: [5]
---

# Phase 6: Gia đình, chế độ xem thay và quản trị

## Overview

Thêm bảng tổng quan gia đình do từng người tự chọn chia sẻ, chế độ xem thay cho chủ gia đình xem
toàn bộ dữ liệu của một thành viên ở chế độ chỉ đọc, trang quản trị tài khoản cho Admin, và ước
tính tuổi sinh học.

Liên kết: [báo cáo 06/12/2026](../reports/brainstorm-261206-1256-self-signup-and-family-roles.md).

## Key Insights

- Quyền đọc của chủ gia đình đã có ở tầng cơ sở dữ liệu từ giai đoạn 2 (chính sách đọc theo quan
  hệ gia đình). Giai đoạn này chỉ thêm giao diện và các kiểm tra.
- Quyết định của chủ dự án: xem thay gồm cả hội thoại và ghi nhớ của trợ lý AI, không ghi nhật ký
  các lần xem; Admin hệ thống không đọc dữ liệu sức khoẻ.

## Requirements

- [ ] Bảng Gia đình: mỗi thành viên hiện Hồi phục, Giấc ngủ, Strain hôm nay nếu người đó bật chia sẻ; mặc định tắt.
- [ ] Mỗi người chọn chia sẻ theo nhóm: điểm số, giấc ngủ, hoạt động. Chia sẻ áp cho thành viên xem lẫn nhau; chủ gia đình luôn thấy đủ.
- [ ] Chế độ xem thay: chủ gia đình chọn một thành viên và xem mọi màn hình của họ ở chế độ chỉ đọc, gồm số liệu, nhật ký, hội thoại và ghi nhớ của trợ lý.
- [ ] Trong chế độ xem thay luôn có dải báo "Đang xem dữ liệu của <tên>" và nút thoát; mọi nút ghi bị ẩn.
- [ ] Chủ gia đình không nhắn thay thành viên, không sửa hay xoá dữ liệu, ghi nhớ của họ.
- [ ] Không tạo bảng hay dòng nhật ký nào cho các lần xem.
- [ ] Trang quản trị của Admin: danh sách tài khoản (tên, email, cách đăng nhập, ngày đăng ký, lần đăng nhập cuối, trạng thái, gia đình), vô hiệu hoá và kích hoạt lại. Không có lối vào dữ liệu sức khoẻ.
- [ ] Tuổi sinh học và tốc độ lão hoá ước tính, ghi rõ là ước tính.

## Architecture

- Bảng `share_settings(user_id, scores, sleep, activities)`. Bảng Gia đình đọc qua một view chỉ
  trả các cột được bật chia sẻ; chính sách RLS của view cho phép mọi tài khoản đã đăng nhập đọc.
- Chế độ xem thay là một tham số phiên phía máy chủ `viewAsUserId`, chỉ được đặt khi người xem là
  `owner` của gia đình người được xem. Các trang dùng lại nguyên thành phần của người dùng thường
  nhưng truy vấn với `user_id = viewAsUserId`; ngữ cảnh cơ sở dữ liệu vẫn là chủ gia đình, nên
  chính sách ghi (chỉ chủ sở hữu dòng) tự chặn mọi thao tác ghi lên dữ liệu của thành viên.
- Vô hiệu hoá tài khoản: thu hồi mọi phiên, chặn đăng nhập, worker bỏ qua người đó.
- Trợ lý AI không chạy trong chế độ xem thay: đường API trò chuyện từ chối khi có `viewAsUserId`.
- Tuổi sinh học: hàm trong `packages/scoring` từ VO2 max, nhịp tim nghỉ, HRV, giấc ngủ và mức vận
  động trung bình 90 ngày so với chuẩn theo tuổi và giới; lưu `algo_version`.

## Files to Create / Modify

- Modify: `packages/db/` (bảng `share_settings`, view gia đình, migration)
- Create: `apps/web/src/app/toi/gia-dinh/`, `apps/web/src/app/toi/chia-se/`
- Create: `apps/web/src/app/quan-tri/` (danh sách tài khoản, vô hiệu hoá, kích hoạt lại)
- Create: `apps/web/src/lib/view-as.ts`, `apps/web/src/components/audit-banner.tsx`
- Modify: các trang dữ liệu để nhận `viewAsUserId` và ẩn nút ghi
- Modify: `apps/api/src/agent/chat.controller.ts` (từ chối trong chế độ xem thay)
- Create: `packages/scoring/src/biological-age.ts` (và test)

## Implementation Steps

1. Sao lưu cơ sở dữ liệu; migration `share_settings` và view gia đình.
2. Dựng màn Chia sẻ và bảng Gia đình.
3. Viết `view-as.ts`: đặt và xoá `viewAsUserId`, kiểm tra quan hệ chủ gia đình ở phía máy chủ trong mỗi request.
4. Cho các trang dữ liệu nhận `viewAsUserId`; thêm dải báo; ẩn nút ghi.
5. Thêm trang xem hội thoại và ghi nhớ của thành viên cho chủ gia đình (chỉ đọc).
6. Viết test: `member`, Admin và chủ gia đình khác gửi `viewAsUserId` bị từ chối; chủ gia đình trong
   chế độ xem thay gọi các đường ghi
   (nhật ký, ghi nhớ, tin nhắn trợ lý) đều bị từ chối; không bảng nào ghi lại lần xem.
7. Dựng trang quản trị tài khoản: danh sách, vô hiệu hoá, kích hoạt lại.
8. Viết `biological-age.ts` cùng unit test; thêm vào màn Thể lực.

## Todo

- [ ] `share_settings` và view gia đình
- [ ] Màn Chia sẻ và bảng Gia đình
- [ ] Cơ chế xem thay và dải báo
- [ ] Xem hội thoại và ghi nhớ ở chế độ chỉ đọc
- [ ] Test phân quyền xem thay
- [ ] Trang quản trị
- [ ] Tuổi sinh học

## Success Criteria

- Thành viên chưa bật chia sẻ không xuất hiện số liệu trên bảng Gia đình của người khác.
- Chủ gia đình xem được mọi màn hình và hội thoại AI của một thành viên; `member`, Admin và chủ gia
  đình khác thử cùng đường dẫn nhận lỗi không có quyền.
- Admin vô hiệu hoá một tài khoản thì người đó không đăng nhập được và không còn được đồng bộ.
- Mọi thao tác ghi của chủ gia đình lên dữ liệu thành viên bị từ chối ở cả giao diện lẫn cơ sở dữ liệu
  (có test).
- `pnpm test` qua.

## Risk Assessment

- Sót một trang không nhận `viewAsUserId`: trang đó hiện dữ liệu của chính chủ gia đình, không gây rò rỉ;
  kiểm tra bằng danh sách trang trong test Playwright.
- Chuẩn tuổi sinh học thiếu căn cứ cho người lớn tuổi hoặc trẻ em: chỉ hiện cho 18–80 tuổi.

## Security Considerations

- `viewAsUserId` chỉ lưu ở phiên phía máy chủ, không nhận từ tham số URL hay nội dung request của
  trình duyệt mà không kiểm tra quan hệ chủ gia đình.
- Thành viên bị xoá hoặc tự rời: chủ gia đình mất quyền xem ở request kế tiếp, kể cả khi đang ở
  chế độ xem thay.
