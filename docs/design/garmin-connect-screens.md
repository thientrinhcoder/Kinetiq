# Màn kết nối Garmin

Bố cục, lời văn, trạng thái và hành vi của luồng kết nối Garmin bốn màn: hướng dẫn tạo key, dán
key, đang kiểm tra, kết quả. Hợp đồng API nằm ở `packages/contracts/src/sources.ts`
(`SourceConnection`, `ConnectionCheckResult`, `SourceErrorCode`); tệp này không lặp lại hợp đồng, chỉ
nói giao diện thể hiện nó thế nào.

| Nội dung | Nguồn |
|---|---|
| Thành phần trình bày | `apps/web/src/components/garmin/` |
| Lời lỗi và cách khắc phục theo `SourceErrorCode` | `apps/web/src/components/garmin/garmin-messages.ts` (`GARMIN_ERROR_MESSAGES`, `GARMIN_MESSAGES`, `formatBackfillProgress`) |
| Chọn màn từ dữ liệu máy chủ | `apps/web/src/components/garmin/garmin-state.ts` (`toGarminScreen`, `screenFromCheckResult`) |
| Trang thử mọi trạng thái | `/thu-garmin` (chạy `pnpm --filter @kinetiq/web dev`) |

Các thành phần chỉ trình bày: nhận `state` và callback, không gọi API, không tự điều hướng. Nơi dùng
(màn kết nối thật, story #35) gọi API, đưa `SourceConnection` hoặc `ConnectionCheckResult` qua hai hàm
của `garmin-state.ts` rồi dựng màn tương ứng.

## 1. Luồng

```text
[1 Tạo key] --Tôi đã có key--> [2 Dán key] --Kiểm tra kết nối--> [3 Đang kiểm tra] --> [4 Kết quả]
     ^                              |  ^                                                  |
     '------Xem lại cách tạo key----'  '------Nhập lại key / Nhập key mới / Đổi key-------'
                                                      [4 Kết quả] --Kiểm tra lại--> [3]
```

| `SourceConnection.status` | Điều kiện thêm | Màn | `state` |
|---|---|---|---|
| `not_connected` | | 1 Tạo key | |
| `unverified` | `errorCode` null | 3 Đang kiểm tra | |
| `unverified` | có `errorCode` (Garmin bận, bị giới hạn) | 4 Kết quả | `error` theo mã |
| `active` | `historyBackfill.status` `pending` hoặc `running` | 4 Kết quả | `backfilling` |
| `active` | `historyBackfill.status` `failed` | 4 Kết quả | `backfill-failed` |
| `active` | `done` hoặc `historyBackfill` null | 4 Kết quả | `connected` |
| `invalid` | | 4 Kết quả | `error`, `INVALID_KEY` |
| `needs_reauth` | | 4 Kết quả | `error`, `KEY_EXPIRED` |

`ConnectionCheckResult` có `ok = false` luôn ra màn lỗi theo `errorCode` của kết quả, kể cả khi
`connection.status` vẫn là `active` (key đang chạy mà lần kiểm tra lại bị giới hạn).

Giao diện dùng lời trong `GARMIN_ERROR_MESSAGES` theo mã, **không** hiện `message` thô máy chủ trả,
để một mã luôn có cùng lời ở mọi màn. Lời `INVALID_KEY` cùng ý với `garminCheckInvalidKeyFixture`.

## 2. Thành phần và trạng thái

Mọi màn có đầu chung `GarminStepHeader`: dòng "Bước 2/4 · Dán key", vạch bốn đoạn (trang trí,
`aria-hidden`), biểu tượng tròn 48px khi cần, tiêu đề `text-title-2` và mô tả `text-body
text-text-muted`. `headingLevel` mặc định `1` cho màn thật; trang thử dùng `2`.

### Màn 1: `GarminKeyGuide`

```tsx
<GarminKeyGuide onContinue={() => …} onCancel={() => …} />
```

Tiêu đề "Tạo key Garmin", mô tả "Kinetiq đọc dữ liệu từ Garmin Connect bằng key Personal API của
bạn. Làm bốn bước dưới đây trên trình duyệt." Danh sách có thứ tự (`GARMIN_KEY_STEPS`):

| Bước | Câu chính | Câu phụ |
|---|---|---|
| 1 | Mở trang Personal API trên Garmin Connect | Dùng nút bên dưới, đăng nhập bằng tài khoản Garmin đang ghép với đồng hồ của bạn. |
| 2 | Tạo key mới | Bấm Create Key. Nếu đã có key cũ mà bạn không còn giữ, hãy xoá key đó trước: mỗi tài khoản chỉ có một key. |
| 3 | Chấp nhận điều khoản và chọn thời hạn | Garmin cho chọn 30, 90, 180 hoặc 365 ngày. Chọn 365 ngày để ít phải nhập lại. |
| 4 | Chép toàn bộ key ngay | Garmin chỉ hiện key một lần. Đóng trang trước khi chép thì phải tạo key mới. |

Dưới danh sách: liên kết tô như nút phụ "Mở Garmin Connect" (`GarminConnectLink`) tới
`https://connect.garmin.com/app/settings/personalApiToken`, mở thẻ mới. Khối ghi chú `surface-raised`
hai dòng: "Một key dùng cho mọi đồng hồ và thiết bị trong cùng tài khoản Garmin. Không cần tạo key cho
từng thiết bị." (biểu tượng i) và "Kinetiq chỉ đọc dữ liệu sức khoẻ, mã hoá key trước khi lưu và không
bao giờ hiện lại key." (khiên). Nút chính "Tôi đã có key"; `onCancel` có thì thêm ghost "Để sau".

"Create Key" là nhãn nút của Garmin, giữ nguyên tiếng Anh vì trang Garmin Connect hiện như vậy.

### Màn 2: `GarminKeyForm`

```tsx
<GarminKeyForm state={state} onSubmit={({ apiKey }) => …} onShowGuide={() => …} />
```

| `state.kind` | Khi nào | Thể hiện |
|---|---|---|
| `idle` | Mặc định | Tiêu đề "Dán key Garmin", mô tả "Dán key bạn vừa chép từ Garmin Connect. Kinetiq kiểm tra key với Garmin ngay sau đó." |
| `invalid-key` | Quay lại từ màn 4 `INVALID_KEY` | Khối đỏ "Garmin không nhận key này" / "Hãy tạo key mới trên Garmin Connect rồi dán lại toàn bộ key." |
| `needs-reauth` | Vào từ kết nối `needs_reauth` (`KEY_EXPIRED`) | Tiêu đề "Nhập key Garmin mới", mô tả "Dán key mới bạn vừa tạo trên Garmin Connect. Key mới thay key đã hết hạn."; khối đỏ có tam giác "Key Garmin đã hết hạn" kèm lời `KEY_EXPIRED` |
| `offline` | Không gửi được vì mất mạng | Khối xám có Wi-Fi gạch "Bạn đang ngoại tuyến" / "Key chưa được gửi đi. Hãy bật Wi-Fi hoặc dữ liệu di động rồi bấm “Kiểm tra kết nối”." |
| `server-error` | `PUT /api/sources/garmin` lỗi 5xx hoặc lỗi không nhận ra | Khối đỏ "Máy chủ Kinetiq chưa phản hồi" / "Key chưa được lưu. Hãy thử lại sau ít phút." |

Ô "Key Personal API", gợi ý dưới ô: "Key được mã hoá trước khi lưu. Kinetiq không hiện lại key sau
khi bạn rời màn này." Nút chính "Kiểm tra kết nối" (biểu tượng chìa khoá), ghost "Xem lại cách tạo
key" khi có `onShowGuide`.

Lỗi phía giao diện (trước khi gọi `onSubmit`), dùng chính lời của `GarminConnectRequestSchema`:

| Đầu vào | Lỗi dưới ô |
|---|---|
| Trống hoặc chỉ khoảng trắng | "Dán key Garmin vào ô này." |
| Dưới 20 ký tự sau khi bỏ khoảng trắng | "Key quá ngắn, hãy chép lại toàn bộ key từ Garmin Connect." |
| Trên 512 ký tự | "Key quá dài, hãy chép lại đúng key từ Garmin Connect." |

Đây chỉ là kiểm tra hình thức; key đúng hay sai do Garmin trả lời ở màn 3.

### Màn 3: `GarminChecking`

Không có props trạng thái. Tiêu đề "Đang kiểm tra kết nối", biểu tượng vòng xoay, vùng `role="status"`
"Đang kiểm tra key với Garmin…" / "Kinetiq gửi key tới Garmin để xin quyền đọc dữ liệu. Việc này
thường mất vài giây." Không có nút: yêu cầu đã gửi thì không huỷ được; nơi dùng đổi màn khi có kết quả.

### Màn 4: `GarminConnectResult`

```tsx
<GarminConnectResult state={state} onDone={…} onReenterKey={…} onRetryCheck={…} />
```

| `state.kind` | Biểu tượng | Tiêu đề | Nội dung | Nút |
|---|---|---|---|---|
| `backfilling` 12/28 | Dấu tích `recovery-good` | Đã kết nối Garmin | "Kinetiq đang nạp dữ liệu những ngày gần đây từ Garmin. Bạn có thể rời màn này, việc nạp vẫn chạy tiếp."; khối tiến độ "Đang nạp lịch sử 12/28 ngày" và thanh 42%; "Hồi phục và Giấc ngủ hiện dần khi đủ dữ liệu. Sau đó Kinetiq tự đồng bộ nhiều lần mỗi ngày." | Về Hôm nay |
| `backfilling` 0/28 | Như trên | Như trên | "Đang chuẩn bị nạp lịch sử 28 ngày", thanh rỗng | Về Hôm nay |
| `connected` | Dấu tích | Đã kết nối Garmin | "Dữ liệu gần đây đã nạp xong. Kinetiq tự đồng bộ nhiều lần mỗi ngày, bạn không cần làm gì thêm."; "Đồng bộ lần cuối 22:00, 08/12/2026" hoặc "Chưa có lần đồng bộ nào" | Về Hôm nay; ghost Đổi key |
| `backfill-failed` 12/28 | Tam giác `recovery-fair` | Đã kết nối, lịch sử chưa nạp xong | "Việc nạp dữ liệu cũ dừng giữa chừng vì Garmin bận hoặc mất kết nối. Key vẫn đúng, bạn không cần nhập lại."; "Đã nạp 12/28 ngày", thanh `recovery-fair`; "Kinetiq tự nạp tiếp từ ngày còn thiếu ở lần đồng bộ kế, không nạp lại những ngày đã có." | Về Hôm nay |
| `error` | Chấm than `danger` | Theo mã (mục 3) | Mô tả theo mã; khối "Cách khắc phục" các bước đánh số; có `lastSyncedAt` thì thêm "Đồng bộ thành công lần cuối 22:00, 07/12/2026. Dữ liệu tới lúc đó vẫn giữ nguyên." | Theo mã (mục 3) |

Thời điểm định dạng `formatSyncMoment` = `formatTime`, `formatDate` của `@/lib/format`
(`22:00, 08/12/2026`, giờ `Asia/Ho_Chi_Minh`).

### Mục "Dữ liệu cũ hơn": `GarminHistoryPanel`

Nằm giữa kết quả "Đã kết nối" và "Quản lý kết nối", chỉ khi 28 ngày đầu đã nạp xong. Không bao giờ tự bắt đầu.

| Trạng thái | Nội dung | Nút |
|---|---|---|
| Chưa nạp | `Kinetiq đang có dữ liệu từ 04/12/2026.`; ba lựa chọn `3 tháng`, `1 năm`, `2 năm` kèm ngày đầu và thời gian (`khoảng 4 đêm`); đoạn nói rõ 28 ngày đầu mất khoảng 9 phút, phần còn lại mỗi đêm khoảng 3 tháng | `Nạp 1 năm dữ liệu` |
| Đang nạp, chờ đêm | Thanh tiến độ `Đang nạp lịch sử 56/337 ngày`; `Nạp tiếp lúc 23:40, 31/12/2026. Bạn có thể đóng ứng dụng.` | `Tạm dừng`, `Huỷ nạp` |
| Garmin giới hạn | Lời của máy chủ kèm giờ thử lại | `Tạm dừng`, `Huỷ nạp` |
| Tạm dừng, lỗi | Thanh màu `recovery-fair`; `Dữ liệu đã nạp vẫn giữ nguyên.` | `Nạp tiếp`, `Huỷ nạp` |
| Xong, hết nguồn, đã huỷ | Câu kết quả; còn khoảng cũ hơn thì hiện lại lựa chọn, kể cả khi dừng vì 28 ngày liền không có dữ liệu | |

Màn hỏi lại mỗi 15 giây khi đang nạp. Thời gian là ước tính từ nhịp gọi thật (28 ngày khoảng 9 phút).

## 3. Lỗi và cách khắc phục

| Mã | Tiêu đề | Mô tả | Cách khắc phục | Nút chính / phụ |
|---|---|---|---|---|
| `INVALID_KEY` | Garmin không nhận key này | Key có thể bị chép thiếu, đã bị xoá trên Garmin Connect, hoặc là key của tài khoản khác. | 1. Mở Garmin Connect, vào mục Personal API. 2. Xoá key cũ nếu còn, rồi tạo key mới. Mỗi tài khoản Garmin chỉ có một key. 3. Chép toàn bộ key ngay khi Garmin hiện và dán lại vào Kinetiq. | Nhập lại key / Mở Garmin Connect |
| `KEY_EXPIRED` | Key Garmin đã hết hạn | Kinetiq đã tạm dừng đồng bộ cho tới khi bạn nhập key mới. Dữ liệu đã đồng bộ vẫn giữ nguyên. | 1. Mở Garmin Connect, vào mục Personal API. 2. Tạo key mới. Nên chọn thời hạn 365 ngày để ít phải nhập lại. 3. Dán key mới vào Kinetiq. Không cần làm gì trên đồng hồ. | Nhập key mới / Mở Garmin Connect |
| `RATE_LIMITED` | Garmin đang tạm giới hạn lượt kiểm tra | Key của bạn vẫn được giữ. Garmin chỉ cho gọi một số lần trong một khoảng thời gian. | 1. Đợi vài phút, đừng bấm kiểm tra liên tục. 2. Bấm “Kiểm tra lại”. Không cần tạo key mới. | Kiểm tra lại / Nhập key khác |
| `UPSTREAM_UNAVAILABLE` | Chưa kết nối được tới Garmin | Máy chủ Garmin đang bận hoặc bảo trì. Key của bạn vẫn được giữ. | 1. Thử lại sau ít phút bằng nút “Kiểm tra lại”. 2. Nếu vẫn lỗi, mở Garmin Connect xem có đăng nhập được không. Garmin chạy lại thì Kinetiq tự đồng bộ. | Kiểm tra lại / Nhập key khác |

Hai lỗi phía Kinetiq không có mã trong `SourceErrorCode` nên chỉ hiện ở màn 2: `offline` và
`server-error` (mục 2). Cả hai nói rõ key chưa được gửi hay chưa được lưu.

**Key hết hạn (`needs_reauth`).** Worker gặp 401 khi đổi key lấy token với key từng `active` thì dừng
đồng bộ của người đó. Mở màn kết nối lúc này ra màn 4 lỗi `KEY_EXPIRED` kèm lần đồng bộ cuối; "Nhập
key mới" đưa về màn 2 ở `needs-reauth`. Kiểm tra thành công thì về `backfilling` hoặc `connected` như
lần đầu. Hiển thị lời nhắc trên màn Hôm nay khi `needs_reauth` thuộc luồng dựng route, không thuộc
story này.

## 4. Bố cục

- Mọi màn nằm trong khung của `layout.tsx` (`px-gutter`, đầu trang dính có `--safe-top`), nên không
  nằm dưới Dynamic Island và không cuộn ngang ở 402×874 và 430×932 (đo trên `/thu-garmin`:
  `scrollWidth === clientWidth` ở cả hai cỡ).
- Từ trên xuống, khoảng cách khối `gap-6`: đầu bước, khối thông báo (màn 2, chỉ khi có), nội dung,
  nhóm nút (`gap-3`, toàn chiều rộng, nút chính trên cùng).
- Khối tiến độ và "Cách khắc phục" là khối `surface` `rounded-lg p-4`.
- Thanh tiến độ cao 8px, nền `ring-track`, phần đã nạp `strain` (đang nạp) hoặc `recovery-fair` (dừng),
  đều là cặp nét phi văn bản đã đo ≥ 3:1. Chữ tiến độ luôn đi kèm nên màu không là tín hiệu duy nhất.
- Khối thông báo của màn 2 dùng `AuthNotice` (đỏ có chấm than hoặc tam giác, xám có Wi-Fi gạch), cùng
  cặp màu ghi trong [`login-screens.md`](login-screens.md).
- Màn 4 mỗi loại có biểu tượng riêng (dấu tích, tam giác, chấm than) cộng tiêu đề bằng chữ.

## 5. Ô key và bàn phím iOS

| Thuộc tính | Giá trị | Lý do |
|---|---|---|
| `type` | `password`, đổi `text` khi bấm "Hiện key" | Key là bí mật; người dùng vẫn soát được key vừa dán |
| `name` | `garmin-api-key` | Tránh tên `password` để trình quản lý mật khẩu không nhận là ô đăng nhập |
| `autocomplete` | `off` (cả `form` lẫn ô) | Không gợi ý mật khẩu đã lưu, không đề nghị tạo mật khẩu mạnh |
| `data-1p-ignore`, `data-lpignore`, `data-bwignore`, `data-form-type="other"` | có | Báo 1Password, LastPass, Bitwarden, Dashlane bỏ qua ô |
| `autoCapitalize`, `autoCorrect`, `spellCheck` | tắt | Không làm hỏng key khi gõ hoặc dán |
| `enterKeyHint` | `go` | Return gửi biểu mẫu |

- Nút "Hiện key"/"Ẩn key" là `IconButton` 44×44 trong khung ô, `aria-pressed`; chặn `pointerdown` để
  chạm nút không làm bàn phím đóng giữa lúc dán.
- Sau khi rời màn 2, giá trị ô mất theo thành phần; không lưu key vào state toàn cục, URL hay
  localStorage.
- Safari iOS có thể vẫn hỏi "Lưu mật khẩu?" với ô `type="password"` dù có `autocomplete="off"`; cần
  soát trên iPhone thật (MT-31-12). Biểu mẫu không gửi theo kiểu điều hướng trang (luôn
  `preventDefault`), điều này giảm khả năng Safari hỏi.

## 6. Focus

- Mở màn không tự focus ô nào.
- Gửi với ô trống hoặc key sai độ dài: con trỏ về ô key.
- `state` màn 2 đổi sang `invalid-key`, `offline`, `server-error` sau lần dựng đầu: con trỏ về ô key và
  chọn sẵn chữ để dán đè (`useOnStateChange`). Mở sẵn ở `needs-reauth` thì không giành focus.
- Thứ tự Tab màn 2: ô key → Hiện key → Kiểm tra kết nối → Xem lại cách tạo key.
- Đổi màn (1 → 2 → 3 → 4) là việc của nơi dùng: bọc màn trong một phần tử `tabIndex={-1}` và gọi
  `focus()` trên nó sau khi màn đổi, để người dùng bàn phím không bị rơi về đầu trang. Màn 2 mới dựng
  ở `invalid-key` không tự focus ô key (trang thử có nhiều mẫu ở sẵn trạng thái này).

## 7. Trợ năng

- Mỗi màn là `section` (màn 2 là `form`) `aria-labelledby` trỏ tới tiêu đề. "Bước 2/4 · Dán key" là
  chữ thật đứng trước tiêu đề nên được đọc.
- Màn 3 có `aria-busy="true"`, chữ trạng thái trong `role="status"`; vòng xoay `aria-hidden`.
- Màn 4: đầu màn nằm trong `role="status"` (thành công, cảnh báo) hoặc `role="alert"` (lỗi), nên kết
  quả được đọc ngay khi màn đổi.
- Thanh tiến độ `role="progressbar"`, `aria-valuemin=0`, `aria-valuemax=28`, `aria-valuenow=12`,
  `aria-valuetext="12 trên 28 ngày"`, gắn nhãn bằng dòng chữ tiến độ. Không đặt vùng live trên tiến độ
  để khỏi đọc lại mỗi ngày nạp thêm.
- "Mở Garmin Connect" có chữ ẩn "(mở trang mới)"; số thứ tự trong vòng tròn của màn 1 `aria-hidden` vì
  `ol` đã đọc thứ tự.
- Mọi vùng chạm ≥ 44×44 (đo trên `/thu-garmin` ở 402×874: không có phần tử bấm được nào nhỏ hơn).
- Chuyển động: đầu màn 4 hiện bằng `animate-fade-in`, vòng xoay `animate-sync-spin` (đứng yên khi giảm
  chuyển động), thanh tiến độ đổi độ dài có `motion-reduce:transition-none`. Khi giảm chuyển động
  không có gì xoay hay trượt; chữ vẫn nói đủ trạng thái.
- Lời văn tiếng Việt; "Garmin Connect", "Personal API", "Create Key", "Wi-Fi" là tên riêng giữ nguyên.

## 8. Ngoài phạm vi thành phần

Gọi `GET/PUT /api/sources/garmin` và `POST /api/sources/garmin/check`, thăm dò tiến độ nạp lịch sử,
điều hướng giữa bốn màn và về `/`, lời nhắc `needs_reauth` trên màn Hôm nay thuộc story FE #35.
Màn thật nằm ở `/toi/garmin` (`apps/web/src/app/toi/garmin/`), lối vào là hàng "Kết nối Garmin" trong
thẻ "Hồ sơ và gia đình" của `/toi`; lời nhắc trên màn Hôm nay chưa làm.
Nút "Đồng bộ ngay" thuộc `apps/web/src/components/sync/` (story #48).

Hợp đồng chưa có thời gian chờ cho `RATE_LIMITED` của lần kiểm tra (không có `retryAfterSeconds`
trong `ConnectionCheckResult`), nên lời chỉ nói "Đợi vài phút". Có trường đó thì nên hiện số phút cụ
thể như màn đăng nhập bị khoá.
