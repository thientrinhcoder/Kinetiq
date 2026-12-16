# Hồ sơ sức khoẻ và kết quả xét nghiệm

Đặc tả giao diện của thẻ **Hồ sơ sức khoẻ** trên `/toi`, trang sửa hồ sơ, trang **Kết quả xét nghiệm**
(`/toi/xet-nghiem`), biểu mẫu nhập tay nhiều dòng, sửa và xoá một dòng, và luồng chụp phiếu khám có
bước soát. Tệp này không lặp lại hợp đồng dữ liệu, chỉ nói giao diện thể hiện nó thế nào.

| Nội dung | Nguồn |
|---|---|
| Trường hồ sơ, giới hạn, ràng buộc hút thuốc | `packages/contracts/src/scores.ts` (`ProfileSchema`, `HEIGHT_CM_RANGE`, `SmokingStatusSchema`, sau khi áp `profile-contract.patch`) |
| Danh mục 13 chỉ số, đơn vị, giới hạn đọc phiếu, câu đồng ý | [`lab-results-catalog.md`](../lab-results-catalog.md), `packages/contracts/src/lab-results.ts` |
| Chỉ số nào dùng trường hồ sơ nào | [đặc tả công thức](../health-metrics-formula-spec.md) §3, §5.1, §5.4, §6.1–6.2, §10.5, §10.5a, §15.2 |
| Khung, safe-area, thanh đáy | [`app-frame.md`](app-frame.md) |
| Token, thành phần, bốn trạng thái dữ liệu, lời văn | [`design-guidelines.md`](../design-guidelines.md) |
| Chuyển động | [`motion.md`](motion.md) |

Ngày trong ví dụ: hôm nay **Chủ Nhật 13/12/2026**, giờ `Asia/Ho_Chi_Minh`.

Màu: mọi màn dùng token có sẵn. Riêng sắc vàng cho "cần soát" và cờ "Ngoài khoảng tham chiếu" cần hai
token bí danh mới (`attention`, `attention-soft`, cùng mã màu với `recovery-fair`) để không phá nguyên
tắc "vàng chỉ cho hồi phục"; chi tiết và các thành phần còn thiếu ở §9.

## 1. Bản đồ màn và luồng

| Đường dẫn | Màn | Tệp (luồng sở hữu) |
|---|---|---|
| `/toi` | Thẻ **Hồ sơ sức khoẻ** và dòng **Kết quả xét nghiệm** | `app/toi/page.tsx`, `app/toi/health-profile-card.tsx` (`fe-profile`) |
| `/toi/ho-so` | Sửa hồ sơ sức khoẻ | `app/toi/ho-so/*` (`fe-profile`) |
| `/toi/xet-nghiem` | Danh sách kết quả, nhóm theo lần khám | `app/toi/xet-nghiem/page.tsx` (`fe-labs`) |
| `/toi/xet-nghiem/them` | Biểu mẫu nhập tay nhiều dòng | `app/toi/xet-nghiem/them/*`, `lab-results-form.tsx` (`fe-labs`) |
| `/toi/xet-nghiem/them?cach=chup` | Luồng chụp phiếu: đồng ý, chọn tệp, đang đọc, soát (dùng lại biểu mẫu), lỗi | `app/toi/xet-nghiem/photo-*.tsx` (`fe-photo`) |
| `/toi/xet-nghiem/[id]` | Sửa một dòng, xoá có xác nhận | `app/toi/xet-nghiem/[id]/*` (`fe-labs`) |

```text
/toi ──Sửa──────────────▶ /toi/ho-so ──Lưu hồ sơ──▶ /toi (dải "Đã lưu hồ sơ sức khoẻ")
  │
  └─Kết quả xét nghiệm──▶ /toi/xet-nghiem
                            ├─Chụp phiếu khám──▶ /them?cach=chup: [Đồng ý]→[Chụp ảnh|Chọn tệp]→[Đang đọc]→[Soát]──Lưu──┐
                            │                                         └─lỗi─▶ [Nhập tay]─┐                            │
                            ├─Nhập tay─────────▶ /them: biểu mẫu trống ◀──────────────────┘                            │
                            │                     └──Lưu N kết quả──────────────────────────────────────────────────▶ /toi/xet-nghiem
                            └─bấm một dòng─────▶ /toi/xet-nghiem/[id] ──Lưu thay đổi / Xoá kết quả này──▶ /toi/xet-nghiem
```

**Vì sao chọn trang riêng, không dùng tấm trượt (sheet) cho biểu mẫu.** Biểu mẫu hồ sơ có tám điều
khiển và một ô hiện theo điều kiện; biểu mẫu xét nghiệm có tới 40 dòng. Trong PWA trên iOS, bàn phím
ảo đẩy tấm trượt lên và che nút **Lưu**, còn trang thường cuộn tự nhiên, có nút Quay lại của hệ thống,
có địa chỉ riêng để QA mở thẳng, và dùng lại mẫu liên kết `‹ Tôi` của `/toi/garmin`. Tấm trượt chỉ dùng
cho hộp xác nhận ngắn (xoá, rời trang khi chưa lưu), không có ô nhập.

**Vì sao luồng chụp phiếu nằm cùng trang với biểu mẫu nhập tay.** Kết quả đọc phiếu chỉ được giữ trong
bộ nhớ (không `localStorage`, không IndexedDB). Để màn soát dùng lại biểu mẫu mà không phải chuyển dữ
liệu qua đường dẫn, cả luồng chạy trong một thành phần client ở `/toi/xet-nghiem/them`. Nút **Nhập
tay** trên mọi màn lỗi chỉ đổi trạng thái tại chỗ sang biểu mẫu trống.

## 2. Lời văn dùng chung của hồ sơ

Một nguồn lời cho cả thẻ và trang sửa (đề xuất hằng số `HEALTH_PROFILE_FIELDS` ở §9). Dòng giải thích
khớp đặc tả công thức; thẻ và gợi ý dưới ô dùng **cùng một câu**.

| Trường | Nhãn | Giá trị hiển thị | Chưa có giá trị | Dòng giải thích ("Dùng cho …") | Căn cứ (đặc tả công thức) |
|---|---|---|---|---|---|
| `birthYear` | Năm sinh | `1988` | `Chưa nhập` | Dùng cho nhu cầu ngủ mặc định và nhịp tim tối đa khi Garmin không gửi. | §5.1 nền theo tuổi; §6.1 `208 − 0,7 × tuổi` |
| `sex` | Giới tính | `Nam`, `Nữ` | `Chưa nhập` (`unspecified`) | Dùng để tính Strain. | §6.2 hệ số `b` 1,92 / 1,67 / 1,80 |
| `heightCm` | Chiều cao | `172 cm` | `Chưa nhập` | Dùng để tính BMI từ cân nặng của lần khám. Sau này dùng cho Tuổi Kinetiq. | BMI của lần khám tự nhập; §15.2 chưa làm (#238) |
| `sleepNeedBaseMin` | Nhu cầu ngủ | `7g30p` | không bao giờ trống, xem dưới | Dùng để chấm điểm Giấc ngủ và gợi ý giờ đi ngủ. | §5.1, §5.4 |
| `smokingStatus` + `smokingQuitYear` | Hút thuốc | `Chưa từng hút`, `Đã bỏ từ 2019`, `Đã bỏ`, `Đang hút` | `Chưa nhập` (`unspecified`) | Chưa dùng cho chỉ số nào. Sau này dùng cho Tuổi Kinetiq. | §15.2, chưa làm |
| `weeklyIntensityGoalMin` | Mục tiêu phút vận động mỗi tuần | `180 phút` | không bao giờ trống: `null` hiện `150 phút` | Tính phút ở vùng tim 2 trở lên trong các buổi tập, từ Thứ Hai tới Chủ Nhật. | §10.5 |
| `trainingGoal` | Mục tiêu thể lực | `Duy trì`, `Tăng cường`, `Biohacking` | không bao giờ trống: mặc định `Duy trì` | Thẻ: câu mô tả của lựa chọn đang lưu (§4.2). Gợi ý dưới ô: Quyết định khuyến nghị nên tập vùng tim nào trong tuần. | §10.5a |
| `morningTime` | Giờ đồng bộ và khuyến nghị buổi sáng | `06:25` | không bao giờ trống: mặc định `06:25` | Kinetiq đồng bộ Garmin và gửi khuyến nghị buổi sáng vào giờ này. | lịch đồng bộ, [`database-schema.md`](../database-schema.md) `notification_prefs` |

Nhu cầu ngủ luôn có số vì công thức luôn có nền:

| Trường hợp | Giá trị | Dòng giải thích thêm đằng trước câu "Dùng để …" |
|---|---|---|
| `sleepNeedBaseMin` có số (người dùng tự chỉnh), ví dụ 480 | `8g00p` | `Bạn tự chỉnh.` |
| `null`, có năm sinh, 18–64 tuổi | `7g30p` | `Mặc định theo tuổi.` |
| `null`, có năm sinh, ≤ 17 tuổi / ≥ 65 tuổi | `8g30p` / `7g00p` | `Mặc định theo tuổi.` |
| `null`, chưa có năm sinh | `7g30p` | `Mặc định vì chưa có năm sinh.` |

Mục tiêu phút có cùng kiểu câu nguồn đứng trước dòng giải thích: `Bạn tự đặt.` khi có số, `Mặc định theo mức
tối thiểu của WHO.` khi `null` (giá trị `150 phút`, `DEFAULT_WEEKLY_INTENSITY_GOAL_MIN`).

Ví dụ dòng đầy đủ: **Nhu cầu ngủ** `7g30p` · *Mặc định theo tuổi. Dùng để chấm điểm Giấc ngủ và gợi ý
giờ đi ngủ.* Tuổi tính theo năm hiện tại giờ Việt Nam (2026 − 1988 = 38 tuổi → 7g30p). Thời lượng qua
`formatDuration`, cân nặng và chiều cao qua `formatNumber` (tối đa 1 chữ số thập phân, bỏ `,0`:
`68 kg`, `68,5 kg`).

`Chưa nhập` dùng `text-body text-text-subtle` (chữ, không chỉ đổi màu). Giới tính và hút thuốc
`unspecified` đều hiện `Chưa nhập` vì máy chủ không phân biệt "chưa chọn" với "không muốn trả lời".

## 3. Thẻ Hồ sơ sức khoẻ trên `/toi`

### 3.1 Vị trí và giải phẫu

Đặt ngay dưới `h1` "Tôi", **trên** mục "Hồ sơ và gia đình". Cùng khuôn với mục "Hồ sơ và gia đình"
hiện có: `<section aria-labelledby="tieu-de-ho-so-suc-khoe">` nền `surface`, `rounded-lg`,
`overflow-hidden`, `data-slot="health-profile"`.

| Phần | Thành phần, lớp | Nội dung |
|---|---|---|
| Đầu thẻ | `div p-4 pb-3` + `CardHeader` | `h2#tieu-de-ho-so-suc-khoe` `text-headline` "Hồ sơ sức khoẻ"; bên phải `Link` tô `buttonVariants({ variant: "ghost", size: "sm" })` biểu tượng `Pencil` chữ **Sửa**, `href="/toi/ho-so"`, `aria-label="Sửa hồ sơ sức khoẻ"` |
| Mô tả | `p` `text-footnote text-text-muted` mt-1 | "Chỉ bạn sửa được hồ sơ này. Kinetiq dùng nó để tính điểm và khuyến nghị cho đúng với bạn." |
| Lời nhắc khi thiếu | `p` `text-footnote text-text` có biểu tượng `Info` 16px, chỉ hiện khi `birthYear = null` **hoặc** `sex = unspecified` | "Nhập năm sinh và giới tính để điểm Strain và Giấc ngủ chính xác hơn." |
| Tám dòng | `<dl>` `border-t border-border divide-y divide-border`; mỗi dòng `div px-4 py-3` | Hàng 1: `dt` nhãn `text-body text-text-muted` bên trái, `dd` giá trị `text-headline text-text font-numeric tabular-nums` bên phải (hoặc `Chưa nhập`). Hàng 2: `dd` thứ hai `text-footnote text-text-subtle` là dòng giải thích, xuống dòng tự do |
| Dòng liên kết | `ul border-t border-border divide-y divide-border` > hai `li` > `ListRow` | `icon={<Scale />}`, `title="Số đo cơ thể"`, `description="Cân nặng, tỷ lệ mỡ, khối lượng cơ theo từng lần khám"`, `href="/toi/so-do-co-the"` (§12); rồi `icon={<FlaskConical />}`, `title="Kết quả xét nghiệm"`, `description="Nhập tay hoặc chụp phiếu khám"`, `href="/toi/xet-nghiem"` |

Thứ tự tám dòng cố định: Năm sinh, Giới tính, Chiều cao, Nhu cầu ngủ, Hút thuốc, Mục tiêu phút vận động mỗi
tuần, Mục tiêu thể lực, Giờ đồng bộ và khuyến nghị buổi sáng; ba dòng cuối luôn có giá trị (ảnh
`toi-health-profile-card.png` ở
[`plans/261216-1942-hr-zone-goals-and-guidance/evidence/`](../../plans/261216-1942-hr-zone-goals-and-guidance/evidence/): `150 phút`, `Duy trì`, `06:25`). Cân nặng không còn ở hồ
sơ: nó đổi theo từng lần khám nên nằm ở **Số đo cơ thể** (§12). Dòng không bấm được (một liên kết **Sửa** cho cả
thẻ, tránh tám điểm dừng Tab cùng đích).

### 3.2 Bố cục 402×874

Nội dung bắt đầu ở y = 122 (đầu trang 114 + `pt-2`), rộng 370, trong thẻ 338.

```text
402×874                                        y (pt)
 ├────────────────────────────────────────┤ 114
 │ Tôi                                    │ 122  h1 text-title-2 (32)
 │ ┌────────────────────────────────────┐ │ 166  section health-profile
 │ │ Hồ sơ sức khoẻ           [✎ Sửa]   │ │      h2 + nút 44 cao
 │ │ Chỉ bạn sửa được hồ sơ này. Kinetiq│ │      mô tả 2 dòng
 │ │ dùng nó để tính điểm cho đúng …    │ │
 │ ├────────────────────────────────────┤ │ ≈262
 │ │ Năm sinh                      1988 │ │      dòng ≈ 72–84
 │ │ Dùng cho nhu cầu ngủ mặc định và   │ │
 │ │ nhịp tim tối đa khi Garmin không … │ │
 │ ├────────────────────────────────────┤ │
 │ │ Giới tính                      Nam │ │      ≈ 66 (giải thích 1 dòng)
 │ │ Dùng để tính Strain.               │ │
 │ ├────────────────────────────────────┤ │
 │ │ Chiều cao                Chưa nhập │ │      Chưa nhập: text-subtle
 │ │ Chưa dùng cho chỉ số nào. Sau này  │ │
 │ │ dùng cho Tuổi Kinetiq.             │ │
 │ ├────────────────────────────────────┤ │
 │ │ Nhu cầu ngủ                  7g30p │ │
 │ │ Mặc định theo tuổi. Dùng để chấm … │ │
 │ ├────────────────────────────────────┤ │
 │ │ Hút thuốc            Đã bỏ từ 2019 │ │
 │ │ Chưa dùng cho chỉ số nào. Sau này …│ │
 │ ├────────────────────────────────────┤ │ ≈700
 │ │ [⚗] Kết quả xét nghiệm           › │ │      ListRow 56–60
 │ │     Nhập tay hoặc chụp phiếu khám  │ │
 │ └────────────────────────────────────┘ │ ≈760
 ├────────────────────────────────────────┤ 776  thanh đáy
```

Thẻ cao khoảng 590 pt (±40 tuỳ số dòng giải thích bị xuống dòng). Ở 402×874 cả năm dòng nằm trên thanh
đáy; dòng **Kết quả xét nghiệm** có thể chạm mép thanh đáy và cần cuộn nhẹ, chấp nhận được. "Hồ sơ và
gia đình" nằm dưới màn đầu.

**430×932**: đầu trang 59 + 52 = 111, nội dung từ y = 119, thẻ rộng 398 (trong 366). Nhiều dòng giải
thích về một dòng nên thẻ khoảng 540 pt, kết thúc khoảng y = 705, thanh đáy ở 834; đầu mục "Hồ sơ và gia
đình" lộ ra trên màn đầu.

### 3.3 Trạng thái thẻ

| Trạng thái | Khi nào | Thể hiện |
|---|---|---|
| Đang tải | Lần đầu, chưa có hồ sơ (máy chủ render chậm hoặc client tải lại) | Giữ đầu thẻ thật; tám dòng thay bằng `LoadingState` có `children`: mỗi dòng `Skeleton shape="text"` rộng 40% bên trái + 25% bên phải, dưới là `Skeleton` cao 13px rộng 80%; `title` ẩn "Đang tải hồ sơ sức khoẻ…" |
| Trống hoàn toàn | Hồ sơ mặc định (mọi trường `null`/`unspecified`) | Không dùng `EmptyState`: vẫn hiện tám dòng với `Chưa nhập`, nhu cầu ngủ `7g30p` "Mặc định vì chưa có năm sinh.", ba dòng cuối `150 phút`, `Duy trì`, `06:25`; lời nhắc thiếu năm sinh, giới tính hiện |
| Có dữ liệu | | Như §3.2 |
| Lỗi tải | `GET /api/me/profile` lỗi | Thay `dl` bằng `ErrorState layout="section"` `headingLevel={3}`, tiêu đề "Không tải được hồ sơ sức khoẻ", mô tả mặc định, nút **Thử lại**. Nút **Sửa** ẩn (chưa biết giá trị hiện tại). Dòng **Kết quả xét nghiệm** vẫn hiện |
| Vừa lưu | Quay về từ `/toi/ho-so` với `?da-luu=ho-so` | Dải `role="status"` trên đầu thẻ (trong section), nền `surface-raised`, biểu tượng `CircleCheck` màu `success`, chữ `text` (không dùng nền `recovery-*` cho việc không phải hồi phục): xem §4.5. Gỡ tham số bằng `router.replace` để tải lại không hiện lại |

Ngoại tuyến: theo `design-guidelines.md` §5 (banner, vẫn hiện bản lưu); nút **Sửa** vẫn bấm được,
trang sửa sẽ báo lỗi mạng khi lưu.

### 3.4 Trợ năng

- Đọc theo cặp `dt`/`dd`: "Năm sinh, 1988, Dùng cho nhu cầu ngủ mặc định và nhịp tim tối đa khi Garmin
  không gửi." Không đặt `aria-label` đè lên `dl`.
- Liên kết **Sửa** cao 44, rộng ≥ 44 (có chữ, khoảng 72×44). Tên truy cập "Sửa hồ sơ sức khoẻ".
- Biểu tượng `Pencil`, `Info`, `FlaskConical` đều `aria-hidden`.
- Thứ tự Tab: **Sửa** → **Kết quả xét nghiệm** → các phần tử của "Hồ sơ và gia đình".

## 4. Trang sửa hồ sơ `/toi/ho-so`

### 4.1 Khung

`metadata.title = "Sửa hồ sơ sức khoẻ"`. Trên cùng là liên kết `‹ Tôi` (mẫu `/toi/garmin`: `ChevronLeft`
20px, `min-h-touch`, `-ml-2`). Sau đó `h1` `text-title-2` "Sửa hồ sơ sức khoẻ", mô tả `text-footnote
text-text-muted` "Để trống ô nào thì Kinetiq coi như bạn chưa nhập ô đó." Biểu mẫu `<form noValidate
aria-labelledby>` trong một `Card` (`p-4 gap-5`), mỗi ô cách nhau 20px. Nút cuối biểu mẫu, không cố định
đáy (bàn phím iOS che nút cố định):

- **Lưu hồ sơ** `Button` `primary` `type="submit"` rộng hết hàng (`w-full`), 48 cao.
- **Huỷ** `Link` tô `buttonVariants({ variant: "ghost" })` về `/toi`, rộng hết hàng dưới nút Lưu.

### 4.2 Điều khiển từng trường

Gợi ý (`hint`) dưới mỗi ô là đúng dòng giải thích ở §2.

| Trường | Điều khiển | Thuộc tính | Lỗi cạnh ô (câu hiển thị) |
|---|---|---|---|
| Năm sinh | `TextField` | `inputMode="numeric"`, `autoComplete="bday-year"`, `maxLength={4}`, `pattern="[0-9]*"`, không đơn vị | Không phải 4 chữ số hoặc ngoài 1900–2026: "Năm sinh phải từ 1900 đến 2026." (2026 là năm hiện tại giờ Việt Nam, tính lúc chạy) |
| Giới tính | `ChoiceGroup` (§9), 3 lựa chọn xếp dọc | `Nam` (`male`), `Nữ` (`female`), `Chưa trả lời` (`unspecified`). Gợi ý thêm: "Dùng để tính Strain. Chưa trả lời thì Kinetiq dùng hệ số trung bình." | không có lỗi (luôn có một lựa chọn) |
| Chiều cao | `TextField` | `inputMode="decimal"`, `suffix="cm"`; nhận `172` và `172,5` | Không phải số: "Chiều cao phải là số, ví dụ 172." Ngoài khoảng: "Chiều cao phải từ 100 đến 230 cm." |
| Nhu cầu ngủ | `SelectField` (§9) | Lựa chọn đầu `Mặc định theo tuổi (7g30p)` gửi `null`; nhãn mặc định tính lại theo năm sinh đang nhập. Sau đó 13 mức từ `6g30p` tới `9g30p`, bước 15 phút (390…570). Nếu giá trị đang lưu không chia hết cho 15 (ví dụ 455), thêm lựa chọn `7g35p (đang dùng)` đúng vị trí | không có lỗi (chỉ chọn được giá trị hợp lệ) |
| Hút thuốc | `ChoiceGroup`, 4 lựa chọn | `Chưa từng hút` (`never`), `Đã bỏ` (`former`), `Đang hút` (`current`), `Chưa trả lời` (`unspecified`) | không có lỗi |
| Năm bỏ thuốc | `TextField`, **chỉ hiện khi chọn Đã bỏ**, thụt vào dưới lựa chọn `Đã bỏ` (trong cùng `fieldset`) | `inputMode="numeric"`, `maxLength={4}`, không bắt buộc. Gợi ý: "Không bắt buộc. Kinetiq lưu năm bỏ thuốc nên không phải sửa lại mỗi năm." | "Năm bỏ thuốc phải từ 1900 đến 2026." · "Năm bỏ thuốc không được trước năm sinh." |
| Mục tiêu phút vận động mỗi tuần | `TextField` | `inputMode="numeric"`, `maxLength={5}`, `suffix="phút"`; rỗng gửi `null` (dùng 150). Nhận `1.200` (dấu chấm ngăn nghìn); số lẻ `30,5` là sai. Gợi ý: "Để trống: 150 phút (mức WHO). Tính phút ở vùng tim 2 trở lên trong các buổi tập, từ Thứ Hai tới Chủ Nhật." | Client: "Mục tiêu phút vận động phải là số nguyên từ 30 đến 1.500 phút mỗi tuần." (API 400 trả cùng câu) |
| Mục tiêu thể lực | `ChoiceGroup`, 3 lựa chọn, mỗi lựa chọn hai dòng (nhãn + mô tả `text-footnote text-text-muted`) | `Duy trì` (`maintain`) "Đủ phút vùng tim 2+ và 2 buổi sức mạnh mỗi tuần (chuẩn WHO)." · `Tăng cường` (`improve`) "Phân cực 80/20: nền vùng 2, buổi vùng 4–5, tăng tải dần." · `Biohacking` (`biohack`) "Liều tập vì tuổi thọ: 180 phút vùng 2, 1 buổi VO2max 4 × 4, 2 buổi sức mạnh, không tập nặng sát giờ ngủ." Mỗi câu nói liều tập tuần Kinetiq theo dõi trong bảng kiểm của tổng kết tuần ([`weekly-summary.md`](weekly-summary.md) mục 3b; Spec §10.5a) Gợi ý: "Quyết định khuyến nghị nên tập vùng tim nào trong tuần." | Client không có lỗi; API 400: "Hãy chọn Duy trì, Tăng cường hoặc Biohacking." |
| Giờ đồng bộ và khuyến nghị buổi sáng | `TextField` `type="time"`, `step={60}` | Giá trị `HH:MM` 00:00–23:59, mặc định `06:25`. Gợi ý: "Kinetiq đồng bộ Garmin và gửi khuyến nghị buổi sáng vào giờ này. Theo giờ Việt Nam." | "Giờ buổi sáng phải có dạng HH:MM, ví dụ 06:25." (client và API cùng câu) |

Quy tắc gửi (cho `fe-profile`):

- Chỉ gửi trường đã đổi. Ô số để trống gửi `null`.
- Đổi từ `Đã bỏ` sang lựa chọn khác: gửi kèm `smokingQuitYear: null` (hợp đồng từ chối năm bỏ thuốc đi với
  trạng thái khác `former`). Ô năm bỏ thuốc ẩn đi nhưng giá trị đã nhập giữ trong state cho tới khi rời
  trang, để chọn lại `Đã bỏ` không mất số.
- Không đổi gì mà bấm **Lưu hồ sơ**: không gọi API, về `/toi` luôn (không có dải "Đã lưu").
- Kiểm ở client trước khi gửi bằng `ProfileSchema` và câu ở bảng trên. Lỗi 400 từ API ánh xạ theo
  `details[].path` vào ô tương ứng **bằng câu ở bảng trên**, không hiện nguyên câu API (câu API hiện có chứa
  chữ `null`, `male`, không hợp với người dùng; xem câu hỏi mở 2).

### 4.3 Trạng thái biểu mẫu

| Trạng thái | Thể hiện |
|---|---|
| Đang tải giá trị hiện tại | `LoadingState` có `children`: chín khối `Skeleton shape="block"` cao 76 (nhãn + ô), `title` ẩn "Đang tải hồ sơ sức khoẻ…" |
| Trống | Ô số trống (kể cả mục tiêu phút), giới tính và hút thuốc chọn `Chưa trả lời`, nhu cầu ngủ chọn `Mặc định theo tuổi (7g30p)`, mục tiêu thể lực chọn `Duy trì`, ô giờ `06:25` |
| Đang lưu | Nút thành `loading` với `loadingText="Đang lưu…"` (`aria-busy`); các ô `readOnly` (không `disabled`, để không nhảy màu); **Huỷ** vẫn bấm được nhưng không huỷ request đã gửi |
| Lỗi kiểm tra (client hoặc 400) | Trên đầu `Card` một khối `role="alert"` `tabIndex={-1}` nhận focus: biểu tượng `CircleAlert` màu `danger`, chữ `text` "Có 2 ô cần sửa. Hồ sơ của bạn chưa thay đổi." Mỗi ô lỗi có `error` (viền `danger`, biểu tượng, chữ). Khối tóm tắt liệt kê nhãn ô thành liên kết nhảy tới ô (`href="#nam-sinh"`) |
| Lỗi 503 | `ErrorState layout="banner"` trên đầu `Card`, `role="alert"`, tiêu đề "Hệ thống đang bận", mô tả **đúng câu API**: "Chưa lưu được hồ sơ vì hệ thống tạm chưa tính lại được điểm. Hồ sơ của bạn chưa thay đổi, hãy thử lại sau ít phút." Không có nút trong dải; giữ nguyên mọi giá trị đã nhập, nút **Lưu hồ sơ** dùng để thử lại |
| Lỗi mạng | Dải như 503, tiêu đề "Chưa gửi được hồ sơ", mô tả "Không kết nối được máy chủ Kinetiq. Hãy kiểm tra mạng rồi bấm Lưu hồ sơ lại." |
| Phiên hết hạn (401) | Theo mẫu chung của app (chuyển đăng nhập) |
| Lưu xong | `router.push("/toi?da-luu=ho-so")`; thẻ trên `/toi` hiện dải "vừa lưu" (§4.5) và giá trị mới |

### 4.4 Bố cục 402×874

```text
 ├────────────────────────────────────────┤ 114
 │ ‹ Tôi                                  │ 122  liên kết 44 cao
 │ Sửa hồ sơ sức khoẻ                     │ 170  h1
 │ Để trống ô nào thì Kinetiq coi như bạn │      mô tả
 │ chưa nhập ô đó.                        │
 │ ┌────────────────────────────────────┐ │ 250  Card p-4 gap-5
 │ │ Năm sinh                           │ │
 │ │ [ 1988                           ] │ │      TextField 48
 │ │ Dùng cho nhu cầu ngủ mặc định và … │ │      hint
 │ │ Giới tính                          │ │      legend
 │ │ ( ) Nam   ← mỗi lựa chọn 48 cao    │ │
 │ │ (•) Nữ                             │ │
 │ │ ( ) Chưa trả lời                   │ │
 │ │ Dùng để tính Strain. Chưa trả lời …│ │
 │ │ Chiều cao                          │ │
 │ │ [                             cm ] │ │
 │ │ Nhu cầu ngủ                        │ │
 │ │ [ Mặc định theo tuổi (7g30p)   ⌄ ] │ │
 │ │ Hút thuốc                          │ │
 │ │ ( ) Chưa từng hút                  │ │
 │ │ (•) Đã bỏ                          │ │
 │ │     Năm bỏ thuốc                   │ │      chỉ khi Đã bỏ, thụt 16
 │ │     [ 2019                       ] │ │
 │ │ ( ) Đang hút                       │ │
 │ │ ( ) Chưa trả lời                   │ │
 │ │ Mục tiêu phút vận động mỗi tuần    │ │
 │ │ [                           phút ] │ │      trống = 150
 │ │ Mục tiêu thể lực                   │ │
 │ │ (•) Duy trì / ( ) Tăng cường / ( ) │ │      mỗi lựa chọn nhãn + mô tả
 │ │     Biohacking                     │ │
 │ │ Giờ đồng bộ và khuyến nghị buổi …  │ │
 │ │ [ 06:25                        ◷ ] │ │      type="time"
 │ │ [         Lưu hồ sơ              ] │ │      primary 48
 │ │ [            Huỷ                 ] │ │      ghost 48
 │ └────────────────────────────────────┘ │ ≈1.800 (cuộn)
```

Trang cao khoảng 1.800 pt nên cuộn (ảnh `toi-ho-so-form.png`, `toi-ho-so-validation-error.png`); ở 430×932 không đổi bố cục, chỉ rộng thêm 28. Lề đáy vùng nội dung
đã có `--tabbar-total + 16px` nên nút **Huỷ** không bị thanh đáy che.

### 4.5 Dải "vừa lưu" trên `/toi`

| Trường đã đổi | Câu |
|---|---|
| Có ít nhất một trong năm sinh, giới tính, cân nặng, nhu cầu ngủ | "Đã lưu hồ sơ sức khoẻ. Kinetiq đang tính lại điểm 28 ngày gần nhất, có thể mất vài phút." |
| Chỉ chiều cao, hút thuốc, mục tiêu phút, mục tiêu thể lực hoặc giờ buổi sáng | "Đã lưu hồ sơ sức khoẻ." (ba trường sau chỉ đổi khuyến nghị và lịch, không tính lại điểm) |

Biết nhóm nào đã đổi bằng tham số `?da-luu=ho-so&tinh-lai=1` (trang sửa biết trường nào đã gửi). Dải có
nút `IconButton` `X` nhãn "Đóng thông báo" để ẩn.

### 4.6 Trợ năng

- Giới tính và hút thuốc là `<fieldset>` có `<legend>` hiển thị; mỗi lựa chọn là `<input type="radio">`
  thật bọc trong `<label>` cao 48, cả hàng bấm được. Mũi tên lên xuống đổi lựa chọn (hành vi gốc).
- Ô năm bỏ thuốc xuất hiện ngay sau radio `Đã bỏ` trong thứ tự DOM; không tự chuyển focus vào nó.
- Ô lỗi có `aria-invalid` và `aria-describedby` (lỗi trước gợi ý), do `TextField` lo.
- Sau submit lỗi, focus vào khối tóm tắt; sau 503 focus vào dải lỗi.

## 5. Trang Kết quả xét nghiệm `/toi/xet-nghiem`

### 5.1 Giải phẫu

`metadata.title = "Kết quả xét nghiệm"`. Thứ tự khối (`flex min-w-0 flex-col gap-4`, mỗi khối có
`data-slot`):

| # | Khối | `data-slot` | Nội dung |
|---|---|---|---|
| 1 | Quay lại | `back` | `‹ Tôi` |
| 2 | Tiêu đề | `title` | `h1` "Kết quả xét nghiệm"; mô tả `text-footnote text-text-muted` "Theo dõi số trên phiếu khám của bạn. Kinetiq không chẩn đoán và không dùng các số này để tính điểm." |
| 3 | Hành động | `actions` | `grid grid-cols-2 gap-3`: **Chụp phiếu khám** (`primary`, `Camera`, `Link` tới `/toi/xet-nghiem/them?cach=chup`) và **Nhập tay** (`secondary`, `PenLine`, tới `/toi/xet-nghiem/them`). Khi `extractEnabled = false`: chỉ còn **Nhập tay**, chuyển sang `primary`, chiếm cả hàng |
| 4 | Dải vừa lưu / vừa xoá | `notice` | `role="status"`, như §4.5, câu ở §5.4 |
| 5 | Thẻ liên hệ | `contact-care` | Chỉ khi có ít nhất một dòng `outOfRange = true` (§5.3) |
| 6 | Các lần khám | `visits` | Mỗi lần khám một `<section aria-labelledby>`: `SectionHeader level={2}` + `ListGroup` |

Nhóm lần khám theo cặp (`measuredOn`, `labName`), lần mới nhất trước (API đã sắp). Trong một lần khám,
dòng theo thứ tự danh mục `LAB_ANALYTES` (glucose, HbA1c, mỡ máu, huyết áp, acid uric, creatinin, ALT,
AST), rồi các dòng `other` theo tên A–Z.

- **Tiêu đề lần khám** (`h2`, `text-title-3`): ngày `formatDate`, ví dụ `05/12/2026`.
- **Mô tả**: `Bệnh viện Đại học Y Dược TP.HCM · 9 chỉ số`; không có nơi khám thì `Không ghi nơi khám · 2
  chỉ số`.

### 5.2 Dòng kết quả

Mỗi dòng là `ListRow` có `href="/toi/xet-nghiem/<id>"` (cả dòng bấm được để sửa, có mũi tên):

| Phần | Nội dung | Ví dụ |
|---|---|---|
| `title` | Tên danh mục, hoặc `name` với `other` | `Cholesterol toàn phần`, `Vitamin D (25-OH)` |
| `description` dòng 1 | Khoảng tham chiếu (quy tắc dưới) | `Tham chiếu ≤ 5,2 mmol/L` |
| `description` dòng 2 | Chỉ khi `outOfRange = true`: `Badge tone="attention" size="sm"` biểu tượng `Flag` chữ **Ngoài khoảng tham chiếu** | `⚑ Ngoài khoảng tham chiếu` |
| `value` | Giá trị và đơn vị đúng như đã lưu, không quy đổi | `5,8 mmol/L`, `128 mmHg`, `24 ng/mL` |

Huy hiệu đặt dưới mô tả, không đặt ở cột phải: ở 370 pt, cột phải đã có giá trị và chữ "Ngoài khoảng
tham chiếu" (khoảng 170 pt cỡ `caption`) sẽ ép tên chỉ số xuống còn vài ký tự.

Khoảng tham chiếu hiển thị, đơn vị là đơn vị của dòng:

| Dữ liệu | Hiển thị |
|---|---|
| `refLow` và `refHigh` | `Tham chiếu 3,9–6,4 mmol/L` (`formatRange`, gạch en) |
| chỉ `refHigh` | `Tham chiếu ≤ 5,2 mmol/L` |
| chỉ `refLow` | `Tham chiếu ≥ 1,03 mmol/L` |
| không số, có `refText` | `Trên phiếu: Âm tính` |
| không có gì | `Phiếu không ghi khoảng tham chiếu` |

Số hiển thị giữ số chữ số thập phân có ý nghĩa, tối đa 2, dấu phẩy: `5,8`, `1,24`, `412`, `6,85`
(đề xuất `formatLabValue` ở §9). Cờ dùng `outOfRange` của API, giao diện không tự tính lại.

### 5.3 Thẻ "Nên liên hệ cơ sở y tế"

Một thẻ cho cả trang, đặt trên các lần khám. Thẻ chỉ xét **kết quả mới nhất của từng chỉ số** (`other`
theo tên): hiện khi ít nhất một kết quả mới nhất có `outOfRange = true`, và số đếm là số kết quả mới nhất
như vậy. Ví dụ LDL-C 3,6 mmol/L ngày 18/06/2026 rồi 3,1 mmol/L ngày 05/12/2026 thì không tính; dòng
18/06 vẫn giữ cờ của nó:

```text
 ┌────────────────────────────────────┐
 │ [⚕] Nên liên hệ cơ sở y tế         │   Card default; Stethoscope 20px màu attention
 │ Có 3 kết quả nằm ngoài khoảng tham │   text-body text-text
 │ chiếu in trên phiếu. Điều này chưa │
 │ có nghĩa là bạn có bệnh. Hãy hỏi   │
 │ bác sĩ hoặc nơi đã làm xét nghiệm  │
 │ để được giải thích.                │
 └────────────────────────────────────┘
```

- Tiêu đề `CardTitle as="h2"` "Nên liên hệ cơ sở y tế". Số đếm qua `formatNumber`; 1 kết quả viết
  "Có 1 kết quả nằm ngoài …".
- Không dùng `role="alert"` (không phải sự kiện mới); là `section aria-labelledby` thường.
- Lời không được nêu tên bệnh, mức độ, hay lời khuyên điều trị. Không có nút gọi điện, không có liên
  kết ra ngoài.

### 5.4 Trạng thái trang

| Trạng thái | Thể hiện |
|---|---|
| Đang tải | Khối 1–2 thật; khối 3 hai `Skeleton shape="block"` cao 48; danh sách là `LoadingState` có `children` (một tiêu đề `Skeleton shape="title"` + 4 dòng 64 cao), `title` ẩn "Đang tải kết quả xét nghiệm…" |
| Chưa có kết quả | Khối 1–3 thật; thay khối 5–6 bằng `EmptyState layout="section"` biểu tượng `FlaskConical`, tiêu đề "Chưa có kết quả xét nghiệm nào", mô tả "Chụp phiếu khám để Kinetiq đọc số giúp bạn, hoặc nhập tay từng chỉ số. Bạn luôn được soát lại trước khi lưu." (khi tính năng đọc tắt: "Nhập tay từng chỉ số trên phiếu khám của bạn."). Không thêm nút trong khối trống, vì khối 3 đã có |
| Lỗi tải | Khối 1–2 thật; khối 3 ẩn; `ErrorState` tiêu đề "Không tải được kết quả xét nghiệm", mô tả mặc định, **Thử lại** |
| Vừa lưu | "Đã lưu 9 kết quả của lần khám 05/12/2026." |
| Vừa sửa | "Đã lưu thay đổi cho Glucose lúc đói." |
| Vừa xoá | "Đã xoá kết quả Glucose lúc đói ngày 05/12/2026." |

### 5.5 Bố cục 402×874 (có dữ liệu)

```text
 ├────────────────────────────────────────┤ 114
 │ ‹ Tôi                                  │ 122
 │ Kết quả xét nghiệm                     │ 170  h1
 │ Theo dõi số trên phiếu khám của bạn.   │
 │ Kinetiq không chẩn đoán và không dùng …│
 │ [📷 Chụp phiếu khám] [✎ Nhập tay     ] │ ≈262 hai nút 48, mỗi nút 179 rộng
 │ ┌────────────────────────────────────┐ │ ≈326 thẻ Nên liên hệ cơ sở y tế
 │ │ ⚕ Nên liên hệ cơ sở y tế           │ │
 │ │ Có 3 kết quả nằm ngoài khoảng …    │ │
 │ └────────────────────────────────────┘ │ ≈470
 │ 05/12/2026                             │      h2 text-title-3
 │ Bệnh viện Đại học Y Dược TP.HCM · 9 …  │
 │ ┌────────────────────────────────────┐ │
 │ │ Glucose lúc đói        5,8 mmol/L ›│ │      dòng 64
 │ │ Tham chiếu 3,9–6,4 mmol/L          │ │
 │ ├────────────────────────────────────┤ │
 │ │ Cholesterol toàn phần  5,8 mmol/L ›│ │      dòng 88
 │ │ Tham chiếu ≤ 5,2 mmol/L            │ │
 │ │ [⚑ Ngoài khoảng tham chiếu]        │ │
 │ ├────────────────────────────────────┤ │
 │ │ Triglycerid            1,9 mmol/L ›│ │
 │ │ …                                  │ │
 ├────────────────────────────────────────┤ 776
```

Hai nút ở 402: mỗi nút (370 − 12) / 2 = 179 pt; "Chụp phiếu khám" kèm biểu tượng khoảng 165 pt, vừa.
Nếu một ngày chữ dài hơn bị tràn, nút xếp thành hai hàng (`grid-cols-1` dưới 360 pt bằng
`@container`), không cắt chữ. Ở 430×932 bố cục giữ nguyên, mỗi nút 193 pt.

Dữ liệu mẫu đầy đủ (dùng cho fixture mock và QA):

| Lần khám | Chỉ số | Giá trị | Tham chiếu | Cờ |
|---|---|---|---|---|
| 05/12/2026 · Bệnh viện Đại học Y Dược TP.HCM | Glucose lúc đói | 5,8 mmol/L | 3,9–6,4 | |
| | HbA1c | 5,6 % | 4–6 | |
| | Cholesterol toàn phần | 5,8 mmol/L | ≤ 5,2 | Ngoài khoảng |
| | LDL-C | 3,1 mmol/L | ≤ 3,4 | |
| | HDL-C | 1,24 mmol/L | ≥ 1,03 | |
| | Triglycerid | 1,9 mmol/L | ≤ 1,7 | Ngoài khoảng |
| | Acid uric | 412 µmol/L | 202–416 | |
| | ALT (GPT) | 32 U/L | ≤ 40 | |
| | Huyết áp tâm thu | 128 mmHg | không ghi | |
| 14/06/2026 · Phòng khám Đa khoa Hoà Hảo | Glucose lúc đói | 5,6 mmol/L | 3,9–6,4 | |
| | `other` Vitamin D (25-OH) | 24 ng/mL | 30–100 | Ngoài khoảng |

### 5.6 Trợ năng

- Tên truy cập của dòng được ghép từ nội dung: "Cholesterol toàn phần, Tham chiếu nhỏ hơn hoặc bằng 5,2
  mmol/L, Ngoài khoảng tham chiếu, 5,8 mmol/L". Ký hiệu `≤`, `≥` đọc kém trên VoiceOver: bọc trong
  `<span aria-hidden>` và thêm chữ ẩn `sr-only` "nhỏ hơn hoặc bằng" / "lớn hơn hoặc bằng"; `–` trong
  khoảng đọc "từ 3,9 đến 6,4".
- Huy hiệu cờ có chữ, biểu tượng `Flag` `aria-hidden`; ở chế độ mù màu vẫn đọc được nhờ chữ.
- Mỗi lần khám là một `section` có `h2`, đi bằng rotor tiêu đề được.

## 6. Sửa và xoá một dòng `/toi/xet-nghiem/[id]`

`metadata.title = "Sửa kết quả xét nghiệm"`. `‹ Kết quả xét nghiệm` → `h1` "Sửa kết quả" → `Card` với
đúng một dòng của biểu mẫu §7 (không có nút thêm, bỏ dòng), cộng hai ô của lần khám (ngày đo, nơi khám)
ở trên. Gợi ý dưới ngày đo: "Đổi ngày hoặc nơi khám sẽ chuyển kết quả này sang lần khám khác." Nếu
dòng có `refText`, hiện dưới khoảng tham chiếu: `Trên phiếu ghi: < 5,7` (chỉ đọc). Dòng `source =
photo` có chú thích `text-caption text-text-subtle` "Nhập từ ảnh phiếu khám."

Nút, từ trên xuống: **Lưu thay đổi** (`primary`, chỉ gửi trường đã đổi bằng `PATCH`), **Huỷ** (`ghost`),
rồi cách 24px, **Xoá kết quả này** (`danger`, biểu tượng `Trash2`).

Hộp xác nhận xoá dùng `ConfirmSheet` (§9):

```text
 ┌────────────────────────────────────────┐  tấm trượt đáy rounded-xl, nền surface
 │               ▬▬▬                      │
 │ Xoá kết quả Glucose lúc đói            │  h2 text-headline, nhận focus khi mở
 │ ngày 05/12/2026?                       │
 │ Kết quả đã xoá không khôi phục được.   │  text-body text-text-muted
 │ [          Xoá kết quả             ]   │  danger 48
 │ [            Giữ lại               ]   │  secondary 48
 └────────────────────────────────────────┘  pb = --safe-bottom + 16
```

| Trạng thái | Thể hiện |
|---|---|
| Đang tải dòng | `LoadingState` khung biểu mẫu |
| Không tìm thấy (404, kể cả dòng của người khác) | `EmptyState layout="page"` biểu tượng `SearchX`, tiêu đề "Không tìm thấy kết quả này", mô tả "Kết quả có thể đã bị xoá trên máy khác.", nút `Link` **Về Kết quả xét nghiệm** |
| Đang lưu / đang xoá | Nút tương ứng `loading`: "Đang lưu…", "Đang xoá…"; nút còn lại trong tấm trượt vô hiệu |
| Lỗi 400 | Như §7.4 |
| Lỗi lưu, xoá khác | Dải `ErrorState layout="banner"` "Chưa lưu được thay đổi" / "Chưa xoá được kết quả", mô tả "Không kết nối được máy chủ Kinetiq. Kết quả của bạn chưa thay đổi, hãy thử lại." |
| Xong | Về `/toi/xet-nghiem` kèm dải §5.4 |

## 7. Biểu mẫu nhập tay `/toi/xet-nghiem/them`

### 7.1 Khung

`metadata.title = "Thêm kết quả xét nghiệm"`. `‹ Kết quả xét nghiệm` → `h1` "Thêm kết quả xét nghiệm"
→ mô tả "Nhập đúng số và đơn vị in trên phiếu. Mỗi lần lưu là một lần khám, tối đa 40 chỉ số."

1. **Lần khám** (`Card`, `fieldset` legend "Lần khám"):
   - **Ngày đo** `TextField type="date"`, bắt buộc, mặc định trống, `max` = hôm nay giờ Việt Nam
     (`2026-12-13`). iOS hiện bánh xe ngày theo định dạng máy (`13 thg 12, 2026`); không tự vẽ bộ chọn.
   - **Nơi khám** `TextField`, không bắt buộc, `maxLength={120}`, `autoComplete="off"`, gợi ý "Ví dụ:
     Bệnh viện Chợ Rẫy, Phòng khám Đa khoa Hoà Hảo."
2. **Các dòng chỉ số**: mỗi dòng một `Card variant="raised"` là `fieldset`, cách nhau 12px.
3. Nút **Thêm chỉ số** (`secondary`, `Plus`, rộng hết hàng).
4. **Lưu 6 kết quả** (`primary`, rộng hết hàng; số theo số dòng; 1 dòng viết "Lưu 1 kết quả"), **Huỷ**
   (`ghost`).

Mở trang: có sẵn **một** dòng trống.

### 7.2 Một dòng

```text
 ┌────────────────────────────────────┐  Card raised (surface-raised), fieldset
 │ Chỉ số 2                     [🗑]  │  legend text-headline; IconButton 44 "Bỏ chỉ số 2"
 │ Chỉ số                             │
 │ [ Cholesterol toàn phần         ⌄ ]│  SelectField 48
 │ Tên chỉ số (bắt buộc)              │  chỉ khi chọn "Chỉ số khác"
 │ [ Vitamin D (25-OH)              ] │
 │ Giá trị (bắt buộc)    Đơn vị       │  grid-cols-2 gap-3, mỗi cột 145 ở 402
 │ [ 5,8           ]    [ mmol/L  ⌄ ] │
 │ Khoảng tham chiếu (không bắt buộc) │  fieldset con, legend text-footnote
 │ Từ                    Đến          │
 │ [ 3,9           ]    [ 5,2       ] │
 └────────────────────────────────────┘
```

| Ô | Điều khiển | Quy tắc |
|---|---|---|
| Chỉ số | `SelectField` | Lựa chọn đầu `Chọn chỉ số` (giá trị rỗng); sau đó 12 tên danh mục theo thứ tự `LAB_ANALYTES`; cuối là `Chỉ số khác`. Đổi chỉ số thì đặt đơn vị về đơn vị đầu của chỉ số mới, giữ giá trị và khoảng |
| Tên chỉ số | `TextField`, chỉ hiện với `Chỉ số khác`, bắt buộc, `maxLength={120}` | Lỗi: "Cần nhập tên chỉ số" (câu hợp đồng) |
| Giá trị | `TextField` `inputMode="decimal"`, bắt buộc | Nhận dấu phẩy và dấu chấm. Lỗi trống: "Nhập giá trị in trên phiếu." Lỗi chữ: "Giá trị phải là số, ví dụ 5,8." |
| Đơn vị | Chỉ số có 2 đơn vị: `SelectField` với các đơn vị trong `LAB_ANALYTES[…].units`. Chỉ số 1 đơn vị (huyết áp `mmHg`, ALT/AST `U/L`): không có ô, đơn vị thành `suffix` của ô Giá trị và ô Giá trị chiếm cả hàng. `Chỉ số khác`: `TextField` tự do, không bắt buộc, `maxLength={20}`, gợi ý "Ví dụ: ng/mL" | Không quy đổi số khi đổi đơn vị: người dùng chọn đơn vị in trên phiếu |
| Từ / Đến | `TextField` `inputMode="decimal"`, không bắt buộc, `suffix` là đơn vị đang chọn | Lỗi: "Cận trên phải lớn hơn hoặc bằng cận dưới" (câu hợp đồng) đặt ở ô **Đến** |

Không có ô `refText` trong biểu mẫu nhập tay; dòng từ ảnh có `refText` thì hiện chỉ đọc "Trên phiếu ghi:
…" dưới khoảng tham chiếu.

### 7.3 Thêm, bỏ dòng, tối đa 40

- **Thêm chỉ số** thêm một dòng trống cuối danh sách, cuộn tới và đặt focus vào ô **Chỉ số** của dòng
  mới; vùng `aria-live="polite"` đọc "Đã thêm chỉ số 7."
- Nút bỏ dòng (`IconButton` `Trash2`, `variant="ghost"`, nhãn "Bỏ chỉ số 2, Cholesterol toàn phần") chỉ
  hiện khi có từ 2 dòng. Bỏ không hỏi lại; focus chuyển tới legend của dòng kế tiếp (hoặc dòng trước nếu
  bỏ dòng cuối); vùng live đọc "Đã bỏ chỉ số 2." Số thứ tự các dòng sau đánh lại.
- Ở dòng thứ 40, nút **Thêm chỉ số** chuyển `disabled` và có câu ngay dưới (nối `aria-describedby`):
  "Đã đủ 40 chỉ số, mức tối đa cho một lần khám. Hãy lưu lần này rồi thêm tiếp."

### 7.4 Trạng thái biểu mẫu

| Trạng thái | Thể hiện |
|---|---|
| Trống | Ngày đo trống, một dòng trống |
| Đang lưu | Nút **Lưu 6 kết quả** `loading` "Đang lưu…"; các ô `readOnly`; nút thêm, bỏ dòng vô hiệu |
| Lỗi kiểm tra | Khối tóm tắt `role="alert"` trên cùng, nhận focus: "Có 2 ô cần sửa. Kinetiq chưa lưu kết quả nào." kèm liên kết tới từng ô ("Chỉ số 3: Giá trị"). Lỗi 400 của API có `path` dạng `items.2.value` ánh xạ vào dòng 3, ô Giá trị |
| Ngày đo trống / tương lai | "Chọn ngày làm xét nghiệm." / "Ngày đo không được sau hôm nay (13/12/2026)." |
| Chưa chọn chỉ số | "Chọn chỉ số cho dòng này." |
| Lỗi máy chủ, mạng | Dải `ErrorState layout="banner"` "Chưa lưu được kết quả", mô tả "Không kết nối được máy chủ Kinetiq. Các số bạn nhập vẫn còn trên màn hình, hãy thử lưu lại." |
| Lưu xong | Về `/toi/xet-nghiem` kèm dải "Đã lưu 6 kết quả của lần khám 05/12/2026." |
| Rời trang khi đã nhập | `‹ Kết quả xét nghiệm`, **Huỷ** và thanh đáy mở `ConfirmSheet`: tiêu đề "Bỏ các kết quả chưa lưu?", mô tả "Những số bạn vừa nhập sẽ mất.", nút **Bỏ kết quả** (`danger`) và **Tiếp tục nhập** (`secondary`). Đóng tab, tải lại: `beforeunload` của trình duyệt |

### 7.5 Bố cục và trợ năng

- Ở 402×874, một dòng cao khoảng 330 pt (300 khi chỉ số một đơn vị); màn đầu thấy được khối Lần khám và
  nửa dòng đầu. Ở 430×932 không đổi bố cục.
- Mọi ô đủ 48 cao, nút bỏ dòng 44×44. Hai cột Giá trị và Đơn vị mỗi cột ≥ 145 pt; dưới 340 pt rộng
  (máy 320) xếp một cột.
- `fieldset` mỗi dòng có `legend` "Chỉ số 2"; trình đọc đọc "Chỉ số 2, nhóm, Chỉ số, Cholesterol toàn
  phần, nút bật lên".

## 8. Luồng chụp phiếu `/toi/xet-nghiem/them?cach=chup`

### 8.1 Các bước

| Bước | Màn | Lối ra |
|---|---|---|
| A | Đồng ý (bỏ qua nếu đã đồng ý trong phiên) | **Đồng ý** → B; **Huỷ** → `/toi/xet-nghiem` |
| B | Chọn cách lấy phiếu | **Chụp ảnh**, **Chọn tệp** → C; **Nhập tay** → biểu mẫu trống |
| C | Đang chuẩn bị ảnh, đang đọc | Xong → D; **Huỷ** → B kèm dải "Đã huỷ đọc phiếu."; lỗi → E |
| D | Soát (biểu mẫu §7 điền sẵn) | **Lưu 8 kết quả** → `/toi/xet-nghiem`; rời trang → hỏi lại (§7.4) |
| E | Lỗi | Nút theo bảng §8.6, luôn có **Nhập tay** |

Đầu mọi bước: `‹ Kết quả xét nghiệm`, `h1` "Chụp phiếu khám" (bước D đổi thành "Soát kết quả"). Trạng
thái "đã đồng ý trong phiên" giữ ở `sessionStorage` khoá `kinetiq.lab-consent` = `1` (chỉ cờ, không
giữ ảnh); đóng app là hỏi lại.

### 8.2 Bước A: đồng ý

```text
 ┌────────────────────────────────────┐  Card default
 │ [⎙] Đọc số từ phiếu khám           │  ScanText 24px, CardTitle as="h2"
 │                                    │
 │ Phiếu khám (ảnh hoặc PDF) được gửi │  text-body text-text: ĐÚNG câu đã chốt,
 │ tới Claude API (Anthropic) để đọc  │  lấy từ LAB_EXTRACT_CONSENT_TEXT
 │ số và không được lưu lại. Kết quả  │
 │ chỉ để tham khảo, không phải chẩn  │
 │ đoán.                              │
 │                                    │
 │ Nhận ảnh JPEG, PNG, WebP tối đa    │  text-footnote text-text-muted
 │ 5 MB, hoặc PDF tối đa 10 trang và  │
 │ 10 MB. Bạn sẽ soát từng dòng trước │
 │ khi lưu.                           │
 │ [            Đồng ý              ] │  primary 48
 │ [             Huỷ                ] │  ghost 48
 └────────────────────────────────────┘
```

Câu đồng ý không được viết lại, rút gọn hay ghép thêm chữ; dòng phụ là đoạn riêng. Khi mở bước A, focus
vào tiêu đề thẻ. Câu hỏi về chữ "Ảnh phiếu" khi người dùng gửi PDF: xem câu hỏi mở 1.

### 8.3 Bước B: chọn cách lấy phiếu

- **Chụp ảnh** (`primary`, `Camera`, rộng hết hàng) bấm vào `<input type="file"
  accept="image/*,application/pdf" capture="environment">` ẩn.
- **Chọn tệp** (`secondary`, `FileUp`) bấm vào input cùng `accept` không có `capture` (iOS mở bảng
  Thư viện ảnh / Chụp ảnh / Chọn tệp).
- Mẹo chụp, danh sách `text-footnote text-text-muted` có biểu tượng `aria-hidden`: "Đặt phiếu trên mặt
  phẳng, đủ sáng, không bóng tay." · "Chụp thẳng, thấy hết bảng kết quả và đơn vị." · "Phiếu nhiều trang
  thì chọn tệp PDF."
- **Nhập tay** (`ghost`, `PenLine`).

Kiểm ở trình duyệt trước khi gửi (không tốn lượt): loại tệp ngoài JPEG, PNG, WebP, HEIC, PDF; PDF lớn
hơn 10 MB; ảnh vẫn lớn hơn 5 MB sau khi thu nhỏ. Lỗi ra bước E.

### 8.4 Bước C: đang đọc

```text
 ┌────────────────────────────────────┐  LoadingState layout="section", role="status", aria-busy
 │              (⟳)                   │  Spinner trong StateHalo
 │        Đang đọc phiếu…             │  text-headline
 │ Thường mất 5 đến 20 giây. Hãy giữ  │  text-body text-text-muted
 │ màn hình mở.                       │
 │ phieu-kham-05-12.jpg · 1,2 MB      │  text-caption text-text-subtle, tên tệp và cỡ sau thu nhỏ
 │ [             Huỷ                ] │  secondary 44
 └────────────────────────────────────┘
```

- Trước khi gửi, khi đang thu nhỏ ảnh, tiêu đề là "Đang chuẩn bị ảnh…" (thường dưới 1 giây).
- Sau 20 giây chưa xong: mô tả đổi thành "Phiếu này lâu hơn thường lệ. Kinetiq vẫn đang đọc." (vùng
  `status` đọc lại một lần). Máy chủ cắt ở 30 giây và trả 503 (§8.6).
- Không thanh tiến độ phần trăm (không biết tiến độ thật). Bản giảm chuyển động: vòng xoay đứng yên, chữ
  mang trạng thái.
- **Huỷ** gọi `AbortController`, về bước B, dải `role="status"` "Đã huỷ đọc phiếu. Lượt này vẫn được
  tính, hôm nay bạn còn {n} lượt." ({n} lấy từ `remainingToday` của lần đọc trước trừ 1; chưa biết thì bỏ
  vế sau). API tính lượt ngay khi nhận tệp hợp lệ.

### 8.5 Bước D: soát

Dùng lại biểu mẫu §7 với giá trị điền sẵn, `source: "photo"`. Trên đầu biểu mẫu là khối tóm tắt `Card`
(`role="status"`, đọc một lần khi vào bước D):

- Không có dòng cần soát: "Kinetiq đọc được 8 chỉ số. Hãy so từng dòng với phiếu rồi bấm Lưu." · "Còn 9
  lượt đọc phiếu hôm nay." (`remainingToday`).
- Có dòng cần soát: thêm câu "2 dòng tô vàng chưa đọc chắc: hãy nhập giá trị theo phiếu hoặc bỏ dòng đó."

Khác với biểu mẫu nhập tay:

| Phần | Thể hiện |
|---|---|
| Ngày đo, nơi khám | Điền từ `measuredOn`, `labName`. `measuredOn = null`: ô trống, khối Lần khám tô vàng như dòng cần soát, gợi ý "Không đọc được ngày trên phiếu, hãy chọn ngày làm xét nghiệm." |
| Mọi dòng từ ảnh | Dưới legend có dòng `text-footnote text-text-muted` "Trên phiếu: Glucose (đói) 5.8 mmol/L 3.9 - 6.4" (`rawText` nguyên văn, có thể dùng dấu chấm thập phân của phiếu) |
| Dòng `confidence: "low"` hoặc `value = null` | `Card` nền `attention-soft`, viền 1px `attention`; bên phải legend `Badge tone="attention" size="sm"` biểu tượng `ScanEye` chữ **Cần soát**; ô Giá trị để trống và có gợi ý "Nhập số đúng như trên phiếu."; dòng "Trên phiếu: …" đổi sang `text-text` để dễ đọc. Màu không là tín hiệu duy nhất: có huy hiệu chữ và legend đọc "Chỉ số 3, cần soát" |
| `unit = null` với chỉ số danh mục | Ô Đơn vị chọn `Chọn đơn vị` (rỗng) và bắt buộc; dòng tính là cần soát |
| Nút lưu | **Lưu 8 kết quả**; dòng cần soát còn trống giá trị thì lỗi "Nhập giá trị in trên phiếu." như nhập tay |
| Không đọc được dòng nào (`items` rỗng) | Không vào bước D; ra lỗi "Chưa đọc được phiếu này" (§8.6) |

Không lưu gì tự động; rời trang ở bước D hỏi lại như §7.4 với tiêu đề "Bỏ kết quả vừa đọc?" và mô tả
"Bạn sẽ phải đọc lại phiếu, lượt đã dùng không được hoàn." Nút **Bỏ kết quả** / **Tiếp tục soát**.

### 8.6 Bước E: lỗi

Mọi lỗi dùng `ErrorState layout="section"` (`role="alert"`) thay chỗ thẻ bước C; tiêu đề cố định theo
loại lỗi; mô tả là **câu của API** khi API trả `message`, còn không thì câu dưới đây. Mỗi màn có đúng
một nút `primary`; **Nhập tay** luôn có.

| Lỗi | Nhận biết | Tiêu đề | Mô tả (khi API không có câu) | Nút chính | Nút phụ |
|---|---|---|---|---|---|
| Ảnh mờ, không đọc được | 400 từ API khi không đọc được, hoặc 200 với `items` rỗng | Chưa đọc được phiếu này | Ảnh có thể bị mờ, nghiêng hoặc thiếu sáng. Hãy chụp lại thẳng và rõ hơn, hoặc nhập tay. | **Chụp lại** (về bước B) | **Nhập tay** |
| Hết lượt trong ngày | 429 `RATE_LIMITED` | Đã hết lượt đọc hôm nay | Bạn đã dùng hết 10 lượt đọc phiếu hôm nay, hãy nhập tay hoặc thử lại ngày mai. | **Nhập tay** | **Về Kết quả xét nghiệm** |
| Tệp quá lớn | Kiểm ở trình duyệt, hoặc 400/413 từ API | Tệp lớn hơn giới hạn | Ảnh tối đa 5 MB; PDF tối đa 10 trang và 10 MB. Hãy chọn tệp khác hoặc nhập tay. | **Chọn tệp khác** | **Nhập tay** |
| Sai loại tệp, HEIC không giải mã được | Kiểm ở trình duyệt, hoặc 400 từ API | Chưa mở được tệp này | Kinetiq chỉ đọc ảnh JPEG, PNG, WebP hoặc tệp PDF. Hãy chọn ảnh JPEG hoặc chụp lại. | **Chọn tệp khác** | **Nhập tay** |
| Dịch vụ tạm lỗi, quá thời gian | 503 (trừ `FEATURE_DISABLED`), hết 30 giây | Dịch vụ đọc phiếu đang tạm lỗi | Lượt này không bị trừ. Hãy thử lại sau ít phút hoặc nhập tay. | **Thử lại** (gửi lại tệp đang giữ trong bộ nhớ) | **Nhập tay** |
| Tính năng tắt | 503 `FEATURE_DISABLED`, hoặc `extractEnabled = false` khi mở thẳng `?cach=chup` | Chưa bật đọc phiếu khám | Tính năng đọc phiếu khám chưa được bật trên Kinetiq này. Bạn vẫn nhập tay được. | **Nhập tay** | **Về Kết quả xét nghiệm** |
| Mất mạng | `fetch` lỗi mạng | Chưa gửi được phiếu | Không kết nối được máy chủ Kinetiq. Hãy kiểm tra mạng rồi thử lại, hoặc nhập tay. | **Thử lại** | **Nhập tay** |

Nút ở màn lỗi xếp dọc, rộng hết hàng, chính trên phụ. Focus vào tiêu đề lỗi khi màn lỗi hiện.

### 8.7 Bố cục 402×874 bước B và D

```text
 Bước B                                     Bước D (soát)
 ├──────────────────────────────────────┤   ├──────────────────────────────────────┤
 │ ‹ Kết quả xét nghiệm                 │   │ ‹ Kết quả xét nghiệm                 │
 │ Chụp phiếu khám                      │   │ Soát kết quả                         │
 │ [📷        Chụp ảnh                ] │   │ ┌──────────────────────────────────┐ │
 │ [⇪         Chọn tệp                ] │   │ │ Kinetiq đọc được 8 chỉ số. Hãy so│ │
 │ · Đặt phiếu trên mặt phẳng, đủ sáng… │   │ │ từng dòng … 2 dòng tô vàng chưa …│ │
 │ · Chụp thẳng, thấy hết bảng kết quả… │   │ │ Còn 9 lượt đọc phiếu hôm nay.    │ │
 │ · Phiếu nhiều trang thì chọn tệp PDF.│   │ └──────────────────────────────────┘ │
 │ [✎          Nhập tay               ] │   │ ┌ Lần khám ────────────────────────┐ │
 │                                      │   │ │ Ngày đo  [ 05/12/2026          ] │ │
 │                                      │   │ │ Nơi khám [ BV ĐH Y Dược TP.HCM ] │ │
 │                                      │   │ └──────────────────────────────────┘ │
 │                                      │   │ ┌ Chỉ số 1 ────────────────── 🗑 ┐ │
 │                                      │   │ │ Trên phiếu: Glucose (đói) 5.8 …  │ │
 │                                      │   │ │ [ Glucose lúc đói            ⌄ ] │ │
 │                                      │   │ │ [ 5,8      ] [ mmol/L        ⌄ ] │ │
 │                                      │   │ ┌ Chỉ số 2  [◉ Cần soát]────── 🗑 ┐ │ nền attention-soft
 │                                      │   │ │ Trên phiếu: Triglyceride 1,9? … │ │ viền attention
 │                                      │   │ │ [ Triglycerid                ⌄ ] │ │
 │                                      │   │ │ [          ] [ mmol/L        ⌄ ] │ │ giá trị trống
 ├──────────────────────────────────────┤   ├──────────────────────────────────────┤ 776
```

## 9. Token và thành phần đề xuất cho luồng FE

Thiết kế không tự sửa `apps/` hay `packages/`. Các đề xuất sau là việc của luồng được ghi, theo thứ tự
cần có.

| # | Đề xuất | Chi tiết | Ai làm, khi nào |
|---|---|---|---|
| 1 | Token màu `attention` = `#f4c24d`, `attention-soft` = `#2b2413` | Bí danh của `recovery-fair`/`-soft` cho nghĩa "cần người dùng chú ý hoặc soát", để `recovery-*` vẫn chỉ mang nghĩa hồi phục (nguyên tắc 3 của `design-guidelines.md`). Thêm vào `tokens.css`, thêm cặp `attention`/`attention-soft`, `text`/`attention-soft`, `attention` trên bốn nền, `text-muted`/`attention-soft` vào `allowedPairs()` của `contrast-check.mjs`, chạy `--write`. Tỉ lệ sẽ trùng cặp `recovery-fair` đã đo (9,28:1 chữ trên nền nhạt). Cập nhật bảng §2.1 của `design-guidelines.md` | `fe-labs` (dùng đầu tiên cho cờ), trước khi `fe-photo` dùng |
| 2 | `Badge` thêm `tone="attention"` | `bg-attention-soft text-attention`. Dùng cho **Ngoài khoảng tham chiếu** (`Flag`) và **Cần soát** (`ScanEye`) | `fe-labs` |
| 3 | `SelectField` ở `components/ui/select-field.tsx` | `<select>` gốc trong hộp giống `TextField` (48 cao, chữ 16px, viền `border-strong`, `ChevronDown` 20px `aria-hidden` bên phải, `label`, `hint`, `error`, `required`, `aria-describedby` như `TextField`). Không dựng danh sách tuỳ biến: bánh xe gốc của iOS tốt hơn cho 13 lựa chọn | `fe-profile` (nhu cầu ngủ) hoặc `fe-labs`, luồng nào làm trước; luồng kia dùng lại |
| 4 | `ChoiceGroup` ở `components/ui/choice-group.tsx` | `fieldset` + `legend` hiển thị (`text-footnote font-semibold`), mỗi lựa chọn là `label` cao 48 chứa `input type="radio"` thật (vòng 20px vẽ bằng `appearance-none`, viền `border-strong`, chấm `text`, focus `focusRingInset`), `hint` và slot `children` cho ô phụ (năm bỏ thuốc) dưới lựa chọn được chọn | `fe-profile` |
| 5 | `ConfirmSheet` ở `components/ui/confirm-sheet.tsx` | Tách phần chung của `pwa/add-to-home-screen-sheet.tsx`: `role="dialog"` `aria-modal`, `aria-labelledby`/`aria-describedby`, nền sau `inert`, focus tiêu đề khi mở, `Esc` đóng, trả focus khi đóng, `animate-sheet-up`, `rounded-t-xl`, đệm đáy `--safe-bottom + 16px`, màn che `bg` không dùng độ đục chữ. Props: `title`, `description`, `confirmLabel`, `confirmVariant` (`danger`), `cancelLabel`, `onConfirm`, `onCancel`, `busy` | `fe-labs` (xoá, rời trang); `fe-photo` dùng lại |
| 6 | `formatLabValue(value)` và `parseDecimalInput(text)` trong `@/lib/format` | `formatLabValue`: tối đa 2 chữ số thập phân, bỏ số 0 cuối (`5.8` → `5,8`, `1.24` → `1,24`, `412` → `412`, `1234` → `1.234`). `parseDecimalInput`: nhận `68,5`, `68.5`, bỏ khoảng trắng; trả `null` khi rỗng, `NaN` khi không phải số. Dùng cho cân nặng, chiều cao, giá trị xét nghiệm | `fe-profile` (`parseDecimalInput`), `fe-labs` (`formatLabValue`) |
| 7 | Hằng số lời `HEALTH_PROFILE_FIELDS` ở `apps/web/src/app/toi/health-profile-copy.ts` | Nhãn, câu giải thích, câu lỗi của §2 và §4.2 ở một chỗ cho thẻ và trang sửa | `fe-profile` |
| 8 | `BackLink` (không bắt buộc) | Mẫu `‹ Tôi` đang viết tay ở `/toi/garmin`; năm màn mới cần cùng mẫu. Có thể tách thành `components/navigation/back-link.tsx` | `fe-profile` hoặc `fe-labs` |

Không cần token kích thước, bo góc, chuyển động mới.

## 10. Checklist trợ năng riêng của tính năng

Thêm vào checklist chung ở `design-guidelines.md` §7:

- [ ] Mỗi màn đúng một `h1`; lần khám, thẻ liên hệ là `section` có `h2`.
- [ ] Cờ "Ngoài khoảng tham chiếu" và "Cần soát" luôn có chữ và biểu tượng; ở chế độ mù màu vẫn phân biệt.
- [ ] Mọi nút, dòng, lựa chọn radio, nút bỏ dòng ≥ 44×44; ô nhập và select 48 cao, chữ 16px.
- [ ] Khối tóm tắt lỗi và màn lỗi đọc chụp phiếu có `role="alert"` và nhận focus.
- [ ] Đang đọc phiếu có `role="status"`, `aria-busy`, chữ; giảm chuyển động thì không xoay.
- [ ] Hộp xác nhận: `role="dialog"`, `aria-modal`, focus vào tiêu đề, `Esc` đóng, focus trả về nút đã mở.
- [ ] Câu đồng ý hiện nguyên văn `LAB_EXTRACT_CONSENT_TEXT`.
- [ ] Không chữ tiếng Anh trên màn ngoài tên riêng và thuật ngữ đã chốt (Claude API, Anthropic, Garmin,
      Strain, HbA1c, LDL-C, HDL-C, ALT, AST, PDF, JPEG, PNG, WebP) và đơn vị.

## 11. Quyết định của chủ dự án (13/12/2026)

1. **Câu đồng ý** đổi thành *"Phiếu khám (ảnh hoặc PDF) được gửi tới Claude API (Anthropic) để đọc số và
   không được lưu lại. Kết quả chỉ để tham khảo, không phải chẩn đoán."* (`LAB_EXTRACT_CONSENT_TEXT`).
2. **Câu lỗi 400 của hồ sơ** sửa ở API (`profileFieldMessages()` trong `profile-body.pipe.ts`) đúng các câu
   ở §4.2; FE hiện nguyên `details[].message` cạnh ô theo `path`.
3. **Huỷ khi đang đọc vẫn trừ lượt**; dải huỷ nói rõ "Lượt này vẫn được tính".
4. **Thẻ "Nên liên hệ cơ sở y tế"** chỉ xét kết quả mới nhất của từng chỉ số (§5.3).

## 12. Số đo cơ thể `/toi/so-do-co-the`

Cân nặng, tỷ lệ mỡ, khối lượng cơ… đổi theo từng lần khám nên không nằm trong hồ sơ. Mỗi lần khám là một dòng
`body_measurements` `source = 'manual'` (tối đa một lần mỗi ngày). Với từng chỉ số, màn chỉ số, nước gợi ý và
Strain lấy lần đo mới nhất của Garmin hoặc của lần khám; trùng ngày thì lần khám thắng.

| Phần | Nội dung |
|---|---|
| Đầu trang | `‹ Tôi`, h1 `Số đo cơ thể`, mô tả "Nhập số đo mỗi lần đi khám. Chỉ số nào Garmin không có, hoặc lần cân Garmin cũ hơn, thì Kinetiq lấy từ lần khám mới nhất ở đây." |
| Nút | `Thêm lần khám` (`primary`, cả hàng) mở biểu mẫu ngay trên trang |
| Biểu mẫu | h2 `Thêm lần khám` hoặc `Sửa lần khám 05/12/2026`. `Ngày đo` (`type="date"`, `max` hôm nay giờ Việt Nam; khi sửa thì không đổi được ngày). Ba ô hiện sẵn: `Cân nặng` (kg), `Tỷ lệ mỡ` (%), `Khối lượng cơ` (kg). Nút `Thêm chỉ số` mở thêm `Khối lượng xương` (kg), `Tỷ lệ nước` (%), `Mỡ nội tạng` (số nguyên), `Tuổi trao đổi chất` (tuổi). Không có ô BMI: BMI tự tính từ cân nặng và chiều cao. Nút `Lưu lần khám`, `Huỷ`, và khi sửa `Xoá lần khám` |
| Danh sách | h2 `Các lần khám`, mới nhất trước; mỗi dòng `05/12/2026` · `68,4 kg · Mỡ 22,5% · Cơ 49,8 kg · +2 chỉ số`, bấm để sửa |
| Trống | `EmptyState` "Chưa có lần khám nào" |
| Xoá | `ConfirmSheet` "Xoá lần khám ngày 05/12/2026?", nút `Xoá lần khám` (`danger`) và `Giữ lại` |
| Sau khi lưu/xoá | Dải `role=status` "Đã lưu lần khám ngày 05/12/2026." Đổi cân nặng thì thêm "Kinetiq đang tính lại điểm 28 ngày gần nhất, có thể mất vài phút." |

Khoảng hợp lệ (client và API cùng câu): cân nặng 30–250 kg, tỷ lệ mỡ 2–70%, khối lượng cơ 10–120 kg, khối lượng
xương 0,5–10 kg, tỷ lệ nước 20–80%, mỡ nội tạng số nguyên 1–59, tuổi trao đổi chất số nguyên 10–100. Cần ít nhất
một chỉ số. API: `GET /api/me/body-measurements`, `PUT` và `DELETE /api/me/body-measurements/:date`. 503 khi chưa xếp
được việc tính lại điểm: lần khám chưa đổi.
