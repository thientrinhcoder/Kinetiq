# Manual test #263: thẻ Hồ sơ sức khoẻ trên `/toi` và trang sửa `/toi/ho-so`

Đặc tả: [`docs/design/health-profile.md`](../../../docs/design/health-profile.md) §2–§4. Báo cáo:
[fe-profile-261213-f14-health-profile-card.md](../../reports/fe-profile-261213-f14-health-profile-card.md).
API: `GET` và `PUT /api/me/profile`.

## Chuẩn bị

- Database riêng (ví dụ `kinetiq_f14_feprofile`) trên `kinetiq-postgres` cổng 5433, đã `db:setup`, `migrate`,
  `queue:migrate`, `seed:admin`. API cổng 4922, web cổng 4932 (`apps/web/.env.local`: `KINETIQ_API_URL` trỏ 4922,
  nguồn dữ liệu `api`). Kiểm cổng trống trước khi chạy; dừng đúng tiến trình đã chạy khi xong.
- Đăng nhập bằng tài khoản seed, mở màn 402×874 rồi 430×932 (DevTools hoặc iPhone). Mật khẩu không ghi vào tệp.
- Đưa hồ sơ về trống khi cần: `UPDATE user_profile ...` hoặc dùng người dùng mới (hồ sơ mặc định).

## Ca kiểm

| Mã | Ca | Bước | Kết quả đúng |
|---|---|---|---|
| MT-263-01 | Hồ sơ trống | Mở `/toi` với người dùng chưa lưu hồ sơ | Sáu dòng đúng thứ tự; năm sinh, giới tính, cân nặng, chiều cao, hút thuốc hiện `Chưa nhập` (chữ xám); Nhu cầu ngủ `7g30p` kèm "Mặc định vì chưa có năm sinh."; có lời nhắc "Nhập năm sinh và giới tính…" |
| MT-263-02 | Dòng liên kết | Cuộn xuống cuối thẻ, bấm **Kết quả xét nghiệm** | Chuyển `/toi/xet-nghiem` (404 tới khi luồng xét nghiệm giao) |
| MT-263-03 | Mở trang sửa | Bấm **Sửa** | `/toi/ho-so`: liên kết `‹ Tôi`, tiêu đề, sáu điều khiển, nút **Lưu hồ sơ** và **Huỷ**; ô số trống, giới tính và hút thuốc chọn `Chưa trả lời`, nhu cầu ngủ `Mặc định theo tuổi (7g30p)` |
| MT-263-04 | Nhãn mặc định theo năm sinh | Gõ năm sinh `2012`, rồi `1950`, rồi xoá | Nhãn lựa chọn đầu đổi `(8g30p)`, `(7g00p)`, `(7g30p)` |
| MT-263-05 | Lưu đủ trường | Năm sinh `1988`, Nam, cân nặng `68,5`, chiều cao `172`, nhu cầu ngủ `8g00p`, `Đã bỏ` năm `2019`, bấm **Lưu hồ sơ** | Về `/toi`, dải "Đã lưu hồ sơ sức khoẻ. Kinetiq đang tính lại điểm 28 ngày gần nhất…"; thẻ hiện `68,5 kg`, `Đã bỏ từ 2019`, `8g00p` + "Bạn tự chỉnh."; lời nhắc thiếu biến mất; địa chỉ không còn `?da-luu` |
| MT-263-06 | Tải lại không hiện lại dải | Sau MT-263-05 tải lại trang | Không còn dải; giá trị vẫn đúng |
| MT-263-07 | Dấu chấm và dấu phẩy | Cân nặng `68.5` rồi `68,5` | Cả hai được nhận, lưu `68.5`; không đổi giá trị thì không gọi API |
| MT-263-08 | Chỉ gửi trường đã đổi | Đổi riêng cân nặng, theo dõi tab Network | `PUT /api/me/profile` thân chỉ `{"weightKg": …}` |
| MT-263-09 | Không đổi gì | Mở trang sửa, bấm **Lưu hồ sơ** ngay | Không có request `PUT`; về `/toi`, không có dải |
| MT-263-10 | Chỉ chiều cao hoặc hút thuốc | Đổi chiều cao, lưu | Dải "Đã lưu hồ sơ sức khoẻ." (không nhắc tính lại điểm) |
| MT-263-11 | Năm bỏ thuốc chỉ hiện khi `Đã bỏ` | Chọn lần lượt bốn lựa chọn hút thuốc | Ô **Năm bỏ thuốc** chỉ hiện, thụt vào, dưới `Đã bỏ`; chọn lại `Đã bỏ` vẫn giữ số đã gõ |
| MT-263-12 | Đổi khỏi `Đã bỏ` | Hồ sơ đang `Đã bỏ từ 2019`, chọn `Chưa từng hút`, lưu | Thân `PUT` có `smokingStatus: "never"` và `smokingQuitYear: null`; API trả 200; thẻ hiện `Chưa từng hút` |
| MT-263-13 | Lỗi ở client | Năm sinh `1850`, cân nặng `sáu mươi`, chiều cao `99`, bấm Lưu | Không gọi API; khối "Có 3 ô cần sửa. Hồ sơ của bạn chưa thay đổi." nhận focus; mỗi ô có câu lỗi ("Năm sinh phải từ 1900 đến 2026.", "Cân nặng phải là số, ví dụ 68,5.", "Chiều cao phải từ 100 đến 230 cm."); liên kết trong khối nhảy tới ô |
| MT-263-14 | Năm bỏ thuốc trước năm sinh | Năm sinh `1988`, `Đã bỏ`, năm bỏ `1987` | "Năm bỏ thuốc không được trước năm sinh." |
| MT-263-15 | Lỗi 400 từ API | Đặt sẵn năm bỏ thuốc 2019 rồi đổi năm sinh `2020` | Khối tóm tắt và ô **Năm bỏ thuốc** hiện nguyên `details[].message` của API |
| MT-263-16 | Nhu cầu ngủ lẻ | Đặt `sleep_need_base_min = 455` trong DB, mở trang sửa | Có lựa chọn `7g35p (đang dùng)` đúng giữa `7g30p` và `7g45p`, đang được chọn |
| MT-263-17 | Đang lưu | Làm chậm mạng (Slow 3G), bấm Lưu | Nút `Đang lưu…`, `aria-busy`, ô không sửa được, **Huỷ** vẫn bấm được |
| MT-263-18 | Lỗi 503 | Dừng worker/hàng đợi để API trả 503, hoặc chặn request bằng DevTools trả 503 | Dải "Hệ thống đang bận" kèm câu của API, nhận focus; giá trị đã nhập còn nguyên; bấm Lưu để thử lại |
| MT-263-19 | Mất mạng | Bật Offline, bấm Lưu | Dải "Chưa gửi được hồ sơ" |
| MT-263-20 | Lỗi tải hồ sơ | Dừng API, mở `/toi` | Thẻ giữ đầu thẻ, ẩn nút **Sửa**, hiện "Không tải được hồ sơ sức khoẻ" và **Thử lại**; dòng **Kết quả xét nghiệm** vẫn có; bật API, bấm **Thử lại** hiện hồ sơ |
| MT-263-21 | Trợ năng | Dùng VoiceOver và bàn phím | `dl` đọc theo cặp nhãn/giá trị; Tab: **Sửa** → **Kết quả xét nghiệm**; mỗi radio là radio thật, hàng cao ≥ 48; ô lỗi có `aria-invalid` và `aria-describedby`; vòng focus nhìn rõ |
| MT-263-22 | Hai kích thước | Chụp `/toi` và `/toi/ho-so` ở 402×874 và 430×932 | Không tràn ngang, không bị thanh đáy che nút **Huỷ**, không chữ tiếng Anh |

## Dọn dẹp

Dừng API và web đã chạy (ghi PID lúc khởi động), đóng Chrome headless nếu dùng, xoá tệp tạm chứa mật khẩu.
