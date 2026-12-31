# Nhận định AI trong thẻ khuyến nghị

Đặc tả khối `advice.insight` (`AdviceInsight`, [`packages/contracts/src/advice.ts`](../../packages/contracts/src/advice.ts)) trong thẻ của
màn Hôm nay. Bổ sung [`advice-card.md`](advice-card.md): thêm một khối vào mục 2 và đổi chữ chân thẻ mục 9, phần khác giữ nguyên.
Không có token hay cặp màu mới; chưa có mockup.

**Nguyên tắc:** lời khuyên theo luật luôn hiện đủ ngay từ đầu; AI hỏng hay tắt thì thẻ vẫn dùng được. Khi có bản AI, ba chỗ đổi: khối
nhận định, khối lưu ý an toàn (mục 1a) và buổi tập trong phần Hoạt động (mục 1b). Cảnh báo từ số đo và dải hồ sơ an toàn không đổi.

## 1. Vị trí

Giống nhau ở cả ba khung: sau dải an toàn, trước nội dung của khung. Khối lưu ý an toàn (nếu có) nằm ngay sau khối này. Cảnh báo, bản lùi và dải an toàn (đều từ luật) luôn đứng
trước chữ AI.

| Khung | Ngay sau khối AI |
|---|---|
| `morning` | Phần Hoạt động (kê bài) |
| `training` | Strain đã đạt |
| `evening` | Ô số tổng kết ngày |

```text
│ Khuyến nghị sáng nay        [✓ Hồi phục tốt] │
│ [ Sáng 07:00 ][🔒 Chiều 16:00][🔒 Tối 21:00] │
│ Hồi phục tốt: được tập chất lượng            │ headline API trả
│ ┌──────────────────────────────────────────┐ │ data-part="insight", cao 128
│ │ ✦ Viết bởi AI                 Xem thêm ⌄ │ │ hàng nhãn, cao 44
│ │   claude-sonnet-5-6 · đọc 90 ngày        │ │
│ │ HRV đêm qua 64 ms, cao hơn nền 54 ms, và │ │ 3 dòng text-body, 72
│ │ bạn đã ngủ bù sau hai đêm ngắn. Hôm nay  │ │
│ │ hợp với buổi nặng nếu bạn kết thúc sớm…  │ │
│ └──────────────────────────────────────────┘ │
│ [⚠ Lưu ý an toàn từ AI …]                    │ data-part="ai-warnings", chỉ khi có
│ [T] Hoạt động …                              │ buổi tập AI soạn, hoặc kê bài của luật
```

| Phần | Lớp |
|---|---|
| Khối | `section aria-labelledby` `flex flex-col rounded-md bg-surface-raised px-3.5 pb-3`; không viền màu |
| Hàng nhãn | `flex min-h-touch items-center justify-between gap-2` |
| Nhãn | `h3 text-footnote font-semibold text-text` `Viết bởi AI`, trước là `Sparkles` 16px `text-text-muted aria-hidden` |
| Dòng nguồn | `p flex min-w-0 text-caption text-text-muted`: mã mô hình `truncate py-0.5`, rồi phần lịch sử `shrink-0` |
| Chữ | `p text-body text-text line-clamp-3 min-h-18` |
| Nút mở | `button` tô `ghost sm -mr-3.5` `Xem thêm`/`Thu gọn` + `ChevronDown`, `aria-expanded`, `aria-controls` |

**Màn đầu.** Khối 128 cộng `gap-3` là 140. Đáy dòng đầu của phần luật ở khung sáng từ 617 thành 757 (402×874, thanh đáy 776), từ
614 thành 754 (430×932, thanh đáy 834). Đây là phép cộng từ số đo cũ, FE phải đo lại. Vì chỉ dư 19px, chiều cao 128 là giới hạn cứng.
Khi có cảnh báo hoặc bản lùi thì dòng đầu xuống dưới thanh đáy, theo ngoại lệ đã có ở [`today-screen.md`](today-screen.md) mục 11.1.

### 1a. Lưu ý an toàn từ AI

`data-part="ai-warnings"`, hiện khi `insight.warnings` có dòng, luôn mở sẵn, không nằm sau `Xem thêm`. Viền `recovery-fair`, nền
`recovery-fair-soft`, `TriangleAlert` 20px; `h3` `Lưu ý an toàn từ AI`, mỗi lưu ý một `li text-footnote`. Không `role="alert"`: cảnh báo từ số
đo ở đầu thẻ mới là cảnh báo. Khối này đẩy phần dưới xuống khi nhận định vừa tới; chấp nhận vì lưu ý an toàn không được ẩn.

### 1b. Buổi tập AI soạn

`data-part="ai-workout"`, thay kê bài của luật trong phần Hoạt động khi có `insight.workout`: dòng `AI soạn riêng cho hôm nay`, khối kê bài
(môn, phút, cường độ; không có Strain mục tiêu), `ol` các bước, câu lý do. `prescription = null` thì khối kê bài là `Nghỉ hẳn hôm nay`.
Dòng việc của luật trong phần này ẩn đi để không có hai lời dặn khác nhau, trừ khi `advice.safety` có dòng: lúc đó giữ nguyên.

## 2. Nhãn, lịch sử, phần mở rộng

| `historyDays` | Dòng nguồn khi thu gọn | Câu khi mở |
|---|---|---|
| > 0 | `claude-sonnet-5-6 · đọc 90 ngày` | `Viết bằng claude-sonnet-5-6 của Anthropic, có đọc 90 ngày lịch sử của bạn.` |
| 0 | `claude-sonnet-5-6 · số trong ngày` | `Viết bằng claude-sonnet-5-6 của Anthropic, chỉ từ số trong ngày.` |

`provider`: `anthropic` Anthropic, `openai` OpenAI, `google` Google, `openrouter` OpenRouter; giá trị khác hiện nguyên văn.

Mở ra (chỉ khi người dùng bấm) theo thứ tự:

1. Đủ chữ `insight.text`.
2. `actions` có dòng: `p text-footnote font-semibold` `Nên làm`, `ul` mỗi việc một `li text-body` có gạch `–` `aria-hidden`.
3. Câu nguồn ở bảng trên, `text-caption text-text-muted`. `historyDays = 0` và chưa cho đọc lịch sử: thêm liên kết `Cho đọc lịch sử`
   → `/toi/tro-ly#dong-y`. Đây là chỗ duy nhất nhắc quyền này.
4. `AI_DISCLAIMER`, `text-caption text-text-subtle`.
5. `Button ghost sm` `RefreshCw` `Viết lại` (chỉ khung hiện tại của hôm nay).

Nút `Xem thêm` luôn có, vì câu nguồn và miễn trừ nằm trong phần mở. Mỗi lần mở màn bắt đầu ở dạng thu gọn.

**Chân thẻ:** có `insight` thì `Luật và AI · 08:32`. `source = "llm"` mà không có `insight` (bản lưu cũ): `Viết bởi AI · 08:32`. `rules`: `Viết theo luật ·
08:32` như cũ. Chữ phải giữ nguyên. Cả ba vừa một dòng nên không đổi chiều cao thẻ.

## 3. Khi nào có khối

Máy chủ dựng trang quyết định có chừa chỗ hay không, từ `advice` và `AiSettings`; trình duyệt không tự thêm khối về sau.

| Điều kiện (theo thứ tự) | Thể hiện |
|---|---|
| `advice.insight` có | Khối đủ chữ, mọi khung, cả ngày đã qua |
| Ngày đã qua, khung cũ của hôm nay, hoặc 00:00–06:59 (tổng kết hôm qua) | Không khối, không gọi AI |
| Chưa đồng ý | Không khối; lời mời ở mục 6 |
| Không có khoá, `ownKey.status = "invalid"`, hoặc không đọc được cài đặt | Không khối, không báo gì ở Hôm nay (trạng thái nằm ở màn Tôi) |
| Khung hiện tại (phần tử cuối của `availableWindows`), đã đồng ý, có khoá | Chừa khối 128, gọi `POST /api/me/ai/advice` sau khi trang hiện |

Lấy `headline` và `insight` (gồm buổi tập, lưu ý) từ phản hồi; các trường khác của `DayAdvice` trả về bị bỏ qua. Phản hồi có `date` hoặc
`window` khác thẻ đang xem thì bỏ. Đổi khung hay ngày thì huỷ lời gọi cũ.

## 4. Trạng thái (mọi trạng thái cao đúng 128)

| Trạng thái | Hàng nhãn | Vùng chữ 72 |
|---|---|---|
| Đang viết | `Sparkles` `AI đang viết nhận định…`, không nút | Ba `Skeleton shape="text"` rộng 100%, 92%, 64%, `gap-2`, `aria-hidden` |
| Có nhận định | Mục 1 | `animate-fade-in` |
| Lỗi | `Chưa có nhận định AI`; phải: `Thử lại` `ghost sm` | `text-footnote text-text-muted` `Lời khuyên bên dưới không bị ảnh hưởng.` |
| Hết lượt | `Chưa có nhận định AI`; không nút | `Đã hết lượt nhận định hôm nay. Lời khuyên bên dưới không bị ảnh hưởng.` |
| Lỗi khoá hoặc hạn mức riêng (`AI_KEY_*`, `AI_MODEL_NOT_FOUND`) | `Chưa có nhận định AI`; phải: `Mở cài đặt` → `/toi/tro-ly#nguon-ai` | `Khoá AI của bạn cần kiểm tra. Lời khuyên bên dưới không bị ảnh hưởng.` |

- Lỗi không có màu đỏ, biểu tượng cảnh báo, `role="alert"` hay toast. `AI_CONSENT_REQUIRED` và `AI_NOT_CONFIGURED` xử lý như lỗi thường;
  lần tải sau khối tự không còn.
- Quá 60 giây chưa có phản hồi: coi như lỗi, bỏ lời gọi.
- Tự gọi **một lần** cho mỗi (ngày, khung) trong phiên: hỏng thì ghi dấu vào `sessionStorage` (chỉ ngày, khung, mã lỗi), lần mở sau hiện
  thẳng trạng thái lỗi. Chỉ người dùng bấm `Thử lại` mới gọi tiếp.
- Ngoại tuyến: có `insight` trong bản lưu thì hiện, không thì hiện khối lỗi không nút.

## 5. Làm mới

| Sự kiện | Hành vi |
|---|---|
| Mở lại màn, `insight` đã lưu | Hiện ngay, không gọi AI |
| Đồng bộ xong, `insight` còn trong dữ liệu mới | Thay chữ tại chỗ, giữ trạng thái mở |
| Đồng bộ xong, `insight` không còn (số đã đổi) | Khối về "Đang viết" và gọi một lần. Không giữ chữ cũ cạnh số mới |
| Sang khung mới lúc đang mở màn | Không tự đổi; theo lần tải kế của thẻ |
| Bấm `Viết lại` | Giữ chữ cũ, nút `loading` `Đang viết lại…`; xong thì thay chữ `animate-fade-in`. Hỏng: giữ chữ cũ, `role="status"` `Chưa viết lại được. Đang giữ nhận định cũ.` Hết lượt: `Đã hết lượt nhận định hôm nay.` |

`Viết lại` tốn một lượt nhận định nên không đặt ở dạng thu gọn. Không tự làm mới theo thời gian.

## 6. Lời mời khi chưa đồng ý

Ở **cuối** thẻ, ngay trên chân thẻ, sau toàn bộ lời khuyên. `data-part="ai-invite"`, `flex items-start gap-2 border-t border-border pt-3`:

```text
│ ✦ Muốn AI phân tích số của bạn?          [×] │ text-footnote font-semibold
│   Tuỳ chọn. Xem dữ liệu nào được gửi đi       │ text-footnote text-text-muted
│   trước khi bật.                              │
│   Tìm hiểu ›                                  │ Link ghost sm -ml-3.5
```

- `Tìm hiểu` → `/toi/tro-ly#dong-y`. Không dùng `primary`; không nói "bỏ lỡ", không đếm, không badge ở thanh đáy.
- `IconButton` `X` `label="Ẩn lời mời dùng AI"`: ẩn hẳn, lưu `localStorage` qua `lib/pwa/safe-storage`. Không hiện lại trên máy này; lối vào vẫn
  còn ở màn Tôi và Trợ lý. Ẩn xong tiêu điểm về `h2` của thẻ (`tabIndex={-1}`).
- Người từng bật rồi tắt (`acceptedAt ≠ null`) không thấy lời mời: họ đã quyết định.
- Chỉ ở hôm nay, khi `defaultAvailable` hoặc đã có khoá riêng, và thẻ không có cảnh báo (`advice.alerts` rỗng).
- Đọc `localStorage` sau khi hydrate; lời mời nằm cuối thẻ nên không đẩy phần luật.

## 7. Trợ năng, chuyển động, màu

- Thứ tự đọc: headline API trả (chữ AI khi đã có nhận định, giữ chỗ hai dòng để không nhảy) → an toàn → `Viết bởi AI, tiêu đề cấp 3` → nguồn → chữ → phần của khung. `line-clamp` chỉ cắt phần nhìn;
  trình đọc màn hình nghe đủ `insight.text`.
- Khối đang viết: `aria-busy="true"`, hàng nhãn là chữ thật. Có nhận định sau khi chờ: một vùng `sr-only aria-live="polite"` đọc `Đã có nhận định
  AI.`, không đọc cả đoạn, không giành tiêu điểm. Tự gọi mà lỗi: không đọc gì. Lỗi sau khi bấm `Thử lại`: đọc `Chưa có nhận định AI.`
- `Xem thêm` có `sr-only` `, nhận định AI`. `Esc` trong khối đang mở: thu gọn, tiêu điểm về nút (như nút `Vì sao`).
- Vùng chạm của nút, liên kết, × đều ≥ 44. Mã mô hình dài bị cắt ở dòng nguồn, hiện đủ và xuống dòng (`break-all`) khi mở.
- Chuyển động: `animate-skeleton` lúc chờ, `animate-fade-in` khi có chữ; mở rộng không trượt. Bản giảm chuyển động do `motion.css` lo.
- Cặp màu: `text`/`surface-raised` 15,13; `text-muted`/`surface-raised` 7,55; `text-subtle`/`surface-raised` 5,73;
  `focus`/`surface-raised` 9,11. Khung xương trong khối dùng `bg-surface-pressed`, vì `surface-raised` trùng nền khối.

## 8. Nghiệm thu thiết kế

- [ ] Vị trí của phần đầu tiên không đổi giữa đang viết, có nhận định không kèm lưu ý, và lỗi, ở 402 và 430.
- [ ] Buổi tập AI thay kê bài; tắt AI hay AI lỗi thì kê bài của luật còn nguyên. Lưu ý an toàn thấy được khi chưa bấm gì.
- [ ] Khung sáng 402×874 không cảnh báo: đáy dòng luật đầu tiên trên 776.
- [ ] Ba khung và ngày đã qua: cảnh báo và dải an toàn vẫn đứng đúng thứ tự và là chữ của luật.
- [ ] `historyDays` 90 và 0 ra đúng hai nhãn.
- [ ] Tắt mạng AI: không đỏ, không toast; mở lại màn không tự gọi lần hai.
- [ ] Chưa đồng ý: không lời gọi nào tới `POST /api/me/ai/advice`; ẩn lời mời rồi tải lại không hiện nữa.
- [ ] Ngày đã qua và khung cũ không kích hoạt lời gọi.
