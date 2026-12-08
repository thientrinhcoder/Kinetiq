# Kịch bản manual test #28: Trang Admin tạo tài khoản (`/quan-tri`)

Story [#28](https://github.com/thientrinhcoder/Kinetiq/issues/28), feature #25 F1.3. Nhánh
`feat/f1.3-fe-admin` (sau khi merge: `feat/f1.3-admin-accounts`). Ngày viết 07/12/2026, múi giờ
Asia/Ho_Chi_Minh.

## Chuẩn bị

| Hạng mục | Giá trị |
|---|---|
| Khung hình | iPhone 16 Pro **402×874** và iPhone 15 Pro Max **430×932**, deviceScaleFactor 2, chạm (`isMobile`, `hasTouch`) |
| Chế độ mock | `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=mock pnpm --filter @kinetiq/web exec next dev -p <cổng web>` |
| Chế độ api thật | api `pnpm --filter @kinetiq/api dev` (cổng 43x1, database `kinetiq_f13_<luồng>` trên Postgres 5433) + web `NEXT_PUBLIC_KINETIQ_DATA_SOURCE=api` cổng 44x1; cần `apps/api/.env` của chính worktree |
| Trước mỗi lần chạy mock | Xoá localStorage của origin (khoá `kinetiq.mockAuth`, `kinetiq.mockPasswords`, `kinetiq.mockMembers`) để dữ liệu về mẫu |
| Bằng chứng | Ảnh `evidence/28/MT-28-NN-<khung>.png`; với api thật thêm request/response JSON của `/api/admin/users` |

Tài khoản mẫu ở mock: Admin `admin@kinetiq.local` (Nguyễn Minh Anh); thành viên Trần Thị Lan
`lan.tran@kinetiq.local` có sẵn và còn mật khẩu tạm. Ở api thật: Admin seed của database, Trần Thị Lan
được tạo trong MT-28-03 nếu chưa có. Người mới để tạo: Nguyễn Minh Khôi `khoi.nguyen@kinetiq.local`.

Mật khẩu chỉ để trong biến shell, không ghi vào ảnh chụp hay tệp:

```sh
export KQ_ADMIN_PW='…'   # mock: hằng MOCK_ADMIN_PASSWORD trong apps/web/src/lib/auth/mock.ts; api: mật khẩu seed Admin
export KQ_LAN_PW='…'     # mock: mật khẩu tạm của Lan trong fixture changePasswordRequestFixture.currentPassword
export KQ_NEW_PW='…'     # mật khẩu mới Khôi đặt ở MT-28-11, ≥ 10 ký tự, có chữ và số
```

Mật khẩu tạm của Khôi do nút **Tạo mật khẩu** sinh (dạng `abcd-ef23-gh45`); ghi vào biến
`KQ_KHOI_TMP` ngay khi thấy trong thông báo thành công.

## Khả năng chạy theo chế độ

| Mã | Ca | Mock | Api thật |
|---|---|---|---|
| MT-28-01 | Admin vào qua `/toi` | Có | Có |
| MT-28-02 | Tạo thành công | Có | Có (kèm JSON 201) |
| MT-28-03 | Email trùng | Có (Lan có sẵn) | Có (JSON 409) |
| MT-28-04 | Mật khẩu yếu | Có (chặn ở giao diện) | Có; `400 WEAK_PASSWORD` từ máy chủ chỉ thấy khi gửi thẳng bằng curl |
| MT-28-05 | Lỗi trường | Có | Có; `400 VALIDATION_FAILED` từ máy chủ chỉ thấy khi gửi thẳng bằng curl |
| MT-28-06 | Mất mạng khi gửi | Có | Có |
| MT-28-07 | Danh sách lỗi và Thử lại | Có (giả lập `navigator.onLine = false`) | Có (dừng api) |
| MT-28-08 | Member vào `/quan-tri` thấy không có quyền | Có, nhưng không chứng minh được "không gọi API" vì mock không gửi request | Có, phải chứng minh không có request `GET /api/admin/users` |
| MT-28-09 | Member không có liên kết ở `/toi` | Có | Có |
| MT-28-10 | Chưa đăng nhập bị chuyển | Có | Có |
| MT-28-11 | Người mới đăng nhập bằng mật khẩu tạm bị buộc đổi | Có | Có |
| MT-28-12 | `/dang-nhap` không có lối đăng ký | Có | Có |
| MT-28-13 | Tiêu chí chung (cuộn ngang, vùng chạm, tiêu đề) | Có | Có |

## Các ca

### MT-28-01: Admin vào Quản trị gia đình qua `/toi`

- **Bước:** đăng nhập `admin@kinetiq.local` / `$KQ_ADMIN_PW`; mở `/toi`; bấm dòng **Quản trị gia đình**.
- **Mong đợi:** ở `/toi`, ngay dưới thẻ "Hồ sơ và gia đình" có dòng "Quản trị gia đình" với mô tả
  "Thêm thành viên và xem tài khoản trong gia đình." và mũi tên; dòng cao ≥ 56 px, rộng hết cột. Bấm
  thì tới `/quan-tri`: tiêu đề "Quản trị gia đình", khối "Thêm thành viên", rồi "Thành viên (n)" với
  Admin đầu tiên (huy hiệu "Admin"), các thành viên theo ngày tạo tăng dần, ngày dạng "Tạo ngày
  14/11/2026". Tab trình duyệt: "Quản trị gia đình · Kinetiq".

### MT-28-02: Tạo tài khoản thành công

- **Dữ liệu:** Họ tên `Nguyễn Minh Khôi`, Email `khoi.nguyen@kinetiq.local`, mật khẩu tạm từ nút **Tạo mật khẩu**.
- **Bước:** điền, bấm **Tạo mật khẩu**, bấm **Tạo tài khoản**.
- **Mong đợi:** nút đổi "Đang tạo tài khoản…" và không bấm lại được; rồi khối xanh "Đã tạo tài khoản
  cho Nguyễn Minh Khôi (khoi.nguyen@kinetiq.local)." kèm "Gửi mật khẩu tạm cho họ qua kênh riêng.",
  mật khẩu tạm và nút **Sao chép** (bấm đổi "Đã chép"). Ba ô trống. Danh sách tăng thêm 1, dòng Nguyễn
  Minh Khôi ở cuối có vạch xanh bên trái, huy hiệu "Thành viên", "Chờ đổi mật khẩu", "Vừa thêm", "Tạo
  ngày 07/12/2026". Api thật: `POST /api/admin/users` thân đúng ba trường `{ name, email,
  temporaryPassword }` (không có `role`), phản hồi `201 { user: { role: "member", mustChangePassword:
  true, … } }`.

### MT-28-03: Email đã có tài khoản

- **Dữ liệu:** Họ tên `Trần Thị Lan`, Email `LAN.TRAN@kinetiq.local` (chữ hoa), mật khẩu tạm từ **Tạo mật khẩu**.
  Api thật: nếu chưa có Lan thì tạo `lan.tran@kinetiq.local` trước như MT-28-02.
- **Mong đợi:** dưới ô Email: "Email này đã có tài khoản trong gia đình.", ô viền đỏ và nhận con trỏ;
  giá trị đã gõ giữ nguyên; danh sách không đổi. Api thật: `409 { error: { code: "EMAIL_TAKEN" } }`.

### MT-28-04: Mật khẩu tạm yếu

- **Dữ liệu:** Họ tên `Nguyễn Minh Khôi`, Email `khoi.nguyen@kinetiq.local`, mật khẩu tạm `abcdefghij` (không có số).
- **Mong đợi:** dưới ô Mật khẩu tạm: "Mật khẩu cần ít nhất 10 ký tự, gồm cả chữ và số.", con trỏ về ô
  đó; chỉ báo độ mạnh còn thiếu "Có chữ số"; không có request. Api thật (curl, cookie Admin):
  `POST /api/admin/users` với mật khẩu `abcdefghij` trả `400 WEAK_PASSWORD`.

### MT-28-05: Lỗi từng trường

- **Bước:** để trống cả ba ô, bấm **Tạo tài khoản**; sau đó nhập Email `khoi.nguyen@` rồi gửi lại.
- **Mong đợi:** lần 1: lỗi dưới cả ba ô ("Nhập họ tên của thành viên.", lời yêu cầu email, lời yêu cầu
  mật khẩu tạm), con trỏ về ô Họ tên, không có request. Lần 2: "Email chưa đúng định dạng, ví dụ
  lan.tran@kinetiq.local." dưới ô Email. Api thật (curl): thân có thêm `"role": "admin"` trả
  `400 VALIDATION_FAILED`.

### MT-28-06: Mất mạng khi gửi

- **Bước:** điền như MT-28-02 với `khoi.nguyen@kinetiq.local` (api thật: dùng email chưa tồn tại);
  bật chế độ máy bay hoặc DevTools Network: Offline (Playwright: `context.setOffline(true)` hoặc giả lập
  `navigator.onLine = false`); bấm **Tạo tài khoản**.
- **Mong đợi:** khối "Bạn đang ngoại tuyến" kèm lời hướng dẫn; giá trị đã gõ giữ nguyên; không tạo
  tài khoản. Bật mạng lại và gửi lại thì thành công như MT-28-02.

### MT-28-07: Danh sách lỗi và Thử lại

- **Bước (mock):** đặt `navigator.onLine = false` trước khi tải `/quan-tri` (script tự kiểm dùng
  `addInitScript`); tải trang; trả `navigator.onLine` về `true`; bấm **Thử lại**.
- **Bước (api thật):** dừng tiến trình api; tải `/quan-tri` (phiên đã có từ trước, AuthGate cũng có thể
  báo lỗi phiên; nếu vậy dùng DevTools chặn riêng URL `/api/admin/users`); bỏ chặn; bấm **Thử lại**.
- **Mong đợi:** mục "Thành viên" hiện "Không tải được danh sách thành viên" với nút **Thử lại**; khối
  "Thêm thành viên" vẫn dùng được. Bấm **Thử lại**: nút ở trạng thái đang thử lại rồi danh sách hiện
  đủ "Thành viên (n)".

### MT-28-08: Member vào `/quan-tri` thấy trang không có quyền

- **Tiền đề:** một member đã đổi mật khẩu (Nguyễn Minh Khôi sau MT-28-11, đăng nhập bằng `$KQ_NEW_PW`).
- **Bước:** mở thẳng `/quan-tri`. Api thật: mở DevTools Network (hoặc Playwright `page.on("request")`)
  trước khi tải.
- **Mong đợi:** "Bạn không có quyền xem trang này", lời "Quản trị gia đình chỉ dành cho Admin…" và nút
  **Về Hôm nay** tới `/`; không có biểu mẫu hay danh sách. **Không có request nào tới
  `/api/admin/users`.** (Api thật, curl với cookie member: `GET /api/admin/users` trả `403 FORBIDDEN`.)

### MT-28-09: Member không thấy liên kết ở `/toi`

- **Bước:** member như MT-28-08 mở `/toi`.
- **Mong đợi:** không có dòng "Quản trị gia đình", trang không có thẻ `a[href="/quan-tri"]`; vẫn có
  "Đổi mật khẩu" và **Đăng xuất**, không có "Đặt lại mật khẩu cho thành viên".

### MT-28-10: Chưa đăng nhập bị chuyển

- **Bước:** xoá phiên (mock: xoá localStorage; api: xoá cookie), mở `/quan-tri`; rồi đăng nhập Admin.
- **Mong đợi:** địa chỉ thành `/dang-nhap?tiep=%2Fquan-tri`, không thấy nội dung quản trị, không có
  request `/api/admin/users`. Đăng nhập xong quay về `/quan-tri`.

### MT-28-11: Người mới đăng nhập bằng mật khẩu tạm bị buộc đổi

- **Bước:** sau MT-28-02, **Đăng xuất**; đăng nhập `khoi.nguyen@kinetiq.local` / `$KQ_KHOI_TMP`; ở
  `/doi-mat-khau` nhập mật khẩu tạm và `$KQ_NEW_PW` hai lần, bấm **Lưu mật khẩu mới**; thử mở
  `/quan-tri` trước khi đổi.
- **Mong đợi:** đăng nhập xong vào `/doi-mat-khau` ("Đặt mật khẩu mới"), không có thanh điều hướng đáy;
  mở `/quan-tri` hay `/toi` trước khi đổi vẫn bị đưa về `/doi-mat-khau`. Đổi xong vào được app; đăng
  nhập lại bằng `$KQ_KHOI_TMP` bị từ chối "Email hoặc mật khẩu không đúng.". Ở `/quan-tri` của Admin,
  dòng Khôi hết huy hiệu "Chờ đổi mật khẩu" sau khi tải lại.

### MT-28-12: `/dang-nhap` không có lối đăng ký

- **Bước:** mở `/dang-nhap` khi chưa đăng nhập; tìm trong trang chữ "Đăng ký", "Tạo tài khoản" và liên
  kết `/dang-ky`.
- **Mong đợi:** không có liên kết hay nút đăng ký nào; chỉ có đăng nhập bằng email/mật khẩu và passkey.
  Mở `/dang-ky` trả trang 404.

### MT-28-13: Tiêu chí chung trên `/quan-tri`, `/toi`

- **Mong đợi ở cả hai khung:** `document.documentElement.scrollWidth === clientWidth` (không cuộn
  ngang); tiêu đề không nằm dưới Dynamic Island; thanh đáy cộng `safe-area-inset-bottom` và không che
  nút cuối khi cuộn hết; mọi nút, liên kết, ô nhập trong `main` ≥ 44×44; trạng thái "Chờ đổi mật khẩu",
  "Vừa thêm", "Admin" có biểu tượng và chữ, không chỉ màu; mỗi trang đúng một `h1`.

## Kết quả tự kiểm của dev (mock, web 4431, 07/12/2026)

Script Playwright chạy MT-28-01 đến MT-28-12 ở cả hai khung, ảnh ở `evidence/28/self-check/`
(`01-…` đến `14-…`). Cả hai khung: không cuộn ngang, không phần tử nào dưới 44 px trong `main`,
`/dang-nhap` không có chữ "đăng ký"/"tạo tài khoản", member ở `/toi` không có liên kết `/quan-tri`,
không có request `/api/admin/users` nào (mock không gửi request nên không chứng minh MT-28-08 ở mức
mạng). Api thật chưa chạy vì worktree `fe-admin` chưa có `apps/api/.env`.
