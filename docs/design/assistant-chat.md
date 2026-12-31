# Trợ lý: màn trò chuyện

Đặc tả `/tro-ly` và `/tro-ly/cuoc-tro-chuyen`. Dữ liệu và mã lỗi ở
[`packages/contracts/src/assistant.ts`](../../packages/contracts/src/assistant.ts). Cài đặt ở
[`assistant-settings.md`](assistant-settings.md). Không có token, cặp màu hay keyframe mới. Chưa có mockup: số đo dưới đây
tính từ token, FE đo lại ở 402×874 và 430×932.

## 1. Bố cục ở 402×874

```text
114 ┌──────────────────────────────────────────┐ dưới đầu trang Kinetiq
    │ Trợ lý                       [≡]  [✎]    │ hàng đầu dính, cao 52
    │ Còn 27/30 câu hôm nay                    │ dòng lượt, text-caption
166 ├──────────────────────────────────────────┤
    │            ┌───────────────────────────┐ │ câu hỏi: khối surface-raised,
    │            │ Đêm qua tôi ngủ thế nào?  │ │ căn phải, rộng tối đa 85%
    │            └───────────────────────────┘ │
    │ Đêm qua bạn ngủ 7g12p, thiếu 48 phút so  │ trả lời: chữ trên nền bg,
    │ với nhu cầu. Giấc sâu bằng mức thường.   │ hết bề rộng, không khung
    │                                          │
    │ Số liệu đã dùng                          │
    │ ┌──────────────────────────────────────┐ │
    │ │ Giấc ngủ 15/12                     › │ │ thẻ dẫn chứng, surface
    │ │ [Ngủ 7g12p] [Nhu cầu 8g00p]          │ │
    │ └──────────────────────────────────────┘ │
    │ ⟳ Đang xem hồi phục 7 ngày…              │ dòng hoạt động (lúc đang viết)
690 ├──────────────────────────────────────────┤ ô soạn dính đáy, cao 86
    │ ┌──────────────────────────────┐  ┌────┐ │ ô chữ cao 48–136, nút 44×44
    │ │ Hỏi về giấc ngủ, tập luyện…  │  │ ↑  │ │
    │ └──────────────────────────────┘  └────┘ │
    │ Trợ lý AI có thể sai và không thay thế…  │ AI_DISCLAIMER
776 ├──────────────────────────────────────────┤
    │ Hôm nay  Chỉ số  Trợ lý  Nhật ký   Tôi   │
```

| Phần | Lớp, thành phần |
|---|---|
| Vỏ | `section aria-labelledby="tieu-de-tro-ly"`, `flex flex-col -mb-4 min-h-[calc(100dvh-var(--header-total)-var(--tabbar-total)-0.5rem)]`. `-mb-4` bỏ đệm 16 của `AppMain`, `0.5rem` là `pt-2` của `AppMain` |
| Hàng đầu | `sticky top-(--header-total) z-10 -mx-gutter px-gutter bg-bg min-h-13 flex items-center justify-between`; `h1#tieu-de-tro-ly text-title-2` `Trợ lý` |
| Nút hàng đầu | `IconButton` `History` `label="Các cuộc trò chuyện"` (tới `/tro-ly/cuoc-tro-chuyen`), `IconButton` `SquarePen` `label="Cuộc trò chuyện mới"` (tới `?cuoc=moi`; ẩn khi đang ở cuộc trống) |
| Dòng lượt | Mục 7 |
| Danh sách tin | `ol flex flex-1 flex-col gap-6 py-4`, mỗi tin một `li` |
| Câu hỏi | `ml-auto w-fit max-w-[85%] rounded-lg bg-surface-raised px-4 py-2.5 text-body text-text whitespace-pre-wrap break-words` |
| Trả lời | `text-body text-text flex flex-col gap-3 break-words`, không nền, không ảnh đại diện |
| Ô soạn | `form` `sticky z-10 -mx-gutter px-gutter pt-2 pb-2 bg-bg border-t border-border flex flex-col gap-1.5`, vị trí đáy ở mục 2 |

Chữ trả lời là chữ thuần: dòng trống tách `p`; các dòng liền nhau mở bằng `- ` thành `ul`; bỏ dấu `**`. Không dựng liên
kết, ảnh, bảng, HTML từ chữ của mô hình. Liên kết duy nhất là thẻ dẫn chứng.

Mỗi tin có `sr-only` `Bạn hỏi:` hoặc `Trợ lý trả lời:` ở đầu. Không hiện giờ từng tin; `li` có `title={formatTime(createdAt)}`.

## 2. Ô soạn, bàn phím iOS, safe-area

| Phần | Quy định |
|---|---|
| Ô chữ | `textarea rows={1} maxLength={2000} enterKeyHint="enter"`, `field-sizing-content min-h-12 max-h-[calc(5lh+1rem)] resize-none rounded-md border border-border-strong bg-surface px-3.5 py-3 text-body`, viền focus như `JournalNoteInput`. `aria-label="Câu hỏi cho trợ lý"`, `placeholder="Hỏi về giấc ngủ, tập luyện…"` |
| Nhãn | Ngoại lệ có chủ đích của quy tắc "nhãn luôn hiện": `h1` và chữ gợi ý đã nói rõ ô này, nên chỉ có `aria-label` |
| Bộ đếm | Chỉ hiện từ 1.800 ký tự: `1.850/2.000`, `text-caption text-text-subtle text-right`, `aria-live="polite"` |
| Nút gửi | `IconButton variant="primary"` `ArrowUp` `label="Gửi câu hỏi"`, căn đáy ô chữ. Ô trống: `disabled`. Có chữ thì hiện cả khi đang trả lời, để gửi được câu khẩn cấp |
| Nút dừng | Cùng vị trí khi đang trả lời và ô chữ trống: `IconButton variant="secondary"` `Square` `label="Dừng trả lời"`. Bỏ qua lần bấm trong 500 ms đầu để tránh chạm đúp nút gửi |
| Miễn trừ | `p text-caption text-text-subtle` = `AI_DISCLAIMER`, luôn hiện |

**Đáy.** Đặt `--keyboard-inset` lên vỏ, mặc định `0px`:

```text
che = max(0, innerHeight − visualViewport.height − visualViewport.offsetTop)
--keyboard-inset = che < 100 ? 0px : che      (dưới 100 là thanh công cụ Safari, không phải bàn phím)
ô soạn:  bottom: max(var(--tabbar-total), var(--keyboard-inset))
vỏ:      padding-bottom: max(0px, calc(var(--keyboard-inset) - var(--tabbar-total)))
```

- Nghe `resize` và `scroll` của `visualViewport`, gộp bằng `requestAnimationFrame`. Không có transition theo bàn phím.
- `--tabbar-total` đã gồm `--safe-bottom`; không cộng thêm. Bàn phím mở thì thanh đáy nằm sau bàn phím, không cần ẩn.
- Đệm đáy của vỏ giữ cho tin cuối vẫn cuộn lên trên ô soạn khi bàn phím mở.
- Mở bàn phím lúc đang ở cuối danh sách thì cuộn lại về cuối.
- Cần thử trên iPhone thật ở cả Safari và PWA; bộ giả lập không chứng minh được phần này.

**Gửi.**

- Chạm (`pointer: coarse`): Return xuống dòng, gửi bằng nút. Gửi xong `blur()` ô chữ để bàn phím đóng và thấy câu trả lời.
- Bàn phím rời (`pointer: fine`): Enter gửi, Shift+Enter xuống dòng, tiêu điểm ở lại ô.
- Bỏ qua Enter khi `event.nativeEvent.isComposing` hoặc `keyCode === 229`: bộ gõ Telex, VNI đang ghép dấu.
- Đang trả lời vẫn gõ và gửi được câu kế, bằng nút hoặc Enter. Câu mới hiện ngay, dòng hoạt động `Đang dừng câu trước…`; app gọi
  lệnh dừng, chờ câu trước dừng (tối đa 3 giây) rồi gửi. Dừng hỏng vẫn gửi: máy chủ trả lời câu khẩn cấp cả khi đang bận.
  Nếu nhận `AI_BUSY` vì câu trước chưa dừng: gỡ câu mới, trả chữ về ô soạn, hiện `Chưa dừng được. Hãy thử lại.`
- Không lưu nháp hay nội dung hội thoại vào `localStorage`, `sessionStorage` hoặc URL.
- **Ô soạn không bao giờ bị khoá** vì chưa đồng ý, chưa có khoá hay hết lượt: máy chủ vẫn phải nhận câu khẩn cấp (mục 6).

## 3. Mở màn

| URL | Mở gì |
|---|---|
| `/tro-ly` | Cuộc mới nhất nếu `updatedAt` chưa quá 30 phút, ngược lại màn trống |
| `/tro-ly?cuoc=<id>` | Cuộc đó, cuộn tới cuối, không chạy chuyển động từng tin |
| `/tro-ly?cuoc=moi` | Màn trống |
| `?cuoc=` sai hoặc 404 | Màn trống + dải `role="status"` `Không tìm thấy cuộc trò chuyện này. Có thể bạn đã xoá nó.` |

Sự kiện `start` của cuộc mới: `history.replaceState` sang `?cuoc=<conversationId>`, không tải lại.

### 3.1 Màn trống

```text
│ Hỏi về số liệu của bạn                    │ h2 text-title-3
│ Trợ lý xem giấc ngủ, hồi phục và tập      │ p text-footnote text-text-muted
│ luyện của bạn rồi trả lời.                │
│ ┌───────────────────────────────────────┐ │ ListGroup label="Câu hỏi gợi ý"
│ │ Đêm qua tôi ngủ thế nào?            › │ │ ListRow onClick, cao ≥ 56
│ │ Hôm nay nên tập nặng hay nghỉ?      › │ │
│ │ Vì sao Hồi phục hôm nay như vậy?    › │ │
│ │ So tuần này với tuần trước          › │ │
│ └───────────────────────────────────────┘ │
```

- Chạm một câu là gửi ngay. Dòng thứ tư cần lịch sử: `consent.history = false` thì thay bằng `Tối nay nên đi ngủ lúc mấy giờ?`.
- Có cuộc trò chuyện cũ: thêm `Link` `ghost sm` `Xem các cuộc trước` dưới nhóm.

### 3.2 Chưa đồng ý, chưa có khoá, khoá hỏng

Khối này thay nhóm câu gợi ý ở màn trống. Ở cuộc đã có tin, nó là dải cuối danh sách. Dùng `Card`; nút chính là `Link` tô
`primary`, nút gửi chuyển sang `secondary` để màn chỉ có một nút chính.

| Điều kiện (theo thứ tự) | Tiêu đề | Mô tả | Nút |
|---|---|---|---|
| `!consent.processing` | `Bật AI để bắt đầu` | `Trợ lý cần gửi số liệu sức khoẻ của bạn tới hãng AI để trả lời. Hãy đọc thông báo và quyết định trong cài đặt.` | `Xem và quyết định` → `/toi/tro-ly#dong-y` |
| `keySource = "none"` | `Chưa có khoá AI` | `Máy chủ Kinetiq chưa có khoá chung. Bạn có thể thêm khoá của mình; hãng AI tính tiền cho bạn.` | `Thêm khoá của tôi` → `/toi/tro-ly/khoa` |
| `ownKey.status = "invalid"` | `Khoá của bạn không dùng được` | `{Hãng} không nhận khoá ••••a1b2. Kinetiq không tự chuyển sang khoá khác.` | `Đổi khoá` → `/toi/tro-ly/khoa` |

Dưới mô tả của cả ba: `p text-footnote` `Nếu đang có dấu hiệu nguy hiểm, hãy gọi 115.`, trong đó `115` là `a href="tel:115"`
gạch chân, vùng chạm 44 cao. `ownKey.status = "no_credit"` không chặn: người dùng có thể vừa nạp tiền.

### 3.3 Đang tải, lỗi, ngoại tuyến

| Trạng thái | Thể hiện |
|---|---|
| Đang tải cuộc | `LoadingState title="Đang tải cuộc trò chuyện…"`, khung xương: một khối phải `h-11 w-3/5`, `SkeletonText lines={3}` trái. Ô soạn hiện ngay |
| Tải lỗi | `ErrorState layout="section"` `Không tải được cuộc trò chuyện` + `Thử lại`. Ô soạn vẫn dùng được nhưng gửi thì mở cuộc mới |
| Ngoại tuyến | `OfflineState layout="banner"` `Bạn đang ngoại tuyến`, `Trợ lý cần mạng để trả lời. Nếu khẩn cấp, hãy gọi 115.` (`tel:115`). Tin đã tải vẫn đọc được; nút gửi `disabled`, chữ đang gõ giữ nguyên |

## 4. Đang trả lời

| Bước | Màn hình |
|---|---|
| Bấm gửi | Câu hỏi hiện ngay, ô chữ trống, nút gửi thành nút dừng, dòng hoạt động `Đang đọc câu hỏi…` |
| `tool` | Thay chữ dòng hoạt động bằng `label` máy chủ gửi, ví dụ `Đang xem giấc ngủ…`. Chỉ giữ nhãn mới nhất, không dựng danh sách |
| `delta` | Mỗi `delta` là chữ đã kiểm số, theo câu: nối vào cuối trong `span animate-fade-in`. Không gõ từng chữ, không con trỏ nhấp nháy. Dòng hoạt động thành `Đang viết tiếp…` |
| `done` | Thay toàn bộ bằng `message` (nguồn đúng cuối cùng), bỏ dòng hoạt động, hiện thẻ dẫn chứng `animate-fade-in`, cập nhật lượt |
| `error` | Giữ phần chữ đã có, thêm khối lỗi mục 5 |

Dòng hoạt động: `p min-h-6 flex items-center gap-2 text-footnote text-text-muted`, `Spinner` 16px `aria-hidden`.

**Cuộn.** Đang cách cuối ≤ 80px thì bám theo chữ mới, nhảy tức thời (`behavior: "instant"`). Người dùng cuộn lên thì ngừng
bám và hiện `IconButton variant="secondary"` `ArrowDown` `label="Xuống câu mới nhất"`, `absolute -top-14 right-gutter` của ô soạn.

**Dừng.** Gọi lệnh dừng của máy chủ, nút `loading` tới khi có phản hồi. Tin thành `stopped`: giữ chữ đã có và thêm
`p text-caption text-text-subtle` `Bạn đã dừng câu trả lời.` Chưa có chữ nào thì chỉ hiện dòng này. Kèm `ghost sm` `Hỏi lại`
(gửi cùng câu hỏi như câu mới).

**Mất luồng không phải là dừng.** Safari cắt kết nối khi app xuống nền trong lúc máy chủ vẫn viết. Luồng đứt mà chưa có
`done`/`error`, hoặc mở lại cuộc có tin cuối `streaming`:

1. Hiện `content` đã lưu và dòng hoạt động `Trợ lý vẫn đang viết…`.
2. Gọi lại danh sách tin mỗi 2 giây, sau 30 giây thì mỗi 5 giây; ngừng khi `document.hidden`, gọi ngay khi hiện lại.
3. Trạng thái đổi thì dựng như `done` hoặc `error`. Vị trí cuộn giữ nguyên nếu người dùng đang đọc ở trên.
4. Sau 3 phút vẫn `streaming`: dừng hỏi, hiện khối `AI_UNAVAILABLE`.

Nút dừng vẫn có trong lúc này. Đứt trước `start` là câu hỏi có thể chưa tới: hiện khối "chưa gửi được" (mục 5).

## 5. Lỗi

Khối lỗi nằm dưới phần trả lời: `flex gap-3 rounded-md bg-surface-raised px-3.5 py-3`, `CircleAlert` 20px `text-text-muted`,
tiêu đề `text-footnote font-semibold`, mô tả `text-footnote text-text-muted`, nút `secondary sm`. Không nền đỏ: đỏ dành cho
khẩn cấp. Lỗi trả về trước luồng (HTTP) hay trong luồng dùng cùng bảng; không hiện `message` thô.

`{Hãng}`: `anthropic` Anthropic, `openai` OpenAI, `google` Google, `openrouter` OpenRouter.

| Mã | Tiêu đề | Mô tả | Nút |
|---|---|---|---|
| `AI_CONSENT_REQUIRED` | Chưa bật AI | Bật AI trong cài đặt rồi gửi lại câu này. | `Mở cài đặt` → `/toi/tro-ly#dong-y` |
| `AI_NOT_CONFIGURED` | Chưa có khoá AI | Máy chủ chưa có khoá chung. Thêm khoá của bạn để dùng trợ lý. | `Thêm khoá của tôi` → `/toi/tro-ly/khoa` |
| `AI_QUOTA_EXCEEDED` | Hết lượt hỏi hôm nay | Bạn đã dùng 30/30 câu. Có lượt mới lúc 00:00, 16/12. | Khoá chung: `Dùng khoá của tôi` → `/toi/tro-ly/khoa`. Khoá riêng: không có |
| `AI_BUSY` | Trợ lý đang trả lời câu khác | Đợi câu đó xong rồi gửi lại. | `Gửi lại` |
| `AI_KEY_INVALID` | Khoá của bạn không dùng được | {Hãng} không nhận khoá ••••a1b2. Khoá có thể đã bị xoá hoặc hết hạn. | `Đổi khoá` → `/toi/tro-ly/khoa` |
| `AI_KEY_NO_CREDIT` | Tài khoản {Hãng} hết tiền hoặc hết hạn mức | Nạp thêm trên trang của {Hãng} rồi gửi lại. | `Gửi lại` |
| `AI_MODEL_NOT_FOUND` | Không dùng được mô hình này | Khoá của bạn không gọi được `claude-opus-5-6`. | `Chọn mô hình khác` → `/toi/tro-ly#nguon-ai` |
| `AI_RATE_LIMITED` | {Hãng} đang giới hạn tốc độ | Đợi khoảng một phút rồi gửi lại. | `Gửi lại` |
| `AI_REFUSED` | Mô hình không trả lời câu này | Hãy hỏi cách khác. Nếu bạn lo về sức khoẻ, hãy hỏi bác sĩ. | `Sửa câu hỏi` (đưa câu hỏi vào ô soạn, chuyển tiêu điểm tới đó) |
| `AI_UNAVAILABLE` | Chưa nhận được câu trả lời | {Hãng} chưa phản hồi. Hãy thử lại sau ít phút. | `Gửi lại` |
| (không tới máy chủ) | Chưa gửi được câu hỏi | Kiểm tra kết nối mạng rồi gửi lại. | `Gửi lại` |

- Ba mã `AI_KEY_INVALID`, `AI_KEY_NO_CREDIT`, `AI_MODEL_NOT_FOUND` khi `keySource = "default"` là lỗi của máy chủ, người dùng
  không sửa được: `Trợ lý đang tạm nghỉ` / `Khoá chung của Kinetiq đang gặp lỗi. Hãy báo người quản trị.` / `Gửi lại`.
- `Gửi lại` dùng **cùng** `clientMessageId` và thay tại chỗ tin hỏng, không thêm câu hỏi lần hai. Danh sách tin trả
  mã này cho câu hỏi, nên đúng cả sau khi tải lại trang hoặc ở máy khác.
- Chỉ tin cuối cùng có nút; tin hỏng cũ hơn chỉ còn tiêu đề.

## 6. Khẩn cấp (`message.emergency = true`)

```text
│ ┌──────────────────────────────────────┐ │ rounded-md border border-danger
│ │ ⚠ Những gì bạn tả có thể là dấu hiệu │ │ bg-recovery-low-soft p-4 gap-3
│ │   cấp cứu. Hãy gọi 115 ngay hoặc…    │ │ text-body text-text
│ │ [ ☎  Gọi 115                       ] │ │ a href="tel:115", primary, w-full
│ └──────────────────────────────────────┘ │
```

- Chữ là `message.content` nguyên văn, kể cả câu riêng về tự hại. `TriangleAlert` 20px `text-danger`, `aria-hidden`.
- Nút là `<a href="tel:115">` tô `buttonVariants()` mặc định, biểu tượng `Phone`. Không hộp xác nhận, không mở thẻ mới.
- Nút gửi chuyển `secondary` khi đây là tin cuối: `Gọi 115` là nút chính duy nhất.
- Không thẻ dẫn chứng, không dòng hoạt động, không trừ lượt. Cuộn để cả khối và nút nằm trong vùng nhìn thấy.
- Vừa tới: khối có `role="alert"`; tiêu điểm không bị giành. Mở lại từ lịch sử: vẫn đủ khối và nút, không có `role`.

## 7. Dẫn chứng và lượt

**Thẻ dẫn chứng.** `h3 text-footnote font-semibold text-text-muted` `Số liệu đã dùng`, rồi các thẻ `gap-2`. Có `href`: `Link`
tô `cardVariants({ interactive: true })` `p-3 gap-2`, tiêu đề `text-footnote font-semibold` + `ChevronRight`. `href = null`:
`Card` tĩnh, không mũi tên. Số dùng lại `FigureChips` của `components/today/advice-section.tsx`. Hiện tối đa ba thẻ; còn nữa
thì nút `ghost sm` `Xem thêm 2 nguồn` mở tại chỗ. Quay lại từ màn chi tiết về đúng cuộc và vị trí cuộn.

**Dòng lượt.** `p text-caption text-text-muted` dưới `h1`: `Còn 27/30 câu hôm nay`. Còn 0: `Hết lượt, có lại lúc 00:00`. Lấy từ
`settings.chatQuota`, rồi `done.quota`. Ẩn khi chưa đồng ý, chưa có khoá hoặc chưa tải xong (chừa sẵn dòng 16px). Không đổi màu.

## 8. Các cuộc trò chuyện: `/tro-ly/cuoc-tro-chuyen`

`BackLink href="/tro-ly"` `Trợ lý`; `h1` `Các cuộc trò chuyện`; `ListGroup`. Trang riêng thay cho tấm trượt để hộp xác nhận
xoá không phải chồng lên một tấm khác.

- Mỗi `li` là `flex items-center pr-1`: `ListRow href="/tro-ly?cuoc=<id>"` (`min-w-0 flex-1`), `title` = tiêu đề `line-clamp-2`,
  `description` = `Hôm nay 08:42` hoặc `14/12/2026`; cạnh đó `IconButton` `Trash2` `label="Xoá cuộc trò chuyện: {title}"`.
  Nút xoá nằm ngoài liên kết. Không dùng vuốt để xoá.
- Xoá: `ConfirmSheet` `Xoá cuộc trò chuyện này?` / `“Đêm qua tôi ngủ thế nào?” sẽ bị xoá hẳn. Những điều trợ lý đã ghi nhớ vẫn còn, bạn xoá được trong cài đặt.` / `Xoá cuộc trò chuyện` (`danger`) / `Giữ lại`.
- Xoá xong: bỏ dòng, đọc `Đã xoá cuộc trò chuyện.`, tiêu điểm sang nút xoá của dòng kế, không còn dòng nào thì về `h1`.
- Xoá lỗi: giữ dòng, dải `role="alert"` `Chưa xoá được. Hãy thử lại.`
- Trống: `EmptyState` `Chưa có cuộc trò chuyện nào` / `Câu hỏi bạn gửi trợ lý sẽ nằm ở đây.` / `Đặt câu hỏi` → `/tro-ly?cuoc=moi`.
- Tải, lỗi: năm dòng `Skeleton h-14`; `ErrorState` `Không tải được các cuộc trò chuyện`.

## 9. Trợ năng và chuyển động

- **Đọc chữ đang tới.** `ol` **không** là vùng live: VoiceOver bỏ sót hoặc đọc đứt khi chữ thêm liên tục. Một vùng `sr-only
  aria-live="polite"` riêng đọc: lúc gửi `Trợ lý đang trả lời.`; lúc `done` cả câu trả lời một lần, kèm `Có 2 nguồn số liệu.`;
  lúc dừng `Đã dừng câu trả lời.` Câu khẩn cấp không đi qua
  vùng này vì đã có `role="alert"`. Xoá chữ vùng này sau 1 giây để vuốt không gặp nội dung lặp. Không đọc nhãn `tool`.
- Khối trả lời đang viết có `aria-busy="true"`. Lỗi vừa xảy ra `role="alert"`; lỗi cũ thì không.
- **Tiêu điểm.** Mở màn không tự vào ô soạn. Câu trả lời tới không giành tiêu điểm. Mở cuộc mới: tiêu điểm về ô soạn với
  bàn phím rời, về `h1` với màn chạm.
- **Tab:** các cuộc → cuộc mới → tin nhắn (liên kết, nút) → xuống cuối → ô chữ → gửi/dừng → thanh đáy.
- `Esc` khi đang trả lời và tiêu điểm trong ô soạn: dừng.
- Chuyển động chỉ có `animate-fade-in` cho câu mới và thẻ, `animate-sync-spin` của `Spinner`. Bản giảm chuyển động do
  `motion.css` lo: vòng xoay đứng yên, chữ mang trạng thái.
- Cặp màu: `text`/`bg` 17,92; `text`/`surface-raised` 15,13; `text-muted`/`bg` 8,94; `text-muted`/`surface-raised` 7,55;
  `text-subtle`/`bg` 6,79; `text`/`recovery-low-soft` 15,32; `recovery-low`/`recovery-low-soft` 6,01; `border-strong`/`bg` 4,19.

## 10. Nghiệm thu thiết kế

- [ ] 402 và 430: không cuộn ngang; tin cuối không bị ô soạn che; ô soạn sát thanh đáy, không có khe 16px.
- [ ] iPhone thật: mở bàn phím, ô soạn nằm ngay trên bàn phím; đóng lại thì về trên thanh đáy.
- [ ] Gõ Telex `tôi` rồi Enter giữa lúc ghép dấu: không gửi.
- [ ] Khoá màn hình giữa lúc trả lời rồi mở lại: thấy `Trợ lý vẫn đang viết…` rồi câu đầy đủ, không báo lỗi.
- [ ] Đủ mười mã lỗi, mỗi mã đúng chữ và nút; `Gửi lại` không nhân đôi câu hỏi.
- [ ] Chưa đồng ý hoặc hết lượt vẫn gửi được câu `Tôi đau ngực` và thấy `Gọi 115`.
- [ ] VoiceOver đọc câu trả lời đúng một lần.
- [ ] Mỗi lúc chỉ một nút `primary` nhìn thấy.
