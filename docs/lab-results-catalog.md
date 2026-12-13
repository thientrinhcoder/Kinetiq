# Danh mục kết quả xét nghiệm

Tài liệu này chốt danh mục chỉ số, đơn vị, giới hạn đọc phiếu khám và câu đồng ý của tính năng kết quả xét
nghiệm (trang `/toi/xet-nghiem`, API `/api/me/lab-results`). Chủ dự án chốt ngày 12/12/2026; câu đồng ý,
quy tắc tính lượt khi huỷ và quy tắc thẻ "Nên liên hệ cơ sở y tế" chốt lại ngày 13/12/2026. Hợp đồng mã
hoá các giá trị này ở `packages/contracts/src/lab-results.ts`; khi đổi tài liệu thì đổi cả hợp đồng.

Kết quả xét nghiệm chỉ để người dùng theo dõi. Kết quả không vào công thức điểm nào
([đặc tả công thức](./health-metrics-formula-spec.md) §15.2 chưa có tham số) và không dùng để chẩn đoán.

## Danh mục bản đầu

| Mã | Tên hiển thị | Đơn vị nhận | Quy đổi |
|---|---|---|---|
| `glucose_fasting` | Glucose lúc đói | mmol/L, mg/dL | 1 mmol/L = 18,016 mg/dL |
| `hba1c` | HbA1c | %, mmol/mol | mmol/mol = (% − 2,15) × 10,929 |
| `cholesterol_total` | Cholesterol toàn phần | mmol/L, mg/dL | 1 mmol/L = 38,67 mg/dL |
| `ldl_c` | LDL-C | mmol/L, mg/dL | 1 mmol/L = 38,67 mg/dL |
| `hdl_c` | HDL-C | mmol/L, mg/dL | 1 mmol/L = 38,67 mg/dL |
| `triglycerides` | Triglycerid | mmol/L, mg/dL | 1 mmol/L = 88,57 mg/dL |
| `bp_systolic` | Huyết áp tâm thu | mmHg | |
| `bp_diastolic` | Huyết áp tâm trương | mmHg | |
| `uric_acid` | Acid uric | µmol/L, mg/dL | 1 mg/dL = 59,48 µmol/L |
| `creatinine` | Creatinin | µmol/L, mg/dL | 1 mg/dL = 88,4 µmol/L |
| `alt` | ALT (GPT) | U/L | |
| `ast` | AST (GOT) | U/L | |
| `other` | Chỉ số khác | tự do | không quy đổi; người dùng nhập tên |

Quy tắc:

- Hệ thống lưu giá trị đúng đơn vị người dùng nhập hoặc đơn vị đọc được trên phiếu, không đổi số gốc.
  Màn hình chỉ quy đổi khi cần hiển thị theo đơn vị khác.
- Với chỉ số trong danh mục, đơn vị phải nằm trong cột "Đơn vị nhận". Riêng mục `other` bắt buộc có tên,
  đơn vị là chuỗi tự do và có thể để trống.
- Thẻ "Nên liên hệ cơ sở y tế" chỉ xét kết quả mới nhất của từng chỉ số (với `other`: theo tên): thẻ hiện
  khi ít nhất một kết quả mới nhất có cờ ngoài khoảng. Dòng cũ vẫn giữ cờ của nó.
- Cờ "Ngoài khoảng tham chiếu" chỉ bật khi phiếu có khoảng tham chiếu dạng số và giá trị nằm ngoài khoảng
  đó. Phiếu không có khoảng tham chiếu thì cờ để `null`. Hệ thống không tự đặt khoảng chuẩn.

## Đọc phiếu khám bằng Claude

| Mục | Giá trị |
|---|---|
| Định dạng nhận | JPEG, PNG, WebP, PDF. HEIC được đổi sang JPEG ở trình duyệt |
| Thu nhỏ ở trình duyệt | Cạnh dài tối đa 2.000 px, nén JPEG |
| Ảnh | tối đa 5 MB một tệp |
| PDF | tối đa 10 trang và 10 MB |
| Lượt đọc | 10 lượt mỗi người mỗi ngày, tính theo ngày giờ Việt Nam (`Asia/Ho_Chi_Minh`) |
| Model | `claude-sonnet-5-5`, đặt trong biến môi trường để đổi model mà không phải sửa code |

Lượt được tính ngay khi API nhận một tệp hợp lệ và gửi tới Claude, kể cả khi người dùng bấm **Huỷ** hay
đóng trang trong lúc đọc (tệp đã tới Claude và đã phát sinh chi phí).

Khi vượt giới hạn, API trả `429 RATE_LIMITED` kèm câu: *"Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy
nhập tay hoặc thử lại ngày mai."* Người dùng vẫn nhập tay được bất cứ lúc nào.

Kinetiq không lưu ảnh hay PDF ở đâu: tệp chỉ nằm trong bộ nhớ trong lúc xử lý request, không ghi đĩa,
không ghi log. Kết quả đọc được không lưu vào database cho tới khi người dùng soát và bấm **Lưu**.

## Câu đồng ý

Trước lần chọn tệp đầu tiên trong phiên, màn hình hiện câu sau. Người dùng phải bấm **Đồng ý** thì mới
chọn tệp được:

> Phiếu khám (ảnh hoặc PDF) được gửi tới Claude API (Anthropic) để đọc số và không được lưu lại. Kết
> quả chỉ để tham khảo, không phải chẩn đoán.

Nút: **Đồng ý**, **Huỷ**. Request đọc phiếu gửi trường `consent: true`; API từ chối request thiếu trường
này. Hệ thống không lưu trạng thái đồng ý vào database.
