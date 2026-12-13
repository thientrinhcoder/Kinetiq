# Báo cáo luồng `ds-profile`: thiết kế hồ sơ sức khoẻ và kết quả xét nghiệm

Ngày 13/12/2026. Nhánh `feat/f14-ds-profile`. Kết quả: đặc tả
[`docs/design/health-profile.md`](../../docs/design/health-profile.md) và kịch bản
[`manual-tests/261-health-profile-design.md`](../261212-1600-259-f1-4-health-profile/manual-tests/261-health-profile-design.md)
(54 ca `MT-261-01` tới `MT-261-54`). Hai checkbox `ds-profile` ở phase 01 đã đánh dấu. Không sửa code.

## Quyết định thiết kế

| Quyết định | Lý do |
|---|---|
| Sửa hồ sơ ở trang riêng `/toi/ho-so`, không dùng sheet | Sáu điều khiển và một ô hiện theo điều kiện; trên iOS bàn phím ảo che nút Lưu của sheet. Trang có địa chỉ riêng cho QA và dùng lại mẫu `‹ Tôi` của `/toi/garmin` |
| Thẻ trên `/toi` có một liên kết **Sửa**, sáu dòng không bấm được | Tránh sáu điểm dừng Tab cùng đích; dòng là `dl` để trình đọc đọc cặp nhãn và giá trị |
| Câu "Dùng cho …" khớp đặc tả công thức: năm sinh (§5.1, §6.1), giới tính (§6.2), cân nặng (§10.5), nhu cầu ngủ (§5.1, §5.4); chiều cao và hút thuốc ghi "Chưa dùng cho chỉ số nào. Sau này dùng cho Tuổi Kinetiq." | Câu ví dụ ở phase 01 nói năm sinh dùng cho "nhu cầu ngủ" chung chung; thực tế chỉ dùng khi nhu cầu ngủ để mặc định, nên đổi thành "nhu cầu ngủ mặc định" |
| Nhu cầu ngủ là select 13 mức bước 15 phút, lựa chọn đầu "Mặc định theo tuổi (7g30p)" gửi `null` | Thay nút **Dùng mặc định** ghi trong phase 02 bằng một lựa chọn trong cùng điều khiển, không có lỗi nhập |
| Giới tính và hút thuốc `unspecified` hiện `Chưa nhập`, lựa chọn tên `Chưa trả lời` | Máy chủ không phân biệt "chưa chọn" và "không muốn trả lời" |
| Nhập tay, sửa một dòng, chụp phiếu đều là trang; sheet chỉ cho hộp xác nhận xoá và rời trang khi chưa lưu | Biểu mẫu tới 40 dòng cần cuộn tự nhiên |
| Luồng chụp phiếu chạy ở `/toi/xet-nghiem/them?cach=chup`, cùng thành phần với biểu mẫu nhập tay | Kết quả đọc chỉ ở bộ nhớ; **Nhập tay** trên mọi màn lỗi chỉ đổi trạng thái tại chỗ |
| Đồng ý là bước riêng trước bước chọn **Chụp ảnh** / **Chọn tệp**; cờ "đã đồng ý" ở `sessionStorage` | Câu đồng ý hiện trước lần chọn đầu tiên của phiên, không cần nhớ người dùng định bấm nút nào |
| Cờ "Ngoài khoảng tham chiếu" là huy hiệu vàng, biểu tượng `Flag`, đặt dưới dòng tham chiếu | Không dùng đỏ để tránh cảm giác chẩn đoán; đặt ở cột phải sẽ ép tên chỉ số còn vài ký tự ở 370 pt |
| Thẻ "Nên liên hệ cơ sở y tế" một thẻ cho cả trang, đếm mọi dòng ngoài khoảng, câu nói rõ "chưa có nghĩa là bạn có bệnh" | Không chẩn đoán, không nêu tên bệnh hay điều trị |
| Mỗi màn lỗi đọc phiếu có tiêu đề cố định, mô tả lấy câu API khi có, đúng một nút `primary` | Hợp phase 03 ("hiện câu của API") và nguyên tắc một hành động chính |

## Đề xuất token và thành phần cho FE

Chi tiết ở §9 đặc tả.

1. Token `attention` (`#f4c24d`) và `attention-soft` (`#2b2413`), bí danh của `recovery-fair`, thêm cặp vào
   `contrast-check.mjs`: `fe-labs`.
2. `Badge tone="attention"`: `fe-labs`.
3. `SelectField` (select gốc trong hộp giống `TextField`): luồng FE nào làm trước thì làm.
4. `ChoiceGroup` (radio thật, mỗi lựa chọn 48 cao, có slot ô phụ): `fe-profile`.
5. `ConfirmSheet` tách từ `pwa/add-to-home-screen-sheet.tsx`: `fe-labs`, `fe-photo` dùng lại.
6. `formatLabValue` và `parseDecimalInput` trong `@/lib/format`.
7. Hằng số lời `HEALTH_PROFILE_FIELDS` dùng chung cho thẻ và trang sửa.
8. Không bắt buộc: `BackLink`.

## Câu hỏi mở

1. Câu đồng ý bắt đầu bằng "Ảnh phiếu" trong khi PDF cũng được nhận. Khuyến nghị đổi thành *"Phiếu khám
   (ảnh hoặc PDF) được gửi tới Claude API (Anthropic) để đọc số và không được lưu lại. Kết quả chỉ để tham
   khảo, không phải chẩn đoán."* Thiết kế giữ nguyên câu đã chốt cho tới khi chủ dự án quyết.
2. Câu lỗi 400 của `PROFILE_FIELD_MESSAGES` có chữ `null`, `male`. FE hiện câu thiết kế theo `path`, hay
   `be-schema` đổi câu API?
3. Huỷ khi đang đọc phiếu có trừ lượt không? Nếu không, thêm "Lượt này không bị trừ." vào dải "Đã huỷ đọc
   phiếu."
4. Thẻ "Nên liên hệ cơ sở y tế" đếm mọi lần khám hay chỉ lần gần nhất của từng chỉ số?

Không chạy web để chụp màn `/toi`; đặc tả dựa trên mã nguồn `apps/web/src/app/toi/page.tsx` và các thành
phần trong `components/ui`.
