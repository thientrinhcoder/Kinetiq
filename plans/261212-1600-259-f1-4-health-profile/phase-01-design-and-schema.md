---
phase: 1
title: "Thiết kế, migration hồ sơ và xét nghiệm"
status: completed
priority: P1
effort: "2 luồng song song"
dependencies: [0]
---

# Phase 1: Thiết kế, migration hồ sơ và xét nghiệm

## `ds-profile` (#261)

Viết `docs/design/health-profile.md`, dùng token và component sẵn có (`Card`, `ListRow`, `Skeleton`;
thêm token chỉ khi thiếu):

- **Thẻ Hồ sơ sức khoẻ** trên `/toi`, đặt ngay dưới tiêu đề, trên "Hồ sơ và gia đình". Sáu dòng, mỗi
  dòng: nhãn, giá trị hoặc `Chưa nhập`, dòng giải thích. Ví dụ:
  - `Năm sinh 1988` · *Dùng cho nhu cầu ngủ và nhịp tim tối đa khi Garmin không gửi*
  - `Giới tính Nam` · *Dùng để tính Strain*
  - `Cân nặng 68 kg` · *Dùng để tính lượng nước gợi ý mỗi ngày*
  - `Chiều cao 172 cm` · *Dùng cho Tuổi Kinetiq sau này*
  - `Nhu cầu ngủ 7g30p (mặc định theo tuổi)` · *Dùng để chấm điểm Giấc ngủ*
  - `Hút thuốc Đã bỏ từ 2019`
- Cách sửa: một trang hoặc sheet biểu mẫu, nút **Lưu**; trạng thái trống, đang lưu, lỗi kiểm tra cạnh
  ô, lỗi 503 ("Hồ sơ của bạn chưa thay đổi, hãy thử lại sau ít phút"), lưu xong.
- **`/toi/xet-nghiem`**: nhóm theo lần khám (ngày, nơi khám), mỗi dòng tên, giá trị, đơn vị, khoảng
  tham chiếu; dòng ngoài khoảng có biểu tượng và chữ "Ngoài khoảng tham chiếu" (không chỉ màu); thẻ
  "Nên liên hệ cơ sở y tế" khi có ít nhất một dòng ngoài khoảng; trạng thái chưa có kết quả.
- **Biểu mẫu nhập tay**: ngày đo, nơi khám, nhiều dòng (chọn chỉ số, giá trị, đơn vị, khoảng tham chiếu),
  thêm dòng, bỏ dòng.
- **Luồng chụp phiếu**: câu đồng ý (#260), chọn **Chụp ảnh** hoặc **Chọn tệp**, đang đọc (ước 5–20 giây),
  màn soát dùng lại biểu mẫu nhập tay với dòng `confidence: low` để trống và tô vàng, lỗi (ảnh mờ, quá
  lượt "Bạn đã dùng hết 10 lượt đọc hôm nay", dịch vụ tạm lỗi) đều có nút **Nhập tay**.

- [x] `health-profile.md` đủ trạng thái, chữ tiếng Việt thật
- [x] `manual-tests/261-health-profile-design.md`

## `be-schema` (#262 rồi #264)

**#262.** Trước tiên `git apply plans/261212-1600-259-f1-4-health-profile/profile-contract.patch`:
bản vá mở rộng `ProfileSchema` (`HEIGHT_CM_RANGE`, `SmokingStatusSchema`, `heightCm`, `smokingStatus`,
`smokingQuitYear`, ràng buộc năm bỏ thuốc chỉ đi với `former` và không trước năm sinh), fixture hồ sơ và
test, đã chạy xanh ở phase 0. Phần này chuyển từ phase 0 sang đây (chủ dự án chốt 13/12/2026) để hợp đồng,
migration và `ProfileService` vào cùng một commit; xoá tệp patch sau khi áp. Migration `0017_profiles_height_smoking.sql` (tên theo nội dung): `height_cm real` CHECK
100–230, `smoking_status text not null default 'unspecified'` CHECK theo enum, `smoking_quit_year
integer` CHECK 1900 đến năm hiện tại giờ Việt Nam và CHECK `smoking_quit_year is null or
smoking_status = 'former'`. RLS của `profiles` đã phủ cột mới. Cập nhật `schema/health.ts`,
`ProfileService` (cột, `DEFAULT_PROFILE`), `PROFILE_FIELD_MESSAGES` (câu tiếng Việt cho 3 trường mới,
`PROFILE_EMPTY_BODY_MESSAGE` liệt kê đủ trường). `update()` chỉ xếp job tính lại khi thân có một trong
`birthYear`, `sex`, `sleepNeedBaseMin`, `weightKg`. Sinh lại OpenAPI.

**#264.** Migration `0018_lab_results.sql`: bảng `lab_results` (`id uuid`, `user_id` FK cascade,
`measured_on date`, `analyte text` CHECK theo danh mục, `name text`, `value real not null`, `unit text`,
`ref_low real`, `ref_high real`, `ref_text text`, `lab_name text`, `source text` CHECK `manual|photo`,
timestamps), chỉ mục `(user_id, measured_on desc)`, RLS theo đúng mẫu 0009 (đọc của mình hoặc
`app_role() = 'admin'`; ghi chỉ của mình). `apps/api/src/me/lab-results.{controller,service}.ts`:

| Endpoint | Thành công | Lỗi |
|---|---|---|
| `GET /api/me/lab-results` | `200 { results: LabResult[] }`, mới nhất trước | 401, 403 `PASSWORD_CHANGE_REQUIRED` |
| `POST /api/me/lab-results` | `201 { results }` | 400 tiếng Việt theo dòng |
| `PATCH /api/me/lab-results/:id` | `200 LabResult` | 400, 404 (kể cả dòng của người khác) |
| `DELETE /api/me/lab-results/:id` | `204` | 404 |

`outOfRange` tính khi đọc. Thêm 4 route vào `isolation-rules.ts` với ca: A không đọc, sửa, xoá được
dòng của B (404, dấu băm của B không đổi). Cập nhật `docs/database-schema.md`.

- [x] Hai migration chạy lên và chạy lại trên database trống; `isolation:check` xanh
- [x] `it.todo` cho service, pipe, controller; `manual-tests/262-profile-height-smoking.md`,
  `manual-tests/264-lab-results-api.md`
