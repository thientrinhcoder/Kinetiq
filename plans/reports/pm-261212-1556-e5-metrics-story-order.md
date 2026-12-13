# E5 Chỉ số chi tiết và xu hướng: số story, ưu tiên, phụ thuộc, thứ tự implement

Ngày: 12/12/2026 · Epic: [#79](https://github.com/thientrinhcoder/Kinetiq/issues/79) · Milestone M3 · P1

## Kết quả

> Đính chính 13/12/2026: GitHub có 36 story dưới 8 feature (sub-issue của #80, #85, #88, #93, #98, #105, #221, #229); số 38 và số đếm theo team dưới đây bị đếm sai.

Epic có 8 Feature và **38 story**, tất cả đang mở. Theo team: 7 PO, 9 DS, 13 FE, 9 BE (trong đó 3
spike: #108 FE, #226 BE, #232 BE). Theo ưu tiên: 2 story P0 (#106, #107, cùng F5.6 Biểu đồ dùng chung),
36 story P1. E3 và E4 đã vào `main` (`2d08d01`), nên E5 không còn bị chặn bởi epic khác.

| Feature | Story (team · cỡ · ưu tiên) |
|---|---|
| F5.1 Dữ liệu chi tiết #80 | #81 BE·L·P1 chuẩn hoá trường Garmin còn lại · #82 BE·S·P1 `metric_catalog` · #83 BE·L·P1 API theo màn và `getTrend` · #84 DS·S·P1 từ điển tên chỉ số |
| F5.2 Giấc ngủ #85 | #86 DS·M·P1 màn Giấc ngủ · #87 FE·L·P1 màn Giấc ngủ |
| F5.3 Strain và hoạt động #88 | #89 PO·S·P1 cách vẽ GPS · #90 DS·M·P1 · #91 FE·L·P1 màn Strain · #92 FE·L·P1 chi tiết hoạt động |
| F5.4 Hồi phục #93 | #94 PO·S·P1 lời văn cảnh báo · #95 BE·M·P1 phát hiện lệch nền · #96 DS·M·P1 · #97 FE·M·P1 |
| F5.5 Stress, thể lực, cơ thể #98 | #99 DS·M·P1 · #100 FE·M·P1 Stress và năng lượng · #101 FE·M·P1 Thể lực · #102 FE·M·P1 Sinh hoạt và cơ thể · #103 PO·S·P1 quy tắc chu kỳ · #104 FE·M·P1 lớp chu kỳ |
| F5.6 Biểu đồ dùng chung #105 | #106 DS·L·**P0** · #107 FE·L·**P0** · #108 FE·M·P1 spike hiệu năng iPhone |
| F5.7 Căng thẳng tự tính #221 | #222 PO·S · #223 BE·M · #224 BE·S · #225 BE·S · #226 BE·S spike · #227 DS·M · #228 FE·M |
| F5.8 Năng lượng tự tính #229 | #230 PO·S · #231 BE·M · #232 BE·S spike · #233 BE·S · #234 DS·M · #235 FE·M |

## Phụ thuộc

Quy tắc backlog: story PO chặn DS, FE, BE cùng feature; DS chặn FE theo từng màn; F5.6 chặn mọi màn
E5; cần BE thật để đo hiệu năng 90 ngày.

| Story | Chặn bởi |
|---|---|
| #106 | — |
| #84, #82 | làm cùng nhau (từ điển khớp `metric_catalog`) |
| #81 | — (thêm endpoint Garmin, bảng mới, RLS) |
| #83 | #81, #82 |
| #107 | #106 |
| #86 | #106, #84 |
| #87 | #86, #107, #83 |
| #89 | — |
| #90 | #89, #106 |
| #91 | #90, #107, #83 |
| #92 | #90, #107, #83 (lap, đường chạy, bài sức mạnh từ #81) |
| #94 | — |
| #95 | #94 (phần §9 đã có trong `packages/scoring/src/alerts.ts` từ E4) |
| #96 | #94, #106 |
| #97 | #96, #107, #83, #95 |
| #99, #227, #234 | #106; #227 chờ #222, #234 chờ #230 |
| #100, #228 | #99, #227, #107, #224 (gói Personal **không có chuỗi stress theo giờ**, trục 24 giờ chỉ vẽ được từ Căng thẳng tự tính) |
| #101, #102 | #99, #107, #83 |
| #103 | — |
| #104 | #103, #107 |
| #222 | — |
| #223 | #222 |
| #224 | #223 |
| #225 | #224 (cần nền 28 ngày, khung giờ 7 ngày) |
| #226 | #224, dữ liệu thật 30 ngày |
| #230 | — |
| #231 | #230, #223 (dùng `S(t)` và `x(t)` của §16) |
| #232 | #231, dữ liệu thật 30 ngày |
| #233 | #224, #231 (mở rộng `GET /api/today` của E4) |
| #235 | #234, #107, #233 |
| #108 | #107 và các màn đã nối API thật |

## Thứ tự đề xuất

1. **Đợt 0 (điều phối):** chốt 5 story PO (#89, #94, #103, #222, #230), hợp đồng `packages/contracts`
   cho catalog, trend, màn chỉ số, Căng thẳng, Năng lượng.
2. **Đợt 1:** #106 + #84 (DS), #81 (BE), #82 (BE), #223 (BE, hàm thuần).
3. **Đợt 2:** #107 (FE), các DS màn #86, #90, #96, #99 + #227 + #234; #83, #95, #224, #231 (BE).
4. **Đợt 3:** FE màn #87, #91, #92, #97, #100 + #228, #101, #102, #104, #235; BE #225, #233; spike #226, #232.
5. **Đợt 4:** ghép API thật, #108 đo hiệu năng, manual test và evidence.

## Ràng buộc dữ liệu phát hiện khi đọc lại danh mục Garmin

- Gói Personal **không có hypnogram theo phút** (danh mục §11). AC của #86 "chạm đoạn hiện
  `Sâu · 1g05p`" chỉ làm được trên cột tổng từng giai đoạn, không phải đường giai đoạn theo thời gian.
- **Không có nhiệt độ da**: màn Hồi phục và cảnh báo `temp_high` không có số liệu.
- **Không có** Endurance Score, Hill Score, dự đoán thành tích, Training Readiness: màn Thể lực phải
  hiện "Thiết bị không hỗ trợ" ở các trường này (đúng AC #101).
- Tài khoản hiện tại **không theo dõi chu kỳ** (`menstrual-summary` trả 204): #104 chỉ kiểm chứng được
  bằng dữ liệu mẫu.
- Database `kinetiq_e3_real` (84 ngày Garmin thật của chủ dự án) còn trên `kinetiq-postgres:5433`, dùng
  được cho spike #226, #232.
- #87 "khớp Garmin Connect 3 ngày" và #108 "iPhone thật" cần chủ dự án tự đối chiếu trên app và máy thật.

## Câu hỏi còn mở

- Xem các câu hỏi brainstorm gửi chủ dự án trong phiên ngày 12/12/2026.
