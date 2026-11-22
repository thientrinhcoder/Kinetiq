---
title: "Phase 1: Spike dữ liệu Garmin"
status: done
priority: P1
effort: "1w"
dependencies: []
---

# Phase 1: Spike dữ liệu Garmin

## Overview

Xác nhận bằng dữ liệu thật rằng API Garmin gói Personal trả đủ dữ liệu cho cả Cirqa và Fenix trước
khi viết app. Kết quả là một bảng "trường nào có trên thiết bị nào" và quyết định dùng riêng API
chính thức hay kèm adapter dự phòng.

Liên kết: [báo cáo brainstorm](../reports/brainstorm-261114-1705-family-health-tracker.md), mục 2,
3 và 4.6.

## Key Insights

- Trang Garmin chỉ nói gói Personal là pull, có Health, Activity, Women's Health; không nói rõ độ
  sâu lịch sử, giới hạn tần suất, hay có nhịp tim trong ngày.
- Chưa rõ điều khoản có cho nhiều người nhà đưa key cá nhân vào một app chung.
- Mọi tên endpoint và tên trường phải lấy từ tài liệu Garmin lúc làm, không suy đoán.

## Requirements

- [ ] Có API key Personal của một tài khoản đeo Cirqa và một tài khoản đeo Fenix.
- [ ] Kéo được 30 ngày gần nhất của cả hai tài khoản và lưu nguyên bản JSON.
- [ ] Bảng đối chiếu từng trường trong mục 4.6 của báo cáo: có, không có, hay cần nguồn khác, cho từng thiết bị.
- [ ] Đo được giới hạn tần suất gọi và độ sâu lịch sử lấy được.
- [x] Kết luận về điều khoản sử dụng cho trường hợp gia đình: chỉ dùng key của chủ dự án trước; key của người nhà hoãn (mục 4.4 của `garmin-field-matrix.md`).
- [ ] Không có key, token hay dữ liệu sức khoẻ thật nào nằm trong git.

## Files to Create

- Create: `.gitignore` (bỏ `data/`, `.env*`, `node_modules/`)
- Create: `package.json` (tên gói `kinetiq`), `pnpm-workspace.yaml` (khai báo `apps/*`, `packages/*`, `tools/*`)
- Create: `tools/garmin-spike/pull.ts` (đọc key từ biến môi trường, kéo dữ liệu, ghi JSON)
- Create: `tools/garmin-spike/field-matrix.ts` (quét JSON, sinh bảng trường)
- Create: `tools/garmin-spike/.env.example`
- Create: `plans/261114-1052-family-health-tracker/reports/garmin-field-matrix.md`
- Dữ liệu thô ghi vào `data/spike/<thiết-bị>/` (không commit)

## Implementation Steps

1. Nếu người dùng muốn đổi tên thư mục gốc từ `HealthCare` sang `kinetiq` thì đổi trước bước này.
   Chạy `git init`, tạo `.gitignore` trước mọi tệp khác, tạo workspace pnpm theo cây thư mục và
   quy ước đặt tên trong [plan.md](./plan.md).
2. Người dùng đăng nhập cổng nhà phát triển Garmin bằng từng tài khoản, tạo API key Personal, đặt
   vào `tools/garmin-spike/.env` (bước thủ công của người dùng).
3. Đọc tài liệu API gói Personal và điều khoản sử dụng trên cổng Garmin; ghi lại danh sách
   endpoint, cách xác thực, giới hạn tần suất và điều khoản liên quan đến dữ liệu của người khác.
4. Viết `pull.ts` kéo từng loại dữ liệu cho khoảng 30 ngày, lưu mỗi phản hồi thành một tệp JSON.
5. Thử kéo dữ liệu cũ hơn (90 ngày, 1 năm) để biết độ sâu lịch sử; ghi lại mã lỗi khi vượt giới hạn.
6. Viết `field-matrix.ts` sinh bảng trường, rồi đối chiếu với mục 4.6 của báo cáo.
7. Kiểm tra bốn đầu vào bắt buộc của điểm số trên cả hai thiết bị: HRV từng đêm, nhịp tim nghỉ,
   giai đoạn ngủ, nhịp tim trong ngày (hoặc thời gian theo vùng nhịp tim).
8. Nếu thiếu đầu vào bắt buộc: thử `python-garminconnect` (bản ≥ 0.3.5) trên một tài khoản để xem
   có lấy được đúng trường thiếu không, và ghi lại rủi ro đăng nhập.
9. Viết `garmin-field-matrix.md`: bảng trường, giới hạn, độ sâu lịch sử, kết luận điều khoản, và
   quyết định "chỉ A" hoặc "A kèm B cho các trường: …".

## Todo

- [x] Khởi tạo git, `.gitignore`, workspace
- [x] Lấy API key Personal: một key cho tài khoản dùng cả Cirqa và Fenix (Garmin gộp thiết bị theo tài khoản)
- [x] Đọc tài liệu API và điều khoản (phần công khai và bản thuật lại điều khoản lúc tạo key; chủ dự án chọn chỉ một người dùng trước, xem mục 4.4 của `garmin-field-matrix.md`)
- [x] Viết `pull.ts`, `field-matrix.ts`, kiểm thử với máy chủ giả lập
- [x] Kéo 30 ngày dữ liệu thật
- [x] Đo giới hạn tần suất và độ sâu lịch sử
- [x] Sinh bảng trường và đối chiếu mục 4.6
- [x] Adapter dự phòng: không cần, đủ bốn đầu vào bắt buộc
- [x] Viết báo cáo và ghi quyết định: chỉ A

## Success Criteria

- `garmin-field-matrix.md` tồn tại, liệt kê trạng thái của mọi trường nguồn G trong mục 4.6 cho cả
  hai thiết bị.
- Bốn đầu vào bắt buộc của điểm số có nguồn xác định cho cả hai thiết bị.
- `git status` không hiển thị tệp nào dưới `data/` hay tệp `.env`.

## Cổng quyết định

- Đủ bốn đầu vào qua API chính thức: sang giai đoạn 2 với adapter Personal.
- Thiếu nhưng adapter dự phòng lấy được: sang giai đoạn 2 với cả hai adapter, ghi rõ trường nào đi
  đường nào.
- Điều khoản cấm trường hợp gia đình, hoặc không đường nào lấy được HRV đêm: dừng, báo người dùng
  và chọn lại hướng.

## Risk Assessment

- Cổng Garmin chưa cấp key Personal cho tài khoản ở Việt Nam: thử lại bằng tài khoản thứ hai, nếu
  vẫn không được thì chuyển thẳng sang đánh giá adapter dự phòng.
- Gọi dồn dập làm khoá tạm: giãn cách các lần gọi, không thử lại ngay khi nhận mã 429.

## Security Considerations

- Key chỉ nằm trong `.env` cục bộ; `pull.ts` không in key ra log.
- JSON thô là dữ liệu sức khoẻ thật, chỉ lưu dưới `data/` đã bị git bỏ qua.
