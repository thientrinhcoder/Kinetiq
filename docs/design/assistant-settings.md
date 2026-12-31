# Cài đặt trợ lý AI

Đặc tả `/toi/tro-ly` và `/toi/tro-ly/khoa`. Hợp đồng: `AiSettings`, `PutAiConsentRequest`, `PutAiKeyRequest`, `PatchAiKeyRequest`,
`AiCoachProfile`, `AiMemory` trong [`assistant.ts`](../../packages/contracts/src/assistant.ts). Màn trò chuyện ở
[`assistant-chat.md`](assistant-chat.md). Không có token hay cặp màu mới; chưa có mockup.

Trong giao diện gọi là **khoá**, không gọi "key" hay "token". `{Hãng}`: Anthropic, OpenAI, Google, OpenRouter. Nhãn chọn hãng
lấy từ `providers[].label` (`Claude (Anthropic)`, `ChatGPT (OpenAI)`, `Gemini (Google)`, `OpenRouter (mô hình khác)`).

## 1. Lối vào ở `/toi`

Thẻ mới sau `HealthProfileCard`, cùng khuôn thẻ "Nhật ký": `h2` `Trợ lý AI`, mô tả `Chọn có dùng AI hay không, nguồn AI và những
điều trợ lý ghi nhớ.`, một `ListRow` `Sparkles` `Cài đặt trợ lý` `href="/toi/tro-ly"` với `Badge size="sm"`:

| Điều kiện (theo thứ tự) | Badge |
|---|---|
| `!consent.processing` | `neutral` `Đang tắt` |
| `keySource = "none"` | `neutral` `Chưa có khoá` |
| `ownKey.status = "invalid"` | `low` `TriangleAlert` `Khoá không dùng được` |
| `ownKey.status = "no_credit"` | `low` `TriangleAlert` `Hết hạn mức` |
| còn lại | `neutral` `CircleCheck` `Đang bật` |

Đang tải và lỗi: như `GarminConnectionRow` (`Đang tải trạng thái…`, `Chưa tải được trạng thái. Mở để thử lại.`).

## 2. Trang `/toi/tro-ly`

```text
│ ‹ Tôi                                    │ BackLink
│ Trợ lý AI                                │ h1 text-title-2
│ ┌──────────────────────────────────────┐ │ 1. #dong-y
│ │ Dữ liệu gửi tới hãng AI              │ │
│ │ Khi bật, Kinetiq gửi số liệu sức…    │ │ thông báo, text-body
│ │ Dữ liệu được gửi gồm những gì      ⌄ │ │
│ │ ──────────────────────────────────── │ │
│ │ [✓] Tôi đủ 18 tuổi                   │ │
│ │ Cho phép dùng AI              ( ●─)  │ │ công tắc 52×44
│ │ Cho AI đọc lịch sử của tôi    (─○ )  │ │
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │ 2. #nguon-ai
│ │ Nguồn AI                             │ │
│ │ Khoá của Kinetiq        [Đang dùng]  │ │
│ │ Khoá của tôi                       › │ │
│ │ Hôm nay đã dùng 3/30 câu hỏi         │ │
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │ 3. Trợ lý nói chuyện với bạn
│ │ Trợ lý gọi bạn là      [ Bạn     ⌄]  │ │
│ │ Mục tiêu của bạn       [         ]   │ │
│ │ [ Lưu ]                              │ │
│ └──────────────────────────────────────┘ │
│ ┌ Giới hạn khi tập                    ›┐ │ 4. liên kết
│ ┌ Điều trợ lý ghi nhớ           2/50 ──┐ │ 5. #ghi-nho
```

Các thẻ cách nhau `gap-3`; mỗi thẻ là `Card as section aria-labelledby`, tiêu đề `h2 text-headline`, `scroll-mt-(--header-total)`.
Trang này không có nút `primary`: việc chính là các công tắc và hai lối đi tiếp. Nút `Lưu` ở thẻ 3 là `secondary`.

### 2.1 Đồng ý (`#dong-y`)

Thông báo (bản `AI_CONSENT_VERSION`, nguyên văn, không rút gọn, không giấu sau nút mở):

> Khi bật, Kinetiq gửi số liệu sức khoẻ, hồ sơ an toàn, điều trợ lý ghi nhớ và câu bạn hỏi tới {hãng} để viết câu trả lời. Kinetiq
> không gửi tên, email hay khoá Garmin. Máy chủ của hãng đặt ở nước ngoài và giữ dữ liệu theo chính sách của hãng, thường
> tới 30 ngày; nội dung bị hệ thống an toàn gắn cờ có thể lâu hơn. Bạn tắt được bất cứ lúc nào.

- `{hãng}` theo `settings.provider`. `openrouter`: `OpenRouter và hãng làm mô hình bạn chọn`. `null`: `hãng AI bạn chọn`.
- Nút mở `ghost sm` `Dữ liệu được gửi gồm những gì` (`aria-expanded`), danh sách `text-footnote text-text-muted`:
  - `Điểm và chỉ số trong ngày, giờ ngủ và giờ dậy, cân nặng khi có`
  - `Buổi tập trong ngày: môn, giờ, thời lượng, quãng đường, nhịp tim`
  - `Nhật ký trong ngày và ghi chú của bạn, trừ mục riêng tư`
  - `Lời khuyên, buổi tập được gợi ý và lưu ý an toàn của Kinetiq`
  - `Hồ sơ an toàn: thuốc ảnh hưởng nhịp tim, thai kỳ, bệnh nền, chấn thương`
  - `Mục tiêu, cách xưng hô và những điều trợ lý đã ghi nhớ`
  - `Câu bạn hỏi và nội dung cuộc trò chuyện đang mở`
  - `Mức nền, số các ngày trước, tải tập và ảnh hưởng thói quen, chỉ khi bật đọc lịch sử`

| Điều khiển | Nhãn, mô tả | Hành vi |
|---|---|---|
| Ô tích (`input type="checkbox"`, khuôn ô tích của nhật ký, nhãn cao 48) | `Tôi đủ 18 tuổi` | Chỉ hiện khi AI đang tắt, không tích sẵn. Hợp đồng không có trường tuổi: bật AI chính là lời xác nhận |
| `JournalSwitch` 1 | `Cho phép dùng AI` / `Trợ lý trả lời câu hỏi và viết nhận định ở màn Hôm nay.` | Bật khi chưa tích ô tuổi: không gọi API, lỗi dưới ô tích `Tích ô này nếu bạn đủ 18 tuổi để bật AI.`, tiêu điểm về ô tích |
| `JournalSwitch` 2 | `Cho AI đọc lịch sử của tôi` / `Để so với tuần, tháng và năm trước. Tắt thì AI chỉ xem số trong ngày.` | `disabled` khi công tắc 1 tắt, mô tả thành `Bật “Cho phép dùng AI” trước.` Không bao giờ tự bật theo công tắc 1 |

- Lưu ngay khi gạt (`PUT consent`, kèm `version`). Đang lưu: `busy`, giữ vị trí cũ tới khi API trả. Lỗi: giữ vị trí cũ, `role="alert"`
  `Chưa lưu được lựa chọn. Hãy thử lại.`
- Tắt công tắc 1 không hỏi lại và gửi `history: false`. Xong hiện `role="status"` `Đã tắt AI. Kinetiq không gửi thêm số liệu nào. Các cuộc
  trò chuyện cũ vẫn còn, bạn xoá được ở màn Trợ lý.`
- Đang bật: dòng `text-caption text-text-subtle` `Đồng ý lúc 08:12, 15/12/2026. Bạn đã xác nhận đủ 18 tuổi.`
- Thông báo đã đổi bản (`consent.version ≠ AI_CONSENT_VERSION` và `acceptedAt ≠ null`): dải `Info` trên thông báo `Thông báo dữ liệu đã đổi. Hãy
  đọc lại và bật nếu bạn đồng ý.`
- Người mở từ màn Trợ lý vừa bật xong: `Link` `secondary sm` `Quay lại trợ lý`.

### 2.2 Nguồn AI (`#nguon-ai`)

Mô tả thẻ: `Khoá riêng là tuỳ chọn. Bạn dùng được trợ lý mà không cần khoá.` (`defaultAvailable = false`: `Máy chủ chưa có khoá chung, nên
cần khoá của bạn để dùng AI.`)

Hai `ListRow` thay cho nhóm radio: nguồn đang dùng do **có khoá riêng hay không** quyết định, chọn một nút tròn không đổi được gì
nếu chưa nhập khoá. `Badge neutral CircleCheck` `Đang dùng` nằm ở dòng của `keySource`.

| Dòng | Mô tả | Chạm |
|---|---|---|
| `Khoá của Kinetiq` | `Kinetiq trả tiền. Có giới hạn lượt mỗi ngày.` | Đang dùng: dòng tĩnh. Đang có khoá riêng: mở hộp xoá khoá. `defaultAvailable = false`: tĩnh, `Máy chủ này chưa có khoá chung.` |
| `Khoá của tôi` | `Bạn trả tiền trực tiếp cho hãng AI theo lượng dùng.` | Chưa có: `/toi/tro-ly/khoa`. Đã có: dòng tĩnh, chi tiết mở bên dưới |

**Chi tiết khi có `ownKey`:** khối `rounded-md bg-surface-raised p-3 flex flex-col gap-3`:

- `Claude (Anthropic) · ••••a1b2` (`text-body font-semibold`, đọc `khoá kết thúc bằng a1b2`); dòng `text-caption`
  `Kiểm tra lần cuối 08:12, 15/12/2026`.
- Trạng thái, luôn có biểu tượng và chữ:

| `status` | Badge | Chữ dưới |
|---|---|---|
| `active` | `neutral` `CircleCheck` `Dùng được` | không |
| `invalid` | `low` `TriangleAlert` `Không dùng được` | `{Hãng} không nhận khoá này. AI đang tạm dừng; Kinetiq không tự chuyển sang khoá khác. Hãy đổi khoá hoặc xoá để dùng khoá của Kinetiq.` (bỏ vế cuối khi không có khoá chung) |
| `no_credit` | `low` `TriangleAlert` `Hết hạn mức` | `Tài khoản {Hãng} hết tiền hoặc chạm hạn mức. Nạp thêm trên trang của {Hãng}; lần hỏi kế tiếp Kinetiq sẽ thử lại.` |

- `SelectField` `Mô hình` (mục 3.1) + `Button secondary sm` `Lưu mô hình`, chỉ hiện nút khi khác giá trị đang lưu (`PATCH key`). Đang
  lưu `Đang kiểm tra…`; xong `Đã đổi sang claude-opus-5-6.`; `AI_MODEL_NOT_FOUND`: lỗi dưới ô `Khoá của bạn không dùng được mô hình này. Mô
  hình cũ vẫn được giữ.`
- Hàng nút: `Link secondary sm` `Đổi khoá` → `/toi/tro-ly/khoa`; `Button danger sm` `Xoá khoá`.

**Xoá khoá:** `ConfirmSheet` `Xoá khoá Anthropic?` / nút `Xoá khoá` (`danger`) / `Giữ khoá`. Mô tả:

- Có khoá chung: `Khoá ••••a1b2 bị xoá khỏi Kinetiq. Từ câu hỏi sau, số liệu của bạn được gửi bằng khoá của Kinetiq. Khoá vẫn còn ở
  Anthropic; hãy xoá cả ở đó nếu không dùng nữa.`
- Không có khoá chung: `Khoá ••••a1b2 bị xoá khỏi Kinetiq và trợ lý ngừng trả lời cho tới khi có khoá mới. Khoá vẫn còn ở Anthropic; hãy xoá
  cả ở đó nếu không dùng nữa.`

Xong: `role="status"` `Đã xoá khoá.`, tiêu điểm về `h2` Nguồn AI. Lỗi: hộp đóng, `role="alert"` `Chưa xoá được khoá. Hãy thử lại.`

**Lượt:** `Hôm nay đã dùng 3/30 câu hỏi` (`text-footnote`, số `tabular-nums`), dưới là `Có lượt mới lúc 00:00.` Chỉ nói số của nguồn
đang dùng (`chatQuota`), không viết cứng 30 hay 200: máy chủ đổi được. Ẩn khi `keySource = "none"`.

### 2.3 Trợ lý nói chuyện với bạn

| Trường | Điều khiển |
|---|---|
| `Trợ lý gọi bạn là` | `SelectField`: `Bạn`, `Anh`, `Chị`, `Em`, `Cô`, `Chú`, `Bác` |
| `Mục tiêu của bạn` | `textarea rows={2} maxLength={200}` khuôn `JournalNoteInput`, bộ đếm `42/200`, `placeholder="Ví dụ: chạy 10 km vào tháng 3"`. Gợi ý: `Không bắt buộc. Mức Duy trì, Tăng cường, Biohacking đặt ở Hồ sơ sức khoẻ.` |

`Button secondary` `Lưu`, `disabled` khi chưa đổi gì; `Đang lưu…`; xong `role="status"` `Đã lưu. Trợ lý dùng từ câu hỏi sau.`; lỗi `role="alert"`
`Chưa lưu được. Nội dung bạn nhập vẫn còn ở đây.` Ô trống gửi `goal: null`. Dùng được cả khi AI đang tắt.

### 2.4 Giới hạn khi tập

`ListGroup` một dòng: `ShieldCheck` `Giới hạn khi tập`, `Thuốc, bệnh nền, chấn thương. Trợ lý dùng cùng hồ sơ này.`, `href="/toi#gioi-han"`.
Không nhập lại các mục này ở đây ([`safety-profile.md`](safety-profile.md)).

### 2.5 Điều trợ lý ghi nhớ (`#ghi-nho`)

Mô tả: `Trợ lý chỉ ghi khi bạn nói rõ, ví dụ “Nhớ giúp mình là mình tập buổi sáng”.` Phải tiêu đề: `2/50` `text-footnote tabular-nums`.

- Mỗi dòng `li` `flex items-start gap-2 py-2 border-t border-border`: chữ `text-body break-words`, `Ghi ngày 14/12/2026`
  `text-caption text-text-subtle`, `IconButton` `Trash2` `label="Xoá ghi nhớ: {20 ký tự đầu}…"`. Mới nhất trước.
- Xoá: `ConfirmSheet` `Xoá ghi nhớ này?` / `Trợ lý sẽ không dùng “Tập buổi sáng” trong các câu trả lời sau.` / `Xoá ghi nhớ` / `Giữ lại`. Xong
  đọc `Đã xoá ghi nhớ.`, tiêu điểm sang dòng kế, hết dòng thì về `h2`.
- Trống: `p text-footnote text-text-muted` `Chưa có ghi nhớ nào.` Đủ 50: thêm `Đã đủ 50 điều. Xoá bớt để trợ lý ghi thêm.`
- Lỗi tải: `ErrorState headingLevel={3}` `Không tải được ghi nhớ`; các thẻ khác vẫn dùng được.

### 2.6 Trạng thái cả trang

Đang tải: `LoadingState title="Đang tải cài đặt trợ lý…"` với khung xương ba thẻ `h-64`, `h-44`, `h-40`. Lỗi: `ErrorState layout="page"` `Không tải được
cài đặt trợ lý` + `Thử lại`. Ngoại tuyến: banner `Đang xem cài đặt đã lưu. Cần mạng để thay đổi.`, mọi điều khiển `disabled`.

## 3. Trang nhập khoá: `/toi/tro-ly/khoa`

```text
│ ‹ Trợ lý AI                              │
│ Dùng khoá của tôi                        │ h1; đã có khoá: Đổi khoá
│ Không bắt buộc. Hãng AI tính tiền cho    │
│ bạn theo lượng dùng, Kinetiq không thu.  │
│ Hãng AI                                  │ ChoiceGroup, mỗi dòng 48
│ (●) Claude (Anthropic)                   │
│ ( ) ChatGPT (OpenAI)                     │
│ ( ) Gemini (Google)                      │
│ ( ) OpenRouter (mô hình khác)            │
│ [ ↗ Lấy khoá ở Anthropic              ]  │ a secondary, w-full
│ Khoá API                                 │
│ [ ••••••••••••••••••••••••••••     👁 ]  │
│ Khoá được mã hoá trước khi lưu…          │
│ Mô hình                                  │
│ [ Claude Sonnet 5.6, cân bằng        ⌄]  │
│ [ Kiểm tra và lưu khoá                ]  │ primary, w-full
│   Để sau                                 │ ghost, về /toi/tro-ly
```

### 3.1 Trường

| Trường | Quy định |
|---|---|
| Hãng AI | `ChoiceGroup` theo `providers`. Mặc định hãng đang dùng, chưa có thì hãng đầu. Đổi hãng: xoá ô khoá, đưa mô hình về `defaultModel`, bỏ tích xác nhận Gemini |
| Lấy khoá | `a target="_blank" rel="noopener noreferrer"` tới `keyUrl`, khuôn `GarminConnectLink`, có `sr-only` `(mở trang mới)`. Dưới là `text-footnote text-text-muted`: `Đăng nhập, tạo khoá mới cho riêng Kinetiq, đặt hạn mức chi tiêu rồi chép khoá về đây.` |
| Khoá API | `TextField type="password" name="ai-api-key"`, đủ thuộc tính chống tự điền và nút `Hiện khoá`/`Ẩn khoá` như [`garmin-connect-screens.md`](garmin-connect-screens.md) mục 5. Gợi ý: `Khoá được mã hoá trước khi lưu. Sau đó Kinetiq chỉ hiện bốn ký tự cuối.` Không bao giờ điền sẵn khoá cũ, kể cả dạng chấm |
| Mô hình | `SelectField` từ `models`, dòng cuối `Mã khác…`. Chọn thì hiện `TextField` `Mã mô hình` ngay dưới, chuyển tiêu điểm vào, gợi ý `Chép đúng mã từ trang của {Hãng}, ví dụ deepseek/deepseek-chat.` (ví dụ này chỉ cho OpenRouter; hãng khác dùng `defaultModel`) |
| Xác nhận Gemini | Chỉ khi chọn Google. Dải `Info` `surface-raised`: `Bậc miễn phí của Gemini dùng dữ liệu gửi lên để huấn luyện, và người của Google có thể đọc. Kinetiq không nhận ra bậc của khoá, nên cần bạn xác nhận.` Ô tích `Khoá này thuộc dự án đã bật thanh toán` |
| OpenRouter | `text-footnote`: `OpenRouter chuyển số liệu tới hãng làm mô hình bạn chọn.` |

Khi AI đang bật và hãng chọn khác `settings.provider`, ngay trên nút chính: `Sau khi lưu, số liệu của bạn được gửi tới OpenAI thay cho
Anthropic.` Khi AI đang tắt: `Lưu khoá chưa bật AI. Bạn bật ở trang Trợ lý AI.`

### 3.2 Kiểm tra hình thức (trước khi gọi API)

| Lỗi | Câu dưới ô |
|---|---|
| Khoá trống | `Dán khoá API vào ô này.` |
| Dưới 16 ký tự | `Khoá quá ngắn, hãy chép lại toàn bộ.` |
| Trên 400 ký tự | `Khoá quá dài, hãy chép lại đúng khoá.` |
| Có khoảng trắng hay dấu ở giữa | `Khoá API không được có khoảng trắng hay dấu tiếng Việt.` |
| Mã mô hình trống, sai dạng | `Nhập mã mô hình.` / `Mã chỉ gồm chữ không dấu, số và các dấu . _ : / -` |
| Gemini chưa tích | `Tích ô này để dùng khoá Gemini.` |

Tiêu điểm về ô lỗi đầu tiên. Lỗi nối `aria-describedby`.

### 3.3 Đang kiểm tra và kết quả

Đang kiểm tra: nút `loading` `Đang kiểm tra khoá…`, ô `readOnly`, `aria-busy` trên `form`, `role="status"` `Đang kiểm tra khoá với Anthropic…`. Không
chuyển màn. Rời trang lúc này không cảnh báo.

Hỏng thì không lưu, khoá cũ (nếu có) vẫn chạy. `AuthNotice` trên ô khoá, ô khoá giữ nguyên giá trị:

| Kết quả | Tone, tiêu đề | Mô tả | Tiêu điểm |
|---|---|---|---|
| `AI_KEY_INVALID` | `danger` `{Hãng} không nhận khoá này` | `Khoá có thể bị chép thiếu, đã xoá hoặc thuộc hãng khác. Khoá chưa được lưu.` | Ô khoá, chọn sẵn chữ |
| `AI_KEY_NO_CREDIT` | `danger` `Tài khoản {Hãng} chưa có tiền hoặc hết hạn mức` | `Nạp tiền hoặc tăng hạn mức trên trang của {Hãng} rồi kiểm tra lại. Khoá chưa được lưu.` | Nút chính |
| `AI_MODEL_NOT_FOUND` | Lỗi dưới ô mô hình | `Khoá này không dùng được mô hình đã chọn. Hãy chọn mô hình khác.` | Ô mô hình |
| `AI_RATE_LIMITED` | `info` `{Hãng} đang giới hạn tốc độ` | `Đợi khoảng một phút rồi kiểm tra lại. Khoá chưa được lưu.` | Nút chính |
| `AI_UNAVAILABLE`, 5xx | `danger` `Chưa kiểm tra được khoá` | `{Hãng} hoặc máy chủ Kinetiq chưa phản hồi. Khoá chưa được lưu, hãy thử lại sau ít phút.` | Nút chính |
| Mất mạng | `info` `WifiOff` `Bạn đang ngoại tuyến` | `Khoá chưa được gửi đi.` | Nút chính |

Được: xoá giá trị ô, `router.replace("/toi/tro-ly?da-luu=khoa#nguon-ai")`, dải `role="status"` khuôn `JournalSavedNotice` `Đã lưu khoá Anthropic
••••a1b2. Từ giờ trợ lý dùng khoá này.` (AI đang tắt: `Đã lưu khoá Anthropic ••••a1b2. Bật AI ở trên để bắt đầu dùng.`)

Khoá chỉ nằm trong ô nhập: không vào URL, state toàn cục, storage, log hay thông báo lỗi.

## 4. Trợ năng, chuyển động, màu

- Mỗi công tắc có `labelledBy` trỏ nhãn hiện và mô tả nối `aria-describedby`: "Cho phép dùng AI, công tắc, tắt".
- `••••a1b2` có bản `sr-only`; phần chấm `aria-hidden`.
- Tab ở trang khoá: quay lại → hãng → lấy khoá → ô khoá → hiện khoá → mô hình → (mã khác) → (xác nhận) → lưu → để sau.
- Kết quả lưu đọc một lần qua `role="status"`; lỗi `role="alert"`. Không vùng live nào chứa khoá.
- Vùng chạm ≥ 44: dòng 56, công tắc 52×44, ô tích trong nhãn 48.
- Chuyển động: chỉ `animate-fade-in` cho dải thông báo và công tắc sẵn có. Khối mở ra tại chỗ không trượt.
- Cặp màu: `text`/`surface` 16,59; `text-muted`/`surface` 8,28; `text-subtle`/`surface` 6,29; `text`/`surface-raised` 15,13;
  `danger`/`surface` 6,51; `danger`/`recovery-low-soft` 6,01; `border-strong`/`surface` 3,88.

## 5. Nghiệm thu thiết kế

- [ ] Chưa từng đồng ý: hai công tắc tắt, ô tuổi chưa tích, thông báo hiện đủ mà không phải mở thêm.
- [ ] Bật AI không tự bật đọc lịch sử; tắt AI tắt luôn đọc lịch sử, một chạm, không hỏi lại.
- [ ] Trang nguồn AI nói rõ khoá riêng là tuỳ chọn và ai trả tiền ở cả hai dòng.
- [ ] Tải lại trang: không chỗ nào còn khoá, chỉ bốn ký tự cuối.
- [ ] Khoá Gemini không lưu được khi chưa tích ô thanh toán; đổi hãng rồi quay lại phải tích lại.
- [ ] Đủ ba trạng thái khoá và sáu kết quả kiểm tra; hỏng thì khoá cũ vẫn dùng được.
- [ ] Xoá khoá khi có và không có khoá chung hiện đúng hai mô tả khác nhau.
- [ ] Không cuộn ngang ở 402 và 430, kể cả với mã mô hình dài 120 ký tự.
