# Hồ sơ an toàn: mục "Giới hạn khi tập"

Đặc tả mục **Giới hạn khi tập** trong thẻ Hồ sơ sức khoẻ ở `/toi` và trang sửa `/toi/gioi-han-khi-tap`. Dữ liệu là
`AgentProfile` / `PutAgentProfileRequest` ([`packages/contracts/src/agent-profile.ts`](../../packages/contracts/src/agent-profile.ts)),
route `GET`/`PUT /api/me/agent-profile`; quy tắc ở [Spec công thức](../health-metrics-formula-spec.md) §10.9. Khuôn thẻ,
dòng `dl`, biểu mẫu, dải "vừa lưu" theo [`health-profile.md`](health-profile.md) mục 3 và 4; chỉ ghi phần khác.

Ảnh ở [`plans/261215-1908-151-157-e8-recommendations-habit-impact/design/`](../../plans/261215-1908-151-157-e8-recommendations-habit-impact/design/):
`safety-profile-card-402.png`, `-430.png` (trạng thái thật của admin 15/12/2026: chưa có hồ sơ an toàn, hồ sơ sức khoẻ
mặc định) và `safety-profile-form-402.png`, `-430.png`, `-402-full.png` (ca dựng: nhóm chẹn beta, tăng huyết áp, đầu gối
`đầu gối phải`, một dòng vùng khác chưa ghi chú để minh hoạ lỗi).

> Danh mục bệnh nền và quy tắc §10.9 chưa được người có chuyên môn y tế duyệt; phải duyệt trước khi mở cho người ngoài
> gia đình. Giao diện không thêm lựa chọn nào ngoài hợp đồng.

## 1. Mục trong thẻ Hồ sơ sức khoẻ (`/toi`)

Vị trí: trong `section[data-slot="health-profile"]`, **sau** `dl` năm dòng hồ sơ và **trước** danh sách liên kết
(Số đo cơ thể, Kết quả xét nghiệm). `section id="gioi-han" aria-labelledby="tieu-de-gioi-han" data-part="safety-profile"
border-t border-border scroll-mt-(--header-total)` (để liên kết `/toi#gioi-han` từ thẻ khuyến nghị cuộn đúng chỗ).

| Phần | Lớp | Nội dung |
|---|---|---|
| Đầu mục | `div px-4 pt-3.5 pb-2.5`, hàng `flex justify-between` | `h3#tieu-de-gioi-han text-headline` `Giới hạn khi tập`; `Link href="/toi/gioi-han-khi-tap"` tô `ghost sm`, `Pencil` + `Sửa`, `aria-label="Sửa giới hạn khi tập"` |
| Câu thông báo | `p text-footnote text-text-muted flex gap-1.5`, biểu tượng `ShieldCheck` 16px | `Kinetiq chỉ dùng các mục này để điều chỉnh khuyến nghị tập luyện. Không thay lời khuyên của bác sĩ.` |
| Dòng | `dl`, mỗi dòng `div px-4 py-3 border-t border-border`; `dt text-body text-text-muted`, `dd text-headline text-right`; dòng giải thích `dd text-footnote text-text-subtle` khi có | Bảng dưới |

| Dòng | Giá trị | Giải thích (chỉ khi khác mặc định) |
|---|---|---|
| Thuốc ảnh hưởng nhịp tim | `none` `Không dùng` · `beta_blocker` `Nhóm chẹn beta` · `other_rate_control` `Thuốc kiểm soát nhịp tim khác` · `unspecified` `Có dùng, không rõ nhóm` | `Lời khuyên dùng mức gắng sức 0–10 thay nhịp/phút.` |
| Bệnh nền | `Không có`, hoặc nhãn nối `, ` theo thứ tự hợp đồng: `Bệnh tim mạch`, `Tăng huyết áp`, `Tiểu đường`, `Hen hoặc COPD`, `Bệnh khác` | — |
| Chấn thương | `Không có`; một chấn thương: tên vùng (`Đầu gối`); nhiều: `Đầu gối, Vai` | Ghi chú nối `; `: `đầu gối phải` |
| Thai kỳ | `Không` / `Có`. **Ẩn cả dòng** khi `profiles.sex = "male"` | — |

Vùng: `knee` Đầu gối, `ankle` Cổ chân, `lower_back` Lưng dưới, `shoulder` Vai, `wrist` Cổ tay, `other` Vùng khác (giá
trị dòng dùng ghi chú thay tên vùng khi `other`).

Trạng thái: đang tải giữ đầu mục, bốn `Skeleton shape="text"` hai cột; lỗi `GET` thay `dl` bằng `ErrorState layout="section"
headingLevel={4}` `Không tải được giới hạn khi tập`, ẩn nút **Sửa**; `updatedAt = null` hiện các giá trị mặc định như ảnh
(không dùng trạng thái trống riêng); vừa lưu: dải `role="status"` như `health-profile.md` §4.5 với câu `Đã lưu giới hạn
khi tập. Lời khuyên từ sáng mai dùng hồ sơ mới.` (tham số `?da-luu=gioi-han`).

## 2. Trang sửa `/toi/gioi-han-khi-tap`

`metadata.title = "Giới hạn khi tập"`. `BackLink` `‹ Tôi`; `h1#h1 text-title-2` `Giới hạn khi tập`; mô tả `text-footnote
text-text-muted` `Kinetiq chỉ dùng các mục này để điều chỉnh khuyến nghị tập luyện. Không lưu tên thuốc, không thay lời
khuyên của bác sĩ.` Biểu mẫu `<form noValidate aria-labelledby="h1">` trong `Card p-4 gap-5`, nút cuối biểu mẫu (không
dính đáy), giống `/toi/ho-so`.

| Trường | Điều khiển | Lựa chọn và gợi ý |
|---|---|---|
| Thuốc ảnh hưởng nhịp tim | `ChoiceGroup` radio, bốn lựa chọn 48 cao | `Không dùng`, `Nhóm chẹn beta`, `Thuốc kiểm soát nhịp tim khác`, `Có dùng thuốc tim mạch, không rõ nhóm`. Gợi ý: `Không cần ghi tên thuốc. Chọn khác "Không dùng" thì lời khuyên dùng mức gắng sức 0–10 thay nhịp/phút.` |
| Bệnh nền | `fieldset` năm ô tích (`input type="checkbox"` thật, cùng khuôn ô tích của nhật ký, 22px trong nhãn 48 cao) | `Bệnh tim mạch`, `Tăng huyết áp`, `Tiểu đường`, `Hen hoặc COPD`, `Bệnh khác`. Gợi ý thay theo lựa chọn: tim mạch/huyết áp `Không kê vùng 4–5, Strain mục tiêu tối đa 12.`; tiểu đường `Nhắc mang đồ ăn có đường nhanh khi tập trên 45 phút.`; hen `Không kê vùng 5, nhắc khởi động 10–15 phút.`; chưa chọn gì: không gợi ý |
| Chấn thương | Danh sách khối `rounded-md bg-surface-raised p-3 grid grid-cols-[1fr_44px] gap-2`: `SelectField` **Vùng** (6 lựa chọn), `TextField` **Ghi chú** (`maxLength={80}`, bộ đếm `12/80` `text-caption text-text-subtle text-right`, `placeholder="Ví dụ: đầu gối phải"`), `IconButton` `Trash2` `label="Bỏ chấn thương đầu gối"` | Nút `Button variant="secondary" size="sm"` `Plus` `Thêm chấn thương` (thêm dòng `Đầu gối`, ghi chú trống, chuyển tiêu điểm vào ô Vùng mới). Đủ 10 thì nút `disabled` + gợi ý `Đã đủ 10 chấn thương.` Gợi ý chung: `Tối đa 10 chấn thương. Lời khuyên đổi môn có tải lên vùng đó và luôn nhắc dừng nếu đau tăng.` |
| Đang mang thai | Hàng `flex justify-between`: nhãn `text-body` + gợi ý `Không kê vùng 4–5, Strain mục tiêu tối đa 10.`; `JournalSwitch` (`role="switch"`, 52×44) | Chỉ hiện khi `profiles.sex ≠ "male"`. Hồ sơ chưa trả lời giới tính vẫn hiện |

Nút: `Lưu giới hạn` (`primary`, `w-full`, 48), `Huỷ` (`Link` tô `ghost`, về `/toi`).

### 2.1 Kiểm tra và lỗi

| Lỗi | Câu cạnh ô |
|---|---|
| Vùng khác không ghi chú | `Chấn thương vùng khác cần ghi chú.` |
| Ghi chú quá 80 ký tự | Không xảy ra (đã chặn `maxLength`); API trả 400 thì `Ghi chú tối đa 80 ký tự.` |
| Hai dòng cùng vùng, cùng ghi chú | `Chấn thương này đã có ở trên.` |
| Thai kỳ với giới tính nam (400 từ API) | Khối tóm tắt: `Hồ sơ giới tính nam không đặt được thai kỳ.` (đúng `AGENT_PROFILE_PREGNANT_MALE_MESSAGE`) |

Khối tóm tắt lỗi trên đầu `Card` như `health-profile.md` §4.3 (`role="alert"`, `tabIndex={-1}`, nhận tiêu điểm, liệt kê
liên kết tới ô lỗi): `Có 1 ô cần sửa. Hồ sơ của bạn chưa thay đổi.` Ô lỗi viền `danger`, chữ lỗi `danger` có biểu tượng
`CircleAlert` (không chỉ màu). Đang lưu: nút `loading` `Đang lưu…`, ô `readOnly`. Lỗi mạng, 503: dải như `/toi/ho-so`.
Lưu xong: `router.push("/toi?da-luu=gioi-han#gioi-han")`.

Gửi `PUT` cả hồ sơ (hợp đồng thay toàn bộ). Ghi chú cắt khoảng trắng hai đầu; ô trống gửi `null` (trừ vùng khác).
Không đổi gì thì không gọi API.

## 3. Trình đọc màn hình

- `fieldset`/`legend` cho từng nhóm; radio và ô tích là phần tử thật trong `label`.
- Mỗi khối chấn thương là `fieldset` có `legend sr-only` `Chấn thương 1`; nút xoá có tên theo vùng.
- Thêm hoặc bỏ chấn thương: vùng `aria-live="polite"` đọc `Đã thêm chấn thương 3` / `Đã bỏ chấn thương đầu gối`.
- Công tắc thai kỳ: "Đang mang thai, công tắc, tắt".
- Trong thẻ `/toi`: cặp `dt`/`dd` đọc "Chấn thương, Đầu gối, đầu gối phải".

## 4. Màu, vùng chạm

Chỉ cặp đã đo: `text`/`surface-raised` 15,13; `text-muted`/`surface` 8,28; `text-subtle`/`surface-raised` 5,73 (gợi
ý, bộ đếm); `border-strong`/`surface-raised` 3,54 (ô nhập, ô tích, radio); `danger`/`surface-raised` 5,93 (lỗi trong
khối chấn thương); `on-action`/`action` (ô tích đã chọn, công tắc bật); `focus`/`surface-raised` 9,11. Đo Playwright
402 và 430: không phần tử bấm được nào dưới 44×44 (nhỏ nhất: nút xoá 44×44, công tắc 52×44), không cuộn ngang.

## 5. Checklist duyệt thiết kế

- [x] Đủ bốn nhóm: thuốc ảnh hưởng nhịp tim, bệnh nền, chấn thương theo vùng kèm ghi chú, thai kỳ.
- [x] Có câu thông báo dữ liệu chỉ dùng để điều chỉnh khuyến nghị, ở cả thẻ và trang sửa.
- [x] Không có ô tên thuốc, liều hay chẩn đoán.
- [x] Thai kỳ ẩn khi giới tính nam; lỗi API dùng đúng câu của hợp đồng.
- [x] Vùng khác bắt buộc ghi chú, có trạng thái lỗi.
- [x] Liên kết `/toi#gioi-han` từ dải an toàn cuộn tới đúng mục.
