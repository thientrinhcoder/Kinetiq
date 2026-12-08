# Màn đăng nhập và tài khoản

Bố cục, lời văn, trạng thái và hành vi của các màn đăng nhập, đổi mật khẩu và passkey. Quy tắc
nghiệp vụ và lời lỗi gốc nằm ở [`docs/auth-account-rules.md`](../auth-account-rules.md); tệp này
không lặp lại quy tắc, chỉ nói giao diện thể hiện chúng thế nào.

| Nội dung | Nguồn |
|---|---|
| Thành phần trình bày | `apps/web/src/components/auth/` |
| Lời hiển thị dùng chung | `apps/web/src/components/auth/auth-messages.ts` (`AUTH_MESSAGES`, `lockMinutes`) |
| Kiểm tra độ mạnh phía giao diện | `apps/web/src/components/auth/password-rules.ts` (`checkPassword`) |
| Trang thử mọi trạng thái | `/thu-dang-nhap` (chạy `pnpm --filter @kinetiq/web dev`) |

Các thành phần chỉ trình bày: nhận `state` và callback, không gọi API, không tự điều hướng. Nơi
dùng (màn `/dang-nhap`, `/doi-mat-khau`, `/toi`) ánh xạ mã lỗi máy chủ sang `state`.

## 1. Thành phần và trạng thái

`state` luôn là một union có trường `kind`. Truyền đối tượng lấy từ `useState`, không tạo literal
mới mỗi lần dựng: các biểu mẫu so tham chiếu để biết trạng thái vừa đổi (đưa con trỏ tới ô lỗi,
bắt đầu lại đồng hồ khoá).

### `LoginForm` (màn `/dang-nhap`)

```tsx
<LoginForm
  state={state}                 // LoginFormState
  defaultEmail={lastEmail}
  onSubmit={({ email, password }) => …}
  onPasskey={() => …}
/>
```

| `state.kind` | Khi nào | Thể hiện |
|---|---|---|
| `idle` | Mặc định | Không thông báo |
| `submitting` | Đang gọi đăng nhập | Nút "Đang đăng nhập…" có vòng xoay; nút passkey vô hiệu |
| `passkey-pending` | Hộp thoại passkey của hệ thống đang mở | Nút passkey "Đang chờ passkey…"; nút Đăng nhập vô hiệu |
| `invalid-credentials` | `INVALID_CREDENTIALS` | Khối đỏ "Email hoặc mật khẩu không đúng." Không đánh dấu ô nào sai |
| `invalid-credentials`, `attemptsLeft: 1` | Lần sai thứ 4 | Thêm dòng "Còn 1 lần thử trước khi tài khoản bị khoá 15 phút.", biểu tượng tam giác |
| `locked`, `retryAfterSeconds` | `ACCOUNT_LOCKED` | Khối đỏ có ổ khoá "…Thử lại sau 12 phút."; nút Đăng nhập vô hiệu; số phút tự giảm |
| `passkey-cancelled` | Người dùng huỷ hộp thoại passkey | Khối xám "Đã huỷ đăng nhập bằng passkey." |
| `passkey-unsupported` | Không có WebAuthn | Khối xám "Thiết bị này chưa hỗ trợ passkey. Hãy đăng nhập bằng mật khẩu."; nút passkey vô hiệu |
| `offline` | `navigator.onLine` false hoặc lỗi mạng | Khối xám có Wi-Fi gạch "Bạn đang ngoại tuyến"; nút Đăng nhập vẫn bấm được để thử lại |
| `unavailable` | Máy chủ lỗi (5xx, 429) hoặc lỗi không nhận ra | Khối đỏ "Đã có lỗi xảy ra. Vui lòng thử lại sau."; nút Đăng nhập vẫn bấm được |
| `session-expired` | Bị đưa về vì `UNAUTHENTICATED` | Khối xám "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại." |

Đồng hồ khoá: số phút làm tròn lên (`lockMinutes(690)` = 12), đếm theo đồng hồ máy và tính lại khi
app quay về từ nền (`visibilitychange`), vì iOS dừng bộ hẹn giờ khi PWA ở nền. Về 0 thì gọi
`onLockExpired` một lần, mở lại nút và hiện "Đã hết thời gian khoá. Bạn có thể đăng nhập lại." cho
tới khi nơi dùng đổi `state`. Nơi dùng không nên đổi `state` về `idle` trong `onLockExpired`, vì làm vậy
sẽ xoá luôn thông báo hết khoá; thường chỉ cần không truyền prop này. Passkey vẫn bấm được khi bị khoá; máy chủ quyết định có cho hay không.

Lỗi phía giao diện (trước khi gọi `onSubmit`): email trống "Nhập email của bạn.", mật khẩu trống
"Nhập mật khẩu.". Không kiểm định dạng email ở đây: email sai định dạng nhận cùng lỗi
`INVALID_CREDENTIALS` như email lạ.

### `ForcePasswordChangeForm` (màn `/doi-mat-khau`)

```tsx
<ForcePasswordChangeForm state={state} email={session.email} onSubmit={({ newPassword }) => …} onSignOut={signOut} />
```

| `state.kind` | Thể hiện |
|---|---|
| `idle` | Ô trống, chỉ báo độ mạnh 0/3 |
| `submitting` | Nút "Đang lưu…"; nút Đăng xuất vô hiệu |
| `weak-password` | `WEAK_PASSWORD` dưới ô mật khẩu mới |
| `mismatch` | "Mật khẩu nhập lại chưa khớp." dưới ô nhập lại (biểu mẫu cũng tự phát hiện khi gửi) |
| `offline` | Khối ngoại tuyến, giữ giá trị đã gõ |

Mô tả dưới tiêu đề là lời của `PASSWORD_CHANGE_REQUIRED`. `onSignOut` có thì hiện nút ghost
"Đăng xuất" để người dùng không bị kẹt ở màn bắt buộc.

### `ChangePasswordCard` (khối trong `/toi`)

`state.kind`: `idle`, `submitting` ("Đang đổi mật khẩu…"), `wrong-current-password` ("Mật khẩu
hiện tại không đúng." dưới ô hiện tại), `weak-password`, `mismatch`, `success`, `offline`.
`success` hiện khối xanh có dấu tích "Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất." và
xoá cả ba ô. Nút là `secondary` vì `/toi` có nhiều khối, không có hành động chính duy nhất.

### `PasskeyCard` và `PasskeyBanner`

```tsx
<PasskeyCard passkeys={list} state={state} deletingId={deletingId} onAdd={add} onDelete={(id) => …} />
<PasskeyBanner adding={adding} onAdd={add} onDismiss={hideUntilNextSignIn} />
```

`PasskeyItem`: `{ id, name, createdAt, lastUsedAt? }`; ngày qua `formatDate` ("Thêm ngày
14/11/2026 · Dùng lần cuối 06/12/2026", `lastUsedAt: null` thì "Chưa dùng lần nào"). Bỏ trống
`lastUsedAt` thì chỉ hiện "Thêm ngày 14/11/2026": Better Auth không ghi lần dùng cuối.

| `PasskeyCardState.kind` | Thể hiện |
|---|---|
| `idle` | Danh sách, hoặc khối trống "Chưa có passkey nào" |
| `adding` | Nút "Đang chờ passkey…" |
| `add-cancelled` | "Đã huỷ thêm passkey." |
| `add-failed` | "Chưa thêm được passkey. Hãy thử lại sau ít phút." (đỏ) |
| `unsupported` | "Thiết bị này chưa hỗ trợ passkey."; nút thêm vô hiệu |
| `delete-failed` | "Chưa xoá được passkey. Hãy thử lại sau ít phút." (đỏ) |
| `offline` | Khối ngoại tuyến |

Xoá luôn qua bước xác nhận trong dòng: bấm thùng rác mở câu hỏi "Xoá passkey này? Bạn sẽ không
đăng nhập bằng “iPhone 16 Pro” được nữa. Mật khẩu vẫn dùng bình thường." với nút `danger`
"Xoá passkey" và ghost "Giữ lại". `deletingId` trùng dòng thì nút xác nhận "Đang xoá…". Xoá xong
nơi dùng bỏ dòng khỏi `passkeys` rồi nên đưa con trỏ về nút "Thêm passkey".

`PasskeyBanner` chỉ hiện cho Admin chưa có passkey (quy tắc 7), đặt trên đầu nội dung màn chính.
Nút đóng 44×44 có nhãn "Để sau" chỉ ẩn tạm; nơi dùng quyết định ẩn tới khi nào.

### `AdminResetPasswordCard`

`state.kind`: `idle`, `submitting` ("Đang đặt mật khẩu tạm…"), `weak-password`,
`member-not-found` ("Không tìm thấy thành viên có email này trong gia đình." dưới ô email),
`forbidden` (lời `FORBIDDEN`), `offline`, `success` mang `email` ("Đã đặt mật khẩu tạm cho
lan.nguyen@gmail.com." và nhắc báo trực tiếp). Cả hai ô dùng `autocomplete="off"` để Safari không
gợi ý mật khẩu mạnh hay lưu mật khẩu tạm vào Keychain của Admin.

## 2. Bố cục

Mọi màn dùng chung khung của `layout.tsx` (`px-gutter`, đầu trang dính có `--safe-top`), nên nội
dung không nằm dưới Dynamic Island và không cuộn ngang ở 402×874 và 430×932.

`/dang-nhap`, từ trên xuống, khoảng cách khối `gap-6`:

1. Dấu Kinetiq 48px (vòng ba cung quanh chữ K, tô bằng token) và chữ "Kinetiq" `text-title-3`.
2. `h1` "Đăng nhập" `text-title-1`, mô tả `text-body text-text-muted`.
3. Khối thông báo (chỉ khi có), ngay trên ô nhập để người dùng thấy trước khi gõ lại.
4. Ô Email, ô Mật khẩu (`gap-4`). Ô cao 48px, chữ 16px.
5. Nút chính "Đăng nhập" toàn chiều rộng, đường kẻ "hoặc", nút phụ "Đăng nhập bằng passkey".
6. "Quên mật khẩu? Nhờ Admin đặt lại cho bạn." `text-footnote text-text-muted`, không phải liên kết
   (không có luồng tự đặt lại).

Màn đăng nhập thật không nên hiện thanh điều hướng đáy (người chưa đăng nhập không vào được các tab);
việc ẩn nó thuộc luồng dựng route. Nếu ẩn, giữ đệm đáy bằng `--safe-bottom` để nút cuối không sát
thanh Home.

`/doi-mat-khau` cùng khung: dấu Kinetiq, `h1` "Đặt mật khẩu mới", lời bắt buộc và "Tài khoản:
lan.nguyen@gmail.com", hai ô, chỉ báo độ mạnh dưới ô đầu, nút "Lưu mật khẩu mới", nút "Đăng xuất".

Trong `/toi`, `ChangePasswordCard`, `PasskeyCard`, `AdminResetPasswordCard` là `Card` (`bg-surface`,
`rounded-lg`, `p-4`), đầu thẻ có biểu tượng tròn 40px, `h2` `text-headline` và mô tả. Xếp cách
nhau `gap-3`.

Khối thông báo (`AuthNotice`): `rounded-md`, viền 1px, biểu tượng 20px bên trái.

| Loại | Nền / viền | Biểu tượng | Vai trò |
|---|---|---|---|
| Lỗi | `recovery-low-soft` / `danger` | Vòng tròn chấm than, tam giác (còn 1 lần), ổ khoá (bị khoá) | `role="alert"` |
| Thông tin | `surface-raised` / `border` | Chữ i, chìa khoá (passkey), Wi-Fi gạch (ngoại tuyến) | `role="status"` |
| Thành công | `recovery-good-soft` / `recovery-good` | Dấu tích trong vòng | `role="status"` |

Chữ trong khối luôn `text` (cặp đã đo trong [`contrast-report.md`](contrast-report.md)); màu chỉ
ở viền và biểu tượng, và mỗi loại có biểu tượng riêng nên không phụ thuộc màu.

Chỉ báo độ mạnh: thanh ba nấc (trang trí, `aria-hidden`) và tóm tắt "Đạt 2/3 yêu cầu" hoặc "Mật
khẩu đã đạt yêu cầu" (xanh `success`), dưới là ba điều kiện "Ít nhất 10 ký tự", "Có chữ cái", "Có
chữ số", mỗi điều kiện có dấu tích hoặc vòng tròn rỗng. Đây là quy tắc đạt/không đạt, không phải
thang "yếu/trung bình/mạnh", để khớp đúng điều máy chủ kiểm.

## 3. Bàn phím iOS

| Ô | `type` | `inputMode` | `autocomplete` | `enterKeyHint` | Return làm gì |
|---|---|---|---|---|---|
| Email đăng nhập | `email` | `email` | `username webauthn` | `next` | Sang ô mật khẩu |
| Mật khẩu đăng nhập | `password` | — | `current-password` | `go` | Gửi |
| Mật khẩu hiện tại (`/toi`) | `password` | — | `current-password` | `next` | Sang ô mật khẩu mới |
| Mật khẩu mới | `password` | — | `new-password` | `next` | Sang ô nhập lại |
| Nhập lại mật khẩu mới | `password` | — | `new-password` | `done` | Gửi |
| Email thành viên (Admin) | `email` | `email` | `off` | `next` | Sang ô mật khẩu tạm |
| Mật khẩu tạm (Admin) | `password` | — | `off` | `done` | Gửi |

- Mọi ô tắt `autoCapitalize`, `autoCorrect`, `spellCheck`; chữ 16px nên Safari không tự phóng to.
- `username webauthn` cho phép Safari gợi ý passkey ngay trên thanh QuickType khi chạm ô email
  (conditional mediation); nút "Đăng nhập bằng passkey" là đường dự phòng rõ ràng.
- Biểu mẫu đổi mật khẩu có ô `username` ẩn chứa email để iCloud Keychain lưu mật khẩu mới đúng
  tài khoản.
- Không bị bàn phím che: các màn không có phần tử `fixed` ở đáy; ô nhập nằm trong luồng tài liệu nên
  Safari tự cuộn ô đang focus lên trên bàn phím. Không đặt `height: 100dvh` cố định cho khung biểu
  mẫu hay `overflow: hidden` trên `body`, vì sẽ chặn cú cuộn đó.
- Nút hiện/ẩn mật khẩu nằm trong khung ô, không nhận Return. Nút chặn `pointerdown` nên chạm vào nó
  không lấy focus khỏi ô và bàn phím không đóng giữa lúc gõ; phím Tab vẫn tới được nút. Hành vi này
  cần soát lại trên iPhone thật (trang `/thu-dang-nhap`).

## 4. Focus

- Mở màn không tự focus ô nào (tránh bàn phím bật lên che nội dung khi mới vào).
- Gửi với ô trống: con trỏ tới ô lỗi đầu tiên.
- `invalid-credentials` sau khi gửi: con trỏ về ô mật khẩu và chọn sẵn chữ để gõ lại ngay.
- Lỗi máy chủ của biểu mẫu đổi mật khẩu: con trỏ tới ô liên quan (`wrong-current-password` → ô
  hiện tại, `weak-password` → ô mới, `mismatch` → ô nhập lại; Admin: `member-not-found` → ô email).
- Chỉ chuyển con trỏ khi `state` đổi sau lần dựng đầu (`useOnStateChange`), nên tải lại trang ở
  trạng thái lỗi không giành focus.
- Xoá passkey: mở xác nhận → con trỏ tới "Giữ lại" (nút an toàn); "Giữ lại" → con trỏ về thùng rác
  của dòng đó.
- Thứ tự Tab màn đăng nhập: Email → Mật khẩu → Hiện mật khẩu → Đăng nhập → Đăng nhập bằng passkey.

## 5. Trợ năng

- Mỗi biểu mẫu `aria-labelledby` trỏ tới tiêu đề, `aria-busy` khi đang gửi; nút đang xử lý giữ
  focus và chặn bấm lặp (thuộc tính sẵn của `Button`).
- Lỗi ô nối `aria-describedby` (lỗi trước). Ô mật khẩu mới và mật khẩu tạm nối thêm chỉ báo độ mạnh;
  mỗi điều kiện có chữ ẩn ": đạt" / ": chưa đạt". Không đặt vùng live trên chỉ báo để khỏi đọc lại
  mỗi phím.
- Nút hiện/ẩn mật khẩu là `IconButton` 44×44, `aria-pressed`, tên đổi "Hiện mật khẩu"/"Ẩn mật khẩu".
- Thùng rác có tên đầy đủ "Xoá passkey iPhone 16 Pro" và `aria-expanded` theo bước xác nhận.
- Mọi vùng chạm ≥ 44×44 (đo trên `/thu-dang-nhap` ở 402×874 và 430×932: không có phần tử nào nhỏ hơn).
- Chuyển động: khối thông báo và bước xác nhận hiện bằng `animate-fade-in`, thanh độ mạnh đổi màu có
  `motion-reduce:transition-none`; khi giảm chuyển động không có gì xoay hay trượt, nội dung đủ.
- Toàn bộ lời văn tiếng Việt; "passkey", "Face ID", "Touch ID", "Wi-Fi", "iCloud Keychain" là tên
  riêng giữ nguyên.

## 6. Ngoài phạm vi thành phần

Gọi API, ánh xạ mã lỗi sang `state`, điều hướng sau đăng nhập, chuyển hướng tới `/doi-mat-khau`
khi gặp `PASSWORD_CHANGE_REQUIRED`, ẩn thanh điều hướng đáy ở màn chưa đăng nhập, và lưu việc đã
đóng `PasskeyBanner` thuộc luồng dựng route. Mã lỗi cho `member-not-found` và cho sai mật khẩu hiện
tại khi đổi mật khẩu chưa có trong bảng của `auth-account-rules.md`; luồng API cần chốt và bổ sung.

## 7. Chặn tuyến

`AuthGate` (`apps/web/src/components/routing/auth-gate.tsx`) chặn phía client dựa vào `GET /api/me`
(chế độ mock: phiên giả trong localStorage), không đọc cookie phiên. Quy tắc nằm ở hàm thuần
`resolveRoute` trong `apps/web/src/lib/auth/route-guard.ts`: chưa đăng nhập thì về
`/dang-nhap?tiep=<đường cũ>` (chỉ nhận đường nội bộ một `/`), đã đăng nhập vào `/dang-nhap` thì về
`tiep` hoặc `/`, `mustChangePassword` thì về `/doi-mat-khau`. `/dang-nhap`, `/offline` và `/thu-*`
mở được khi chưa đăng nhập. Mọi lỗi máy chủ của đăng nhập đi qua một hàm `toAuthFailure`
(`apps/web/src/lib/auth/errors.ts`).
