# Manual test #265: trang `/toi/xet-nghiem`, biểu mẫu nhập tay và trang sửa

Đặc tả: [`docs/design/health-profile.md`](../../../docs/design/health-profile.md) §5–§7. Báo cáo:
[fe-labs-261213-f14-lab-results-pages.md](../../reports/fe-labs-261213-f14-lab-results-pages.md).
API: `GET`, `POST` `/api/me/lab-results`, `PATCH`, `DELETE` `/api/me/lab-results/:id`.

## Chuẩn bị

- Database riêng (ví dụ `kinetiq_f14_felabs`) trên `kinetiq-postgres` cổng 5433, đã `db:setup`, `migrate`, `queue:migrate`,
  `seed:admin`. API cổng 4923 (`pnpm --filter @kinetiq/api start`), web cổng 4933 (`next dev -p 4933`, `apps/web/.env.local`
  nguồn dữ liệu `api`, `KINETIQ_API_URL` trỏ 4923). Kiểm cổng trống trước khi chạy; dừng đúng tiến trình đã chạy khi xong.
- Đăng nhập bằng tài khoản seed, mở màn 402×874 rồi 430×932. Mật khẩu không ghi vào tệp.
- Bắt đầu với người dùng chưa có kết quả nào. Ngày hôm nay trong ví dụ: 13/12/2026.

## Ca kiểm

| Mã | Ca | Bước | Kết quả đúng |
|---|---|---|---|
| MT-265-01 | Chưa có kết quả | Mở `/toi/xet-nghiem` | `‹ Tôi`, h1, mô tả, nút **Nhập tay**, "Chưa có kết quả xét nghiệm nào"; không có thẻ liên hệ |
| MT-265-02 | Biểu mẫu trống | Bấm **Nhập tay** | `/toi/xet-nghiem/them`: Lần khám (ngày trống, nơi khám), một dòng "Chỉ số 1" trống, nút `Lưu 1 kết quả`, **Huỷ**; chưa có nút bỏ dòng |
| MT-265-03 | Lưu lần khám 4 dòng | Ngày `05/12/2026`, nơi khám `Bệnh viện Đại học Y Dược TP.HCM`; Cholesterol toàn phần `5,8` đến `5,2`; LDL-C `3.6` đến `3,4`; Huyết áp tâm thu `128`; Chỉ số khác `Vitamin D (25-OH)` `24` `ng/mL` từ `30` đến `100`; **Lưu 4 kết quả** | `POST` thân `source: "manual"`, 4 dòng, số là số (3.6, không phải chữ); về `/toi/xet-nghiem` với dải "Đã lưu 4 kết quả của lần khám 05/12/2026."; địa chỉ không còn `?da-luu` sau khi trang gỡ tham số |
| MT-265-04 | Hiển thị danh sách | Xem lần khám vừa lưu | h2 `05/12/2026`, "Bệnh viện Đại học Y Dược TP.HCM · 4 chỉ số"; thứ tự Cholesterol, LDL-C, Huyết áp tâm thu, Vitamin D; `5,8 mmol/L`, `128 mmHg`, `24 ng/mL`; "Tham chiếu ≤ 5,2 mmol/L", "Tham chiếu 30–100 ng/mL", "Phiếu không ghi khoảng tham chiếu" |
| MT-265-05 | Cờ ngoài khoảng | Xem ba dòng Cholesterol, LDL-C, Vitamin D | Mỗi dòng có huy hiệu vàng có biểu tượng cờ và chữ "Ngoài khoảng tham chiếu"; huyết áp không có cờ |
| MT-265-06 | Thẻ liên hệ | Xem trên các lần khám | "Nên liên hệ cơ sở y tế", "Có 3 kết quả nằm ngoài khoảng tham chiếu in trên phiếu. …"; không nêu tên bệnh, không nút gọi; là `section` có `h2`, không `role=alert` |
| MT-265-07 | Quy tắc kết quả mới nhất | Sửa LDL-C 05/12 thành `3,1` (trong khoảng) | Thẻ đổi thành "Có 2 kết quả…" |
| MT-265-08 | Kết quả cũ không tính | Thêm lần khám `18/06/2026` có LDL-C `3,6` đến `3,4` | Vẫn "Có 2 kết quả…"; dòng 18/06 vẫn có cờ riêng; lần khám 18/06 nằm dưới 05/12 |
| MT-265-09 | Chỉ số khác theo tên | Thêm hai kết quả `Ferritin` ở hai ngày, cũ ngoài khoảng, mới trong khoảng | Không tính vào thẻ (chỉ kết quả mới nhất của Ferritin được xét) |
| MT-265-10 | Sửa một dòng | Bấm dòng LDL-C, đổi giá trị, **Lưu thay đổi** | `/toi/xet-nghiem/<id>` điền sẵn mọi ô; `PATCH` chỉ có trường đã đổi (`{"value": 3.1}`); về danh sách với dải "Đã lưu thay đổi cho LDL-C." |
| MT-265-11 | Không đổi gì | Mở trang sửa, bấm **Lưu thay đổi** ngay | Không có request `PATCH`; về danh sách, không có dải |
| MT-265-12 | Đổi lần khám | Đổi ngày đo của một dòng | Dòng chuyển sang lần khám mới (hoặc tách lần khám) sau khi lưu; gợi ý "Đổi ngày hoặc nơi khám sẽ chuyển…" hiện dưới ô ngày |
| MT-265-13 | Xoá có xác nhận | Bấm **Xoá kết quả này** | Tấm trượt "Xoá kết quả Vitamin D (25-OH) ngày 05/12/2026?", "Kết quả đã xoá không khôi phục được.", **Xoá kết quả**, **Giữ lại**; focus vào tiêu đề tấm trượt; `Esc` và **Giữ lại** đóng, không xoá |
| MT-265-14 | Xoá xong | Bấm **Xoá kết quả** | `DELETE` 204; về danh sách với dải "Đã xoá kết quả Vitamin D (25-OH) ngày 05/12/2026."; thẻ liên hệ giảm số tương ứng; xoá hết thì thẻ biến mất |
| MT-265-15 | Lỗi ở client | Bấm **Lưu 1 kết quả** khi biểu mẫu trống | Không gọi API; khối `role=alert` nhận focus "Có 3 ô cần sửa. Kinetiq chưa lưu kết quả nào." với "Ngày đo", "Chỉ số 1: Chỉ số", "Chỉ số 1: Giá trị"; câu lỗi dưới từng ô ("Chọn ngày làm xét nghiệm.", "Chọn chỉ số cho dòng này.", "Nhập giá trị in trên phiếu."); bấm liên kết nhảy tới ô |
| MT-265-16 | Giá trị chữ, ngày tương lai | Giá trị `năm phẩy tám`; ngày `14/12/2026` | "Giá trị phải là số, ví dụ 5,8."; "Ngày đo không được sau hôm nay (13/12/2026)." |
| MT-265-17 | Cận trên nhỏ hơn cận dưới | Từ `5,2` Đến `3,9` | "Cận trên phải lớn hơn hoặc bằng cận dưới" ở ô **Đến** |
| MT-265-18 | Chỉ số khác thiếu tên | Chọn **Chỉ số khác**, để trống tên | Ô **Tên chỉ số (bắt buộc)** hiện; lỗi "Cần nhập tên chỉ số" |
| MT-265-19 | Đổi chỉ số giữ số | Chọn LDL-C, đơn vị `mg/dL`, nhập `130`; đổi sang HbA1c | Đơn vị về `%`, giá trị `130` giữ nguyên, không tự quy đổi |
| MT-265-20 | Thêm và bỏ dòng | Thêm chỉ số 2 lần, rồi bỏ dòng 2 | Dòng mới nhận focus ở ô Chỉ số, vùng live "Đã thêm chỉ số 2."; nút bỏ dòng chỉ hiện khi ≥ 2 dòng; bỏ xong số thứ tự đánh lại, focus sang dòng kế, "Đã bỏ chỉ số 2." |
| MT-265-21 | Tối đa 40 dòng | Thêm tới dòng 40 | **Thêm chỉ số** vô hiệu, câu "Đã đủ 40 chỉ số, mức tối đa cho một lần khám. Hãy lưu lần này rồi thêm tiếp." |
| MT-265-22 | Rời trang khi đã nhập | Nhập nơi khám rồi bấm `‹ Kết quả xét nghiệm`, **Huỷ** hoặc mục thanh đáy | Tấm trượt "Bỏ các kết quả chưa lưu?" / "Những số bạn vừa nhập sẽ mất."; **Tiếp tục nhập** ở lại, **Bỏ kết quả** rời trang; chưa nhập gì thì rời ngay; tải lại hoặc đóng tab hiện hộp thoại của trình duyệt |
| MT-265-23 | Lỗi 400 từ API theo dòng | Chặn request bằng DevTools hoặc gửi trực tiếp thân có `items.2.unit` sai | Câu của API hiện ở ô **Đơn vị** của dòng 3 và trong khối tóm tắt ("Chỉ số 3: Đơn vị") |
| MT-265-24 | Mất mạng, máy chủ lỗi | Bật Offline, bấm Lưu | Dải "Chưa lưu được kết quả" "Không kết nối được máy chủ Kinetiq. Các số bạn nhập vẫn còn trên màn hình…"; số còn nguyên; bật mạng bấm Lưu lại thì lưu được, không trùng dòng |
| MT-265-25 | Không tìm thấy | Mở `/toi/xet-nghiem/<uuid lạ>` | "Không tìm thấy kết quả này", nút **Về Kết quả xét nghiệm** |
| MT-265-26 | Người khác | Đăng nhập người dùng B, mở id dòng của A | Cùng màn "Không tìm thấy"; danh sách của B không có dòng của A |
| MT-265-27 | Lỗi tải danh sách | Dừng API, mở `/toi/xet-nghiem` | Nút **Nhập tay** ẩn, "Không tải được kết quả xét nghiệm" và **Thử lại**; bật API bấm **Thử lại** hiện dữ liệu |
| MT-265-28 | Đang tải | Làm chậm mạng | Skeleton, chữ ẩn "Đang tải kết quả xét nghiệm…" cho trình đọc màn hình |
| MT-265-29 | Trợ năng | VoiceOver và bàn phím | Dòng đọc "Cholesterol toàn phần, Tham chiếu nhỏ hơn hoặc bằng 5,2 mmol/L, Ngoài khoảng tham chiếu, 5,8 mmol/L"; mỗi lần khám là mục có h2; legend "Chỉ số 2"; ô lỗi có `aria-invalid` và `aria-describedby`; ô cao 48, nút bỏ dòng 44×44 |
| MT-265-30 | Hai kích thước | Chụp danh sách, biểu mẫu, trang sửa ở 402×874 và 430×932 | Không tràn ngang, thanh đáy không che nút **Lưu** khi cuộn hết, không chữ tiếng Anh ngoài thuật ngữ đã chốt |

## Dọn dẹp

Dừng API và web đã chạy (ghi PID lúc khởi động), đóng Chrome headless nếu dùng, xoá tệp tạm chứa mật khẩu.
