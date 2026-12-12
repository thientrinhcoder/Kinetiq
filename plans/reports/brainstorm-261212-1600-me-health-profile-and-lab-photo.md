# Brainstorm: hồ sơ sức khoẻ trên màn Tôi và nhập xét nghiệm bằng ảnh

Ngày 12/12/2026. Trạng thái: đã chốt hướng, chờ lập plan.

## Bằng chứng hiện trạng

- `profiles` (migration 0009, 0013) và `GET/PUT /api/me/profile` đã có 4 trường: `birthYear`, `sex`,
  `sleepNeedBaseMin`, `weightKg`. Lưu xong thì API xếp việc tính lại điểm. Web `/toi` chưa có biểu mẫu.
- RLS: chỉ chủ hồ sơ được ghi, admin chỉ được đọc.
- Chiều cao và hút thuốc chưa có cột nào (#238, #239). Thuốc, bệnh nền, chấn thương, thai kỳ thuộc F8.1
  (#140, #142, #152).
- HRmax và năm vùng nhịp tim đồng bộ từ Garmin `heart-rate-zones`. Không có thì HRmax tính theo
  `208 − 0,7 × tuổi`, vùng tính theo Karvonen.
- Xét nghiệm (huyết áp, mỡ máu, đường huyết) chưa có tham số trong Spec §15.2, nên chưa vào chỉ số nào.

## Trường nào ảnh hưởng chỉ số nào

| Trường | Chỉ số |
|---|---|
| Năm sinh | Nhu cầu ngủ nền (§5.1), HRmax dự phòng (§6.1), mốc VO2 max của Tuổi Kinetiq (§15) |
| Giới tính | Hệ số TRIMP b của Strain (§6.2), mốc VO2 max (§15) |
| Cân nặng | Lượng nước gợi ý (§10.5), tải bài không tạ (§6.4), BMI (§15.2) |
| Nhu cầu ngủ nền | Điểm Giấc ngủ (§5.1) |
| Chiều cao | BMI, dùng cho Tuổi Kinetiq (§15.2) |
| Hút thuốc | Tuổi Kinetiq (§15.2) |
| Xét nghiệm | Chỉ để hiển thị cho tới khi người có chuyên môn y tế duyệt tham số |

## Hợp đồng

- **Kết quả cần đạt:** mỗi thành viên tự nhập và sửa hồ sơ của mình trên `/toi`, gồm năm sinh, giới
  tính, cân nặng, nhu cầu ngủ, chiều cao và hút thuốc. Điểm được tính lại theo số liệu thật. Xét nghiệm
  nhập được bằng tay, hoặc bằng ảnh phiếu khám: Claude đọc ảnh, điền sẵn biểu mẫu, người dùng soát rồi
  mới lưu.
- **Ràng buộc:** chỉ chủ hồ sơ được ghi, admin chỉ được xem. Không đưa ra chẩn đoán, chỉ đánh dấu "ngoài
  khoảng tham chiếu" và hiện thẻ "Nên liên hệ cơ sở y tế". Xét nghiệm không cộng vào điểm nào. Trước khi
  gửi ảnh tới Claude API phải có thông báo và người dùng đồng ý. **Không giữ ảnh gốc**: ảnh chỉ dùng
  để đọc, cơ sở dữ liệu chỉ lưu giá trị, đơn vị, khoảng tham chiếu, ngày đo và nguồn (`manual` hoặc
  `photo`). Đơn vị đường huyết nhận cả mmol/L và mg/dL.
- **Ngoài phạm vi:** thuốc, bệnh nền, chấn thương, thai kỳ (để F8.1); tính Tuổi Kinetiq; tự sửa vùng nhịp
  tim; đưa xét nghiệm vào tin Telegram.
- **Tiêu chí chấp nhận:**
  - Lưu năm sinh xong, cờ `default_profile_used` biến mất ở lần tính điểm kế tiếp.
  - Nhập cân nặng xong, khuyến nghị hiện số ml nước.
  - Admin mở hồ sơ thành viên khác thì chỉ xem được, không sửa được.
  - Ảnh phiếu cho ra danh sách chỉ số sửa được; không có dòng nào được lưu khi người dùng chưa bấm
    "Lưu"; dòng không đọc rõ để trống và tô vàng.
  - Ảnh không còn trên máy chủ sau khi đọc xong.

## Đánh đổi

- **Claude đọc ảnh:** giả định người dùng đồng ý gửi ảnh ra Claude API. Cách này hỏng đầu tiên khi ảnh
  mờ, phiếu viết tay hoặc đơn vị lẫn lộn. Cách chặn là luôn có bước soát và không bao giờ lưu tự động.
- **Chỉ nhập tay:** hỏng khi phiếu có hơn 20 dòng và người dùng bỏ dở.
- **OCR trên máy:** hỏng vì mỗi bệnh viện một mẫu phiếu và dấu tiếng Việt bị đọc lệch; trường hợp xấu
  nhất là đọc sai số mà vẫn trông hợp lệ.
- **Thứ tự triển khai:** biểu mẫu nhập tay trước, nút chụp ảnh sau và chỉ điền sẵn vào chính biểu mẫu
  đó. Nếu bỏ tính năng ảnh thì chỉ cần gỡ nút.

**Phương án tốt hơn:** không có. Hướng đã chọn trùng với yêu cầu.

## Câu hỏi còn mở

- Câu chữ thông báo dữ liệu gửi tới Claude API (#140). Cần chốt trước khi bật nút chụp ảnh.
- Danh mục chỉ số xét nghiệm hỗ trợ ở bản đầu: gợi ý gồm glucose lúc đói, HbA1c, cholesterol toàn phần,
  LDL-C, HDL-C, triglycerid, huyết áp, cùng các chỉ số khác dạng tự do.
- Khoá API Claude của môi trường beta: hiện chưa có gói nào trong repo dùng `@anthropic-ai/sdk`.
