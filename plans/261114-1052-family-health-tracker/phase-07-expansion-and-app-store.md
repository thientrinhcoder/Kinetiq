---
title: "Phase 7: Mở rộng: AWS ECS, Garmin Starter, App Store"
status: todo
priority: P3
effort: ""
dependencies: [6]
---

# Phase 7: Mở rộng: AWS ECS, Garmin Starter, App Store

## Overview

Đưa app từ bản gia đình chạy tại nhà thành dịch vụ cho người ngoài: chạy trên AWS ECS, nhận dữ liệu
qua gói Starter của Garmin, hỗ trợ nhiều hộ gia đình, thêm nguồn dữ liệu ngoài Garmin, và phát hành
app iOS, Android viết bằng Expo.

Giai đoạn này chỉ bắt đầu khi người dùng quyết định mở rộng. Các bước dưới đây là khung; khi bắt
đầu cần lập kế hoạch chi tiết riêng cho từng nhánh, vì điều kiện của Garmin, Apple và AWS có thể đã
đổi.

Liên kết: [báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md) mục 2,
6 và 8.

## Key Insights

- Gói Starter chỉ đẩy dữ liệu (push), không có lịch sử, giới hạn khoảng 1.000 người dùng theo báo
  chí, và phải đăng ký dưới tên tổ chức. Người dùng mới sẽ bắt đầu từ ngày kết nối.
- Enterprise có lịch sử nhưng tính phí theo người dùng hoạt động từ 01/04/2027.
- App mobile viết bằng Expo, gọi thẳng `apps/api` bằng bearer token và dùng lại `packages/contracts`.
- Apple Health (HealthKit) và Health Connect của Android không có API phía máy chủ: app đọc trên
  thiết bị rồi đẩy lên API. Đây là luồng "thiết bị đẩy lên", khác luồng "máy chủ kéo về" của Garmin.
- Huawei và Xiaomi chưa được kiểm chứng: cần spike riêng về API, điều kiện đăng ký và điều khoản
  trước khi cam kết.
- Dữ liệu sức khoẻ là dữ liệu nhạy cảm theo luật bảo vệ dữ liệu cá nhân Việt Nam; cần xác nhận yêu
  cầu hiện hành trước khi nhận người dùng ngoài gia đình.

## Requirements

- [ ] Hạ tầng AWS dựng bằng mã: ECS Fargate cho api, web và worker, RDS PostgreSQL, Secrets Manager, cân bằng tải có HTTPS, sao lưu tự động.
- [ ] Di chuyển dữ liệu gia đình lên RDS không mất dòng nào.
- [ ] Bot Telegram chuyển sang webhook.
- [ ] Adapter Garmin Starter: OAuth để người dùng cấp quyền, nhận webhook, xác thực chữ ký.
- [ ] Nhiều hộ gia đình: bảng `households`, Admin theo hộ, RLS theo hộ cho quyền đọc của Admin.
- [ ] Đăng ký công khai, đồng ý xử lý dữ liệu, xuất và xoá toàn bộ dữ liệu cá nhân, chính sách quyền riêng tư, miễn trừ y tế.
- [ ] App iOS và Android bằng Expo: thông báo đẩy, đăng nhập passkey, dùng lại API hiện có.
- [ ] Nguồn Apple Health và Health Connect: app đọc trên thiết bị, đẩy lên endpoint nhận dữ liệu
  của `apps/api`; adapter mới sau `HealthSource`.
- [ ] Quy tắc ưu tiên khi hai nguồn cùng báo một chỉ số (ví dụ giấc ngủ từ Garmin và Apple Watch).
- [ ] Spike Huawei Health và Xiaomi; chỉ làm adapter nếu spike cho kết quả khả thi.
- [ ] Phát hành TestFlight rồi nộp App Store.

## Implementation Steps

1. Kiểm tra lại điều kiện hiện hành của chương trình Garmin, App Store Review Guidelines và quy
   định dữ liệu cá nhân; kiểm tra tên `Kinetiq` về nhãn hiệu, tên miền và tên trên App Store, rồi
   chốt Bundle ID; lập kế hoạch chi tiết cho giai đoạn này.
2. Viết hạ tầng AWS (CDK), dựng môi trường thử, chạy cùng bộ container hiện có.
3. Sao lưu, di chuyển cơ sở dữ liệu lên RDS, đối chiếu số dòng từng bảng, chuyển tên miền.
4. Chuyển bot Telegram sang webhook.
5. Nộp đơn gói Starter dưới tên tổ chức; khi được duyệt viết adapter OAuth và webhook sau
   `HealthSource`.
6. Sao lưu, rồi thêm `households` và đổi chính sách RLS: Admin chỉ đọc được thành viên cùng hộ; mở
   rộng test cách ly giữa các hộ.
7. Viết luồng đăng ký, đồng ý, xuất và xoá dữ liệu; soạn chính sách quyền riêng tư.
8. Viết app Expo cho iOS và Android trên API hiện có, thêm thông báo đẩy; kiểm tra trên iOS
   Simulator, máy ảo Android và máy thật.
9. Thêm endpoint nhận dữ liệu thiết bị đẩy lên và adapter Apple Health, Health Connect; chốt quy
   tắc ưu tiên nguồn; spike Huawei và Xiaomi.
10. Phát hành TestFlight cho gia đình, sửa theo phản hồi, nộp App Store và Google Play.

## Todo

- [ ] Kiểm tra điều kiện hiện hành và lập kế hoạch chi tiết
- [ ] Hạ tầng AWS bằng mã
- [ ] Di chuyển dữ liệu lên RDS
- [ ] Telegram webhook
- [ ] Đơn Starter và adapter OAuth, webhook
- [ ] Nhiều hộ gia đình và RLS theo hộ
- [ ] Đăng ký, đồng ý, xuất, xoá dữ liệu
- [ ] App Expo iOS và Android, thông báo đẩy
- [ ] Nguồn Apple Health, Health Connect; spike Huawei, Xiaomi
- [ ] TestFlight và App Store

## Success Criteria

- App chạy trên ECS với cùng mã nguồn, chỉ khác biến môi trường; số dòng mỗi bảng sau di chuyển
  khớp trước di chuyển.
- Một người dùng ngoài gia đình đăng ký, kết nối Garmin qua OAuth và thấy điểm số sau đêm đầu tiên.
- Admin của hộ A không đọc được dữ liệu hộ B (có test).
- Người dùng tự xuất và xoá được toàn bộ dữ liệu của mình.
- Bản dựng được App Store chấp nhận.

## Risk Assessment

- Garmin từ chối đơn Starter: giữ app ở phạm vi gia đình với gói Personal; cân nhắc Apple HealthKit
  làm nguồn dữ liệu thay thế trong app iOS.
- Huawei hoặc Xiaomi không có API dùng được: lấy dữ liệu của hai hãng này qua Health Connect hoặc
  Apple Health thay vì adapter riêng.
- Chi phí AWS và Claude API tăng theo người dùng: cần mô hình thu phí trước khi mở rộng.

## Security Considerations

- Đánh giá bảo mật độc lập trước khi nhận người dùng ngoài: xác thực, RLS theo hộ, webhook, bí mật.
- Dữ liệu trên RDS mã hoá khi lưu; bí mật chỉ nằm trong Secrets Manager.
- Quyền đọc hội thoại AI của Admin phải được nêu rõ trong điều khoản khi có hộ gia đình ngoài.
