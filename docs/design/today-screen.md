# Màn Hôm nay và thẻ khuyến nghị

Đặc tả giao diện màn `/` (tab **Hôm nay**): thứ tự khối, chiều cao thật, phép tính màn đầu, giải phẫu
thẻ khuyến nghị, mọi trạng thái, bộ chọn ngày, định dạng ô chỉ số và dòng hoạt động, lời cho trình đọc
màn hình. Hình dạng dữ liệu là `TodayResponse` trong `packages/contracts/src/today.ts` (mở rộng ở phase 0
của [plan E4](../../plans/261211-2118-70-e4-today/plan.md): `recommendation`, `activities`,
`calibration` kiểu `ScoreCalibration`). Nội dung khuyến nghị do luật cố định §10 sinh ra
([đặc tả công thức](../health-metrics-formula-spec.md) §9, §10); tệp này chỉ nói giao diện thể hiện
chúng thế nào.

| Nội dung | Nguồn dùng lại |
|---|---|
| Khung, safe-area, thanh đáy | [`app-frame.md`](app-frame.md), `apps/web/src/app/layout.tsx`, `components/navigation/*` |
| Vòng điểm, dải, chip hiệu chỉnh | [`score-states.md`](score-states.md), [`score-bands.md`](score-bands.md), `components/score/*` |
| Nút đồng bộ | [`sync-button.md`](sync-button.md), `app/today-sync.tsx` |
| Chuyển động | [`motion.md`](motion.md) |
| Chữ, định dạng số | [`typography-vi.md`](typography-vi.md), `apps/web/src/lib/format/*` |
| Bốn trạng thái dữ liệu | [`design-guidelines.md`](../design-guidelines.md) §5, `components/states/*` |

Không cần token mới. Mọi màu, cỡ chữ, khoảng cách dưới đây đã có trong `apps/web/src/styles/tokens.css`
và mọi cặp màu chữ–nền đã đo trong [`contrast-report.md`](contrast-report.md).

**Nguồn số của bốn vòng (quyết định 13/12/2026).** Hồi phục và Strain là điểm Kinetiq (`scores.recovery`,
`scores.strain`, công thức 1.2.0). Giấc ngủ là Sleep Score của Garmin (`TodayResponse.sleepScore`, từ
`sleeps.vendor_score`), không phải `scores.sleep`; điểm Giấc ngủ của Kinetiq vẫn tính và vẫn dùng nội bộ
cho Hồi phục, nhu cầu ngủ, giờ đi ngủ và luật khuyến nghị. Năng lượng là Body Battery của Garmin
(`TodayResponse.energy`). Dưới mỗi vòng chỉ còn tên vòng và nhãn dải, **không còn dòng phụ** `Garmin`, `Garmin · 16:10`
hay `Cuối ngày` (quyết định 13/12/2026; nguồn và giờ lấy số của Năng lượng nằm trong lời đọc); thứ tự vòng:
Giấc ngủ, Hồi phục, Năng lượng, Strain; chip
`Độ tin cậy thấp`, dòng lý do, `Tạm tính` và `Đang học x/14` không hiện ở bốn vòng, ngày chưa có số hiện
`—`. Khối cảnh báo sắp ốm §9 trong thẻ khuyến nghị giữ nguyên. Vòng Giấc ngủ không phải liên kết để màn
giải thích Kinetiq (`/diem/<ngày>/giac-ngu`) không hiện một con số khác bên cạnh số Garmin.

**Không có bộ chọn thành viên ở E4.** Theo quyết định 06/12/2026 và [báo cáo PO](../../plans/261211-2118-70-e4-today/reports/po-member-picker.md),
bộ chọn chỉ dành cho **chủ gia đình** và làm ở E9. Ở E4, đầu trang giữ nguyên chữ `Kinetiq` của
`layout.tsx`; ô ảnh đại diện bên trái trong sơ đồ của `app-frame.md` để trống cho mọi vai trò
(`member`, người chưa có gia đình, Admin).

## 1. Thứ tự khối

Màn là một `<section aria-labelledby>` bọc toàn bộ, `flex min-w-0 flex-col gap-3` (12px giữa các khối,
giống trang hiện tại và `app-frame.md`). Mỗi khối mang `data-slot` để luồng FE ghép và để QA đo.

| # | Khối | `data-slot` | Thành phần | Sở hữu |
|---|---|---|---|---|
| 1 | Bộ chọn ngày, cũng là `h1` | `date-stepper` | `IconButton` hoặc `Link` tô như `IconButton` ×2, `h1` | `fe-rings` |
| 2 | Hàng đồng bộ | `sync` | `TodaySync` → `SyncButton` (đã có) | có sẵn |
| 3 | Bốn vòng: Giấc ngủ, Hồi phục, Năng lượng, Strain | `score-row` | `ScoreRing size="sm"` ×2 (Hồi phục, Strain) bọc `Link`; `GarminSleepRing size="sm"` (Sleep Score Garmin) và `EnergyRing size="sm"` (Body Battery Garmin) không phải liên kết | `fe-rings` |
| 4 | Thẻ khuyến nghị theo khung giờ khi có `advice`; thẻ cũ khi `advice` vắng hoặc `null` (mục 11) | `advice` / `recommendation` | [`advice-card.md`](advice-card.md); thẻ cũ: `Card` + `RecoveryBadge` / `Badge` | `fe-cards` |
| 4a | Thẻ Năng lượng (Kinetiq, mục 10) | `energy` | `Link` tô `cardVariants({ interactive: true })` + vòng `sm` | `fe-stress-energy` |
| 5 | Chỉ số chính, lưới hai cột chín ô | `metrics` | `SectionHeader` + `MetricTile` ×9 | `fe-cards` |
| 6 | Hoạt động trong ngày | `activities` | `SectionHeader` + `ListGroup` + `ListRow` | `fe-cards` |
| 7 | Nút **Ghi nhật ký** | `journal` | `Link` tô `buttonVariants({ variant: "primary" })` | `fe-cards` |

Banner phụ có điều kiện nằm giữa khối 2 và 3: `PasskeyAdminBanner` (chỉ Admin chưa có passkey) và
`OfflineState layout="banner"` (khi đang xem bản lưu). Hai banner này không thuộc phép tính màn đầu ở
mục 2 vì không xuất hiện với tài khoản thành viên trực tuyến.

```text
402×874                                   y (pt)
 ┌──────────────────────────────────────┐   0
 │ ░░░░░░░ [ Dynamic Island ] ░░░░░░░░░ │      --safe-top 62
 ├──────────────────────────────────────┤  62
 │ Kinetiq                              │      header h-header 52
 ├──────────────────────────────────────┤ 114   main pt-2 = 8
 │ [‹]       Hôm nay, 11/12        [›]  │ 122   (1) h1 + 2 nút 44×44
 │ Cập nhật lúc 06:58  [⟳ Đồng bộ ngay] │ 178   (2) cao 44
 │ ( 84 )   ( 62 )   ( 84 )   (0,0)     │ 234   (3) bốn vòng sm 80
 │ Hồi phục Giấc ngủ Strain Năng lượng  │
 │ ✓Hồi phục tốt ✓Tối ưu ▂▄ Vừa  ✓Ổn    │       cột 86,5×154 (đo ở hôm nay)
 │ ┌──────────────────────────────────┐ │ 400   (4) thẻ khuyến nghị
 │ │ Khuyến nghị hôm nay [✓Hồi phục tốt]│ │
 │ │ Hồi phục tốt: được tập chất lượng│ │
 │ │ [T] Chạy bộ vùng 4–5 hoặc tập    │ │
 │ │      sức mạnh nặng.              │ │
 │ │      Strain mục tiêu 13,5–16,5   │ │ 556   đáy dòng đầu
 │ │ [N] Nên đi ngủ lúc 22:45 …      │ │
 │ … cuộn: dòng còn lại, Chỉ số chính,  │
 │    Hoạt động trong ngày, Ghi nhật ký │
 ├──────────────────────────────────────┤ 776
 │ Hôm nay  Chỉ số  Trợ lý  Nhật ký  Tôi│      thanh đáy h-tabbar 64
 ├──────────────────────────────────────┤ 840
 │              ▬▬▬▬▬▬▬                 │      --safe-bottom 34
 └──────────────────────────────────────┘ 874
```

## 2. Chiều cao và phép tính màn đầu

### 2.1 Số đo từng phần, lấy từ code

| Phần | Cao | Nguồn |
|---|---|---|
| Safe-area trên | 62 (402×874), 59 (430×932) | `--safe-top` = `env(safe-area-inset-top)`, `tokens.css`; giá trị máy theo `app-frame.md` |
| Đầu trang | 52 | `layout.tsx` `<header … pt-(--safe-top)>` + `h-header` (`--spacing-header: 3.25rem`) |
| Đệm trên vùng nội dung | 8 | `app-main.tsx` `pt-2` |
| Khoảng giữa khối | 12 | `gap-3` của section màn |
| (1) Bộ chọn ngày | 44 | `IconButton` `size-touch` (44), `icon-button.tsx`; `h1` `text-headline` dòng 24 nằm giữa |
| (2) Hàng đồng bộ | 44 | `sync-button.tsx`: `Button size="sm"` = `h-touch` (`button-variants.ts`); cột trái 1–2 dòng `text-caption` 16 ≤ 44 |
| (3) Vòng `sm` | 80 | `score-ring.tsx` `SIZE.sm.box = "size-20"` (20 × 4px); `garmin-sleep-ring.tsx`, `energy-ring.tsx` cùng cỡ |
| (3) Hàng bốn vòng | 146 (mọi ngày) | Đo ở 402×874 sau khi bỏ chip, dòng trạng thái phụ và dòng nguồn Garmin; dưới mỗi vòng chỉ còn tên, nhãn dải và dòng nguồn Garmin, nên hàng không còn cao hơn theo Tạm tính, Đang học hay độ tin cậy thấp. Xem mục 2.2 và [`energy-ring.md`](energy-ring.md) mục 3 |
| (4) Đệm thẻ | 16 | `cardVariants` `p-4`; con cách nhau `gap-3` 12 |
| (4) Hàng đầu thẻ | 24 | `RecoveryBadge size="sm"` `h-6` (`badge.tsx`); `h2` `text-footnote` dòng 18 |
| (4) Headline | 24 | `text-headline` dòng 24, **một dòng** (giới hạn ở mục 3.3) |
| (4) Dòng đầu `items` | 68 | Chữ `text-body` 2 dòng 48 + `gap-0.5` 2 + dòng Strain mục tiêu `text-footnote` 18 |
| (4) Khối cảnh báo §9 | 80 + 12 | `py-3` 24 + tiêu đề `text-footnote` 18 + `gap-0.5` 2 + mô tả 2 dòng 36; cách hàng đầu thẻ 12 |
| Thanh đáy | 64 + 34 | `bottom-nav.tsx` `h-tabbar` + `pb-(--safe-bottom)` |

### 2.2 Phép tính ở 402×874

Giới hạn màn đầu là đỉnh thanh đáy: 874 − 34 − 64 = **776**. Vùng nội dung bắt đầu ở 62 + 52 + 8 = **122**.
Mốc cần nằm trên 776 là **đáy dòng đầu tiên của `items`** (gồm dòng Strain mục tiêu nếu có).

| Bước | Đủ, xanh (cũng là ca Tạm tính) | Đang học | Xấu nhất: Tạm tính, Strain hai cờ chất lượng, ba cảnh báo §9 |
|---|---|---|---|
| Đỉnh vùng nội dung | 122 | 122 | 122 |
| + bộ chọn ngày 44 + 12 | 178 | 178 | 178 |
| + hàng đồng bộ 44 + 12 | 234 | 234 | 234 |
| + hàng bốn vòng | 146 → 380 (đo) | 146 → 380 (đo) | 146 → 380 (đo) |
| + 12 (đỉnh thẻ) | 392 (đo) | 392 (đo) | 392 (đo) |
| + đệm thẻ 16 | 408 | 408 | 408 |
| + khối cảnh báo §9 + 12 | — | — | 158 + 12 → 578 (tính từ số đo cũ trừ 8) |
| + hàng đầu thẻ (badge) 24 + 12 | 444 | 444 | 614 |
| + headline 24 + 12 | 480 | 480 | 650 |
| + đoạn giải thích + dòng đầu `items` | 68 → **548** (đo) | 48 + 48 → **576** (tính) | 44 → **694** (tính) |
| Còn trống tới 776 | 228 | 200 | 82 |

Ca Đủ đo ngày 13/12/2026 ở 402×874 trên bản sao dữ liệu thật (11/12: đáy dòng đầu 548; 09/10, dải đỏ: 524; 430×932: 521; số đo ở `plans/261213-1031-today-layout-and-recommendations/evidence/measurements.json`), hai ca còn lại trừ 8 so với số đo ở lần trước khi bỏ dòng nguồn; ngày dùng và cách dựng ca xấu nhất ở
[`energy-ring.md`](energy-ring.md) mục 3. Ghi chú từng cột:

- **Hàng bốn vòng** luôn cao 146: dưới vòng chỉ còn tên vòng và nhãn dải (nhãn dài như "Hồi phục vừa" xuống hai dòng).
  Chip `Tạm tính`, `Đang học cơ thể bạn (5/14 ngày)`, `Độ tin cậy thấp` và dòng lý do đã bỏ khỏi bốn
  vòng (quyết định 13/12/2026, xem [`score-states.md`](score-states.md)), nên các ca Tạm tính, Đang học
  và xấu nhất không còn làm hàng cao thêm 20, 44 và 72 như trước.
- **Tạm tính** (30/09): trùng ca Đủ về chiều cao.
- **Đang học** (24/09): Hồi phục hiện `—` không kèm chip; thẻ vẫn có đoạn giải thích hai dòng (36 + 12) rồi
  dòng đầu `items` hai dòng chữ (48), nên dòng đầu kết thúc ở 584 chứ không theo phép tính 68 của ca Đủ.
- **Xấu nhất** (28/09): khối cảnh báo §9 giữ nguyên, cao 158 vì ba mã cảnh báo cho một tiêu đề cộng hai
  dòng mô tả bổ sung. Dòng đầu `items` là "Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn" (một dòng chữ) và dòng
  Strain tối đa nên 44. Dòng đầu kết thúc ở 702, dư 73px so với đỉnh thanh đáy 775 (trước khi bỏ dòng
  trạng thái phụ chỉ dư 1px).

Cả ba ca nằm trọn trên thanh đáy ở 402×874.

### 2.3 Phép tính ở 430×932

Giới hạn: 932 − 34 − 64 = **834**; vùng nội dung bắt đầu ở 59 + 52 + 8 = **119**. Bề rộng nội dung
398 (cột vòng khoảng 93, lòng thẻ 366) nên không khối nào cao hơn ở 402. Đã đo: ca Đủ kết thúc ở 553,
còn 281; ca xấu nhất kết thúc ở 663, còn 171.

### 2.4 Điều kiện để phép tính đúng

- Bốn vòng **không** bọc trong `Card` (đặt thẳng trên nền `bg`, như `score-states.md` mô tả). Bọc thẻ tốn
  thêm 32.
- `h1` nằm trong hàng bộ chọn ngày, không có dòng tiêu đề `text-title-2` "Hôm nay" riêng (trang hiện tại
  có, cao 32 + 12; bỏ đi khi dựng màn mới).
- Headline một dòng, dòng `items` tối đa hai dòng ở 402 (mục 3.3).
- Thẻ Năng lượng (Kinetiq) đứng **sau** thẻ khuyến nghị, nên không đổi phép tính ở mục 2.2, 2.3 (lý do và vị
  trí ở mục 10.1).
- Ngoại lệ có chủ ý: khối lỗi đồng bộ ("Chưa đồng bộ được"), banner passkey của Admin, banner ngoại tuyến
  được phép đẩy thẻ khuyến nghị xuống dưới màn đầu, vì chúng là thông tin ưu tiên hơn.
- Playwright Chromium luôn trả `env(safe-area-inset-*) = 0`. Khi đo màn đầu, QA chèn
  `:root { --safe-top: 62px; --safe-bottom: 34px }` (402×874) hoặc `59px` / `34px` (430×932) để mô phỏng
  máy thật (xem kịch bản manual test).

## 3. Thẻ khuyến nghị

### 3.1 Giải phẫu

```text
┌ Card (bg-surface, rounded-lg, p-4, gap-3) ───────────────────────┐
│ ┌ Khối cảnh báo §9 (chỉ khi có) ─────────────────────────────┐   │ data-part="alert"
│ │ [!] Lưu ý: HRV thấp 3 ngày liền                            │   │
│ │     58 → 52 → 49 ms, dưới nền 61 ms của bạn.               │   │
│ └────────────────────────────────────────────────────────────┘   │
│ Khuyến nghị hôm nay                         [⊖ Hồi phục vừa]     │ data-part="header" (h2 + badge)
│ HRV thấp 3 ngày: ưu tiên giãn cơ                                 │ data-part="headline"
│ [T] Vùng 2 trong 30–45 phút, không tập cường độ cao.           │ data-part="item" kind=training
│      Strain mục tiêu 8,0–11,0                                    │   dòng Strain mục tiêu
│ [H] Giãn cơ 15 phút trong ngày.                                 │ kind=recovery
│ [N] Nên đi ngủ lúc 22:30 để đủ 7g50p.                           │ kind=sleep
│ [D] Uống khoảng 2.550 ml nước                                    │ kind=nutrition
│      19:30                                                       │
└──────────────────────────────────────────────────────────────────┘
```

Trong sơ đồ, `[T]`, `[H]`, `[N]`, `[D]` là ô biểu tượng của `training`, `recovery`, `sleep`,
`nutrition` (mục 3.3); `[!]` là biểu tượng khối cảnh báo.

| Phần | Lớp và thành phần | Nội dung |
|---|---|---|
| Vỏ | `<section aria-labelledby="khuyen-nghi-tieu-de">` bọc `Card` (mặc định `bg-surface`) | Thẻ không bấm được |
| Khối cảnh báo | `div` `flex items-start gap-3 rounded-md border px-3.5 py-3`, cùng cấu trúc với `AuthNotice` (không dùng thẳng `AuthNotice` vì đó là thành phần đăng nhập và mang `role`) | Mục 3.4 |
| Hàng đầu | `CardHeader` (`flex items-start justify-between gap-3`) | Trái: `h2 id="khuyen-nghi-tieu-de"` `text-footnote font-semibold text-text-muted`. Phải: badge (mục 3.2) |
| Headline | `p` `text-headline text-text` | `recommendation.headline` |
| Danh sách | `ul` `flex flex-col gap-3` | Mỗi `recommendation.items[i]` một `li`, giữ đúng thứ tự API (§10.1) |
| Dòng | `li` `flex items-start gap-3`; ô biểu tượng `size-8 rounded-sm bg-surface-raised text-text-muted`, biểu tượng `size-5`, `aria-hidden`; chữ `text-body text-text` xuống dòng tự do, không cắt | `item.text`; trước chữ có `sr-only` tên nhóm (mục 7) |
| Strain mục tiêu | `p` `font-numeric text-footnote text-strain tabular-nums` ngay dưới chữ của dòng `training` (`gap-0.5`) | Mục 3.3 |

Nhãn `h2` theo ngày đang xem: `Khuyến nghị hôm nay`, `Khuyến nghị hôm qua`, `Khuyến nghị ngày 09/12`.

### 3.2 Badge

| Tình huống | Badge | Ví dụ |
|---|---|---|
| Có điểm Hồi phục | `RecoveryBadge size="sm"` theo dải của `scores.recovery.value` đã làm tròn (`scoreBand`) | `✓ Hồi phục tốt`, `⊖ Hồi phục vừa`, `▲ Cần nghỉ ngơi` |
| Đang học nền | `Badge tone="neutral" size="sm" icon={<CalendarClock />}` | `Đang học 5/14 ngày` |
| Không tính được Hồi phục | `Badge tone="neutral" size="sm" icon={<CircleSlash />}` | `Chưa có Hồi phục` |

Badge lấy dải từ điểm (giống vòng Hồi phục) để thẻ và vòng không bao giờ lệch nhau.

### 3.3 Nội dung và giới hạn độ dài

| Trường | Hiển thị | Giới hạn để giữ phép tính màn đầu |
|---|---|---|
| `headline` | Nguyên văn | Tối đa 36 ký tự (một dòng `text-headline` trong 338px). Ví dụ `Hồi phục vừa: tập nhẹ vùng 2` (28) |
| `items[].text` | Nguyên văn | Tối đa 70 ký tự cho dòng đầu (hai dòng `text-body` trong 294px). Dòng sau không giới hạn cứng nhưng nên dưới 90 |
| dòng mục tiêu phút cường độ (`kind: "training"`, sau dòng tập luyện chính) | Nguyên văn, ví dụ `Còn thiếu 156 phút cường độ để đạt 300 phút tuần này: thêm 3 buổi vùng 2 × 55 phút` (luật ở spec §10.5; dải đỏ, ốm, cảnh báo: `…; hôm nay chưa nên bù cường độ`; đã đạt thì không có dòng) | Dòng sau nên dưới 90 ký tự; câu dài hơn xuống ba dòng ở 402 (ảnh `hoi-phuc-thap-09-10`) |
| `targetStrain = { min, max }` | `Strain mục tiêu 13,5–16,5` (`formatRange(min, max, undefined, { fractionDigits: 1 })`) | — |
| `targetStrain = { min: null, max }` | `Strain tối đa 10,0` | — |
| `targetStrain = null` hoặc không có dòng `training` | Không hiện dòng Strain mục tiêu | — |

Giới hạn ký tự là ràng buộc cho mẫu câu trong `packages/scoring/src/recommend/copy.ts` (luồng
`be-recommend`); giao diện không cắt chữ, nên câu dài hơn chỉ làm thẻ cao hơn.

Biểu tượng theo `kind` (bộ `lucide-react`, bộ biểu tượng duy nhất của app):

| `kind` | Biểu tượng | Tên đọc (`sr-only`) | Ví dụ chữ |
|---|---|---|---|
| `training` | `Dumbbell` | `Tập luyện:` | `Chạy bộ vùng 4–5 hoặc tập sức mạnh nặng.` |
| `recovery` | `BatteryCharging` | `Hồi phục:` | `Giãn cơ 15 phút trong ngày.` |
| `sleep` | `BedDouble` | `Giấc ngủ:` | `Nên đi ngủ lúc 22:45 để đủ 7g50p.` |
| `nutrition` | `Utensils` | `Dinh dưỡng:` | `Uống khoảng 2.550 ml nước` |

Không dùng `Activity` (đã là biểu tượng tab Chỉ số), `House`, `NotebookPen` (tab Nhật ký) hay biểu tượng
dải điểm (`CircleCheck`, `CircleMinus`, `TriangleAlert`) cho dòng để tránh trùng nghĩa. Bốn biểu tượng
trên chưa được import ở đâu trong `apps/web`; luồng FE xác nhận chúng có trong `lucide-react` 1.83.0
trước khi dùng (đều là biểu tượng lâu năm của lucide).

### 3.4 Khối cảnh báo §9

Trong E4 chỉ có bốn mã: dấu hiệu ốm cùng ngày, `hrv_low_streak`, `rhr_high_streak`, `resp_high`.
**Không** có câu "nên đi khám". Hợp đồng `Recommendation` không có trường lời cảnh báo riêng, nên giao
diện dựng câu từ `recommendation.facts` (mã cảnh báo và chuỗi số) bằng mẫu cố định dưới đây, đặt cạnh
component (`recommendation-card.tsx`).

| Mã | Mức | Nền, viền, biểu tượng | Tiêu đề | Mô tả (ví dụ) |
|---|---|---|---|---|
| dấu hiệu ốm | Cảnh báo | `bg-recovery-low-soft border-danger`, `TriangleAlert` `text-danger` | `Cảnh báo: có dấu hiệu sắp ốm` | `HRV thấp và nhịp tim nghỉ cao cùng sáng nay. Hôm nay nên nghỉ.` |
| `hrv_low_streak` | Lưu ý | `bg-recovery-fair-soft border-recovery-fair`, `CircleAlert` `text-recovery-fair` | `Lưu ý: HRV thấp 3 ngày liền` | `58 → 52 → 49 ms, dưới nền 61 ms của bạn.` |
| `rhr_high_streak` | Lưu ý | như trên | `Lưu ý: nhịp tim nghỉ cao 3 ngày liền` | `57 → 58 → 60 bpm, nền 52 bpm.` |
| `resp_high` | Lưu ý | như trên | `Lưu ý: nhịp thở khi ngủ cao 2 đêm liền` | `16,9 → 17,2 lần/phút, nền 15,1.` |

- Chữ tiêu đề và mô tả `text-footnote text-text` (`font-semibold` cho tiêu đề): `text` trên
  `recovery-low-soft` 15,32:1, trên `recovery-fair-soft` 14,09:1; biểu tượng `danger` trên
  `recovery-low-soft` 6,01:1, `recovery-fair` trên `recovery-fair-soft` 9,28:1.
- Chữ "Cảnh báo" và "Lưu ý" đứng đầu tiêu đề cùng hai biểu tượng khác hình, nên mức không chỉ dựa vào
  màu.
- Nhiều cảnh báo cùng lúc: **một** khối, tiêu đề của mã ưu tiên cao nhất (ốm → HRV → nhịp nghỉ → nhịp
  thở), mỗi mã còn lại thêm một dòng mô tả bắt đầu bằng tên của nó ("Nhịp tim nghỉ: 57 → 58 → 60 bpm.").
- Khối không có `role="alert"`: nó là nội dung lúc mở màn, không phải sự kiện vừa xảy ra; trình đọc đọc
  nó đầu tiên trong thẻ theo thứ tự tài liệu.
- Chuỗi số dùng `→` có khoảng trắng hai bên, đơn vị một lần ở cuối; trình đọc nhận bản `sr-only`
  "58, rồi 52, rồi 49 mi-li-giây" (mục 7).

## 4. Trạng thái

Thứ tự chọn theo `design-guidelines.md` §5: ngoại tuyến (banner, vẫn hiện bản lưu) → đang tải lần đầu
→ lỗi → dữ liệu. Bộ chọn ngày luôn hiện ở mọi trạng thái để người dùng đổi ngày được.

| Trạng thái | Khi nào (API) | Bốn vòng | Thẻ khuyến nghị | Ô chỉ số | Hoạt động |
|---|---|---|---|---|---|
| Đầy đủ | `calibration.stage = "full"`, `recommendation.status = "ready"` | Số, nhãn dải | Badge dải, headline, 3–4 dòng | Số + `+4 ms so với nền` | Danh sách |
| Tạm tính | `stage = "provisional"` (9/14) | Như đầy đủ: không chip `Tạm tính` (đã bỏ khỏi bốn vòng) | Như đầy đủ | Như đầy đủ, không chip | Danh sách |
| Đang học | `stage = "learning"` (5/14) | Hồi phục: `—`, không cung, không chip; Giấc ngủ (Garmin), Strain có điểm | Badge `Đang học 5/14 ngày`, headline `Chưa đủ dữ liệu để gợi ý`, mô tả `Kinetiq cần 14 đêm có HRV để biết nền của bạn, còn 9 đêm nữa. Trong lúc chờ, cứ tập và ngủ như thường.` rồi các dòng `items` nếu luật vẫn chạy (ngủ, dinh dưỡng) | `MetricTile` `state = learning`: số đo nếu có, thanh tiến độ 5/14 thay dòng so với nền | Danh sách |
| `insufficient_data` ngoài giai đoạn học | `status = "insufficient_data"`, Hồi phục `value = null` có cờ `missing_hrv` | Hồi phục `—`, không nêu lý do (lý do nằm ở thẻ khuyến nghị và màn giải thích điểm) | Badge `Chưa có Hồi phục`, headline `Chưa đủ dữ liệu để gợi ý`, mô tả `Đêm qua thiếu HRV nên chưa tính được Hồi phục. Đeo đồng hồ khi ngủ để có gợi ý sáng mai.` rồi `items` nếu có | Ô HRV `—` (đọc "Chưa có dữ liệu") | Danh sách |
| Có cảnh báo | `facts` có mã §9 đang bật | Như trạng thái hiệu chỉnh tương ứng | Khối cảnh báo trên đầu thẻ (mục 3.4) | Như đầy đủ | Danh sách |
| Ngày cũ | `?ngay=` khác hôm nay | Điểm của ngày đó | `h2` `Khuyến nghị hôm qua` / `Khuyến nghị ngày 09/12`; nội dung là khuyến nghị tính lại cho ngày đó | Số của ngày đó | Hoạt động của ngày đó |
| Không có hoạt động | `activities = []` | — | — | — | Một `ListRow` tĩnh, biểu tượng `Watch`: tiêu đề `Chưa có hoạt động`; mô tả hôm nay `Buổi tập từ Garmin sẽ hiện ở đây sau lần đồng bộ tới.`, ngày cũ `Ngày này không có buổi tập nào.` |
| Lỗi | `GET /api/today` lỗi mạng, 5xx | Không hiện | Không hiện | Không hiện | Không hiện; thay toàn bộ khối 3–7 bằng `ErrorState layout="section"`: `Không tải được dữ liệu`, mô tả `error.userMessage` hoặc mặc định, nút `Thử lại` (`router.refresh()`). Bộ chọn ngày và hàng đồng bộ vẫn hiện |
| Đang tải | Lần đầu mở hoặc đổi ngày (`loading.tsx`) | Khung xương | Khung xương | Khung xương | Khung xương (mục 4.1) |

Ngày tương lai hoặc `?ngay=` sai dạng không có trạng thái riêng: trang chuyển hướng về `/` trước khi gọi
API (API cũng trả 400 tiếng Việt nếu bị gọi thẳng).

### 4.1 Khung xương

`LoadingState` có `children` (`role="status"`, `aria-busy="true"`, chữ ẩn `Đang tải dữ liệu hôm nay…`
hoặc `Đang tải dữ liệu ngày 09/12…`). Khung giữ đúng chiều cao thật để màn không nhảy khi dữ liệu về:

| Khối | Khung |
|---|---|
| Bộ chọn ngày | Hàng 44: `Skeleton shape="title"` `w-36` căn giữa (hai nút thật vẫn hiện nếu `loading.tsx` biết ngày; không biết thì cũng là khung) |
| Hàng đồng bộ | `Skeleton` `w-32` bên trái, `Skeleton` `h-11 w-44 rounded-sm` bên phải |
| Bốn vòng | Mỗi cột: `Skeleton shape="circle" className="size-20"`, dưới là hai `Skeleton` `h-4` (tên vòng `w-14`, nhãn dải `w-10`) |
| Thẻ khuyến nghị | `Skeleton shape="block"` `h-40` |
| Chỉ số | Lưới hai cột chín `Skeleton shape="block"` (`h-24`), ô thứ bảy `col-span-2` |
| Hoạt động | `Skeleton shape="block"` `h-28` |

Giảm chuyển động: `animate-skeleton` tự tắt, khối đứng yên màu `surface-raised`.

## 5. Bộ chọn ngày

```text
┌───────────────────────── 370 ─────────────────────────┐
│ [‹ 44×44]         Hôm nay, 11/12          [› 44×44]  │  h = 44
└───────────────────────────────────────────────────────┘
```

| Ngày đang xem (giờ `Asia/Ho_Chi_Minh`, hôm nay 11/12/2026) | Nhãn `h1` | URL |
|---|---|---|
| Hôm nay | `Hôm nay, 11/12` | `/` |
| Hôm qua | `Hôm qua, 10/12` | `/?ngay=2026-12-10` |
| Cũ hơn, cùng năm | `Thứ Tư, 09/12` (`formatWeekday`, rồi `dd/mm`) | `/?ngay=2026-12-09` |
| Năm khác | `Thứ Tư, 31/12/2025` | `/?ngay=2025-12-31` |

Lưu ý lịch: 11/12/2026 là **Thứ Sáu**, nên 09/12/2026 là Thứ Tư và 08/12/2026 là Thứ Ba. Ví dụ
"Thứ Ba, 09/12" trong phase 1 chỉ minh hoạ dạng nhãn; test case và ảnh phải dùng thứ đúng theo lịch.

- Bố cục: `flex items-center justify-between`; `h1` `text-headline text-text text-center min-w-0 flex-1`
  nằm giữa hai nút; nhãn dài nhất (`Chủ Nhật, 31/12/2025`, khoảng 170px) vừa 282px ở giữa.
- `‹`: `Link` tô `IconButton` `ghost` (vùng chạm 44×44, `ChevronLeft`), luôn bật, tới ngày trước.
- `›`: tới ngày sau; ngày sau là hôm nay thì URL `/`. **Ở hôm nay nút tắt**: `button disabled`,
  biểu tượng `text-subtle` (6,79:1 trên `bg`), không nằm trong thứ tự Tab, vẫn giữ chỗ 44×44 để nhãn
  không lệch.
- Đổi ngày là điều hướng thật (`push`), nên nút Quay lại của trình duyệt trở về ngày trước đó và URL chia
  sẻ được. Trang render ở server theo `?ngay=`.
- Về hôm nay: bấm `›` liên tục, hoặc bấm tab **Hôm nay** của thanh đáy (liên kết `/`). Không thêm nút
  "Về hôm nay" để giữ phép tính màn đầu.
- E4 không đặt giới hạn lùi; ngày trước khi có dữ liệu hiện trạng thái Đang học hoặc điểm `—`.
- Không vuốt ngang để đổi ngày (tránh xung đột với cử chỉ quay lại của iOS).

## 6. Ô chỉ số và dòng hoạt động

### 6.1 Chỉ số chính (lưới hai cột, chín ô)

`SectionHeader title="Chỉ số chính"` rồi `grid grid-cols-2 gap-3`, mỗi ô `MetricTile` có
`href="/chi-so"`. Thứ tự theo `METRIC_TILE_KEYS`.

| `key` | `label` | `value` | `unit` | `delta` | Ví dụ hiển thị |
|---|---|---|---|---|---|
| `hrv_night` | `HRV đêm` | `formatNumber(58)` | `ms` | `formatDelta(4, "ms")` + ` so với nền` | `58 ms` · `+4 ms so với nền` |
| `resting_hr` | `Nhịp tim nghỉ` | `formatNumber(52)` | `bpm` | `formatDelta(-3, "bpm")` + ` so với nền` | `52 bpm` · `−3 bpm so với nền` |
| `sleep_duration` | `Thời lượng ngủ` | `formatDuration(432)` | (không) | thời lượng có dấu: `+12p`, `−1g05p` + ` so với nền` | `7g12p` · `+12p so với nền` |
| `steps` | `Số bước` | `formatNumber(8432)` | `bước` | `formatDelta(1204, "bước")` + ` so với nền` | `8.432 bước` · `+1.204 bước so với nền` |
| `stress` | `Căng thẳng` | `formatNumber(39)` (stress trung bình ngày tự tính, 0–100) | (không) | không so với nền; dòng phụ là nhãn dải `band` | `39` · `Căng thẳng` |
| `calories` | `Calo` | `formatNumber(2410)` (tổng) | `kcal` | không so với nền; dòng phụ là calo vận động | `2.410 kcal` · `Vận động 640 kcal` |
| `heart_rate` | `Nhịp tim trong ngày` | `formatRange(min, max)` (`value` = thấp nhất, `secondaryValue` = cao nhất) | `bpm` | không | `49–75 bpm` |
| `vo2max` | `VO2 max` | `formatNumber(53.1, 1)` (số gần nhất không muộn hơn ngày xem) | `ml/kg/ph` | không so với nền; dòng phụ `Cập nhật dd/mm` khi ngày đo khác ngày xem (`asOfDate`) | `53,1 ml/kg/ph` · `Cập nhật 08/12` |
| `fitness_age` | `Tuổi thể lực` | `formatNumber(34)` (làm tròn số nguyên) | `tuổi` | không so với nền; dòng phụ `Tuổi thật 39` (`secondaryValue`), thêm ` · cập nhật dd/mm` khi ngày Garmin tính khác ngày xem | `34 tuổi` · `Tuổi thật 39` |

- **Chín ô, chỉ ô Nhịp tim trong ngày trải hai cột** (`col-span-2`, đứng ở vị trí thứ bảy nên nếu không trải sẽ để
  chỗ trống): hàng 1 HRV đêm, Nhịp tim nghỉ; hàng 2 Thời lượng ngủ, Số bước; hàng 3 Căng thẳng, Calo; hàng 4 Nhịp
  tim trong ngày (370 px ở 402, 398 px ở 430); hàng 5 VO2 max, Tuổi thể lực. Ô đôi rộng 179 px ở 402 và 193 px ở 430;
  đo không cuộn ngang ở cả hai cỡ (`scrollWidth` bằng `clientWidth` ở mọi ô).
- Ba ô đo trong ngày là số đo thẳng của Garmin trong ngày nên **không so với nền** (calo của ngày đang diễn ra mới có một
  phần, nên so với ngày đủ sẽ lệch; khoảng nhịp tim không có nền đơn giản) và luôn ở trạng thái `full`, kể cả khi
  nền đang học. Ô Căng thẳng đọc Căng thẳng
  tự tính (`derived_days`, `StressDay.avg`) của đúng ngày xem, cùng nguồn với màn `/chi-so/stress`; dòng phụ là dải
  `rest` Nghỉ, `low` Thấp, `medium` Vừa, `high` Cao (`StressBand`); ngày chưa có dòng thì `—` và không có dòng phụ.
- **VO2 max và Tuổi thể lực** là số Garmin tính lại thưa (VO2 max khoảng vài lần mỗi tháng; tuổi thể lực theo ngày
  đồng bộ) nên lấy **số gần nhất không muộn hơn ngày xem**, không giới hạn độ cũ, và ghi ngày của số đó khi khác
  ngày xem. Không có số nào trước ngày xem thì `—` kèm chữ ẩn. Cả hai luôn ở trạng thái `full`, không có chênh
  lệch (Kinetiq không bịa delta). VO2 max hiện `vo2MaxPreciseValue` một chữ số thập phân, thiếu thì số nguyên của
  Garmin. Bằng chứng: `plans/261213-1031-today-layout-and-recommendations/evidence/vo2-*.png`.
- Dấu trừ là `−` (U+2212, `MINUS_SIGN`), không phải gạch nối.
- `deltaFromBaseline = null` thì không có dòng so với nền. `value = null` thì `—` kèm chữ ẩn
  `Chưa có dữ liệu`.
- Trạng thái ô: `learning` khi `calibration.stage = "learning"`, còn lại `full` (mục 4).
- Đơn vị nhịp tim là `bpm` như trang hiện tại; `score-states.md` có ví dụ `nhịp/phút` cũ, màn này theo
  `bpm` cho ngắn trong ô 179px.

### 6.2 Hoạt động trong ngày

`SectionHeader title="Hoạt động trong ngày"` rồi `ListGroup label="Hoạt động trong ngày"`, mỗi buổi một
`ListRow` tĩnh (không có màn chi tiết buổi tập ở E4), sắp theo `startAt`.

| Phần `ListRow` | Nội dung | Ví dụ |
|---|---|---|
| `icon` | Theo `type` (bảng dưới) | `Footprints` |
| `title` | `name` nếu có, không thì `activityTypeLabel(type)` (`lib/scores/explain.ts`) | `Chạy bộ` |
| `description` | [loại nếu `name` có] · `formatTime(startAt)` · `formatDuration(durationMin)` | `06:10 · 45p`; có tên: `Chạy bộ · 06:10 · 45p` |
| `value` | `formatNumber(strain, { fractionDigits: 1 })`, lớp `text-strain` | `11,4` |
| `trailing` | `span text-caption text-text-muted` `Strain` | `Strain` |

Đọc liền một dòng: **Chạy bộ · 06:10 · 45p · Strain 11,4**. Buổi thứ hai ví dụ: **Đi bộ · 18:30 · 32p ·
Strain 4,2**. `strain = null` (ngày chưa có điểm Strain) thì `value` là `—` màu `text-subtle`.

| `type` | Biểu tượng |
|---|---|
| `running`, `trail_running`, `treadmill_running`, `walking` | `Footprints` |
| `hiking` | `Mountain` |
| `cycling`, `indoor_cycling` | `Bike` |
| `swimming`, `lap_swimming` | `Waves` |
| `strength_training` | `Dumbbell` |
| `yoga` | `PersonStanding` |
| loại khác | `Timer` |

Biểu tượng chỉ trang trí (`aria-hidden`); tên loại luôn có bằng chữ.

### 6.3 Nút Ghi nhật ký

`Link href="/nhat-ky"` tô `buttonVariants({ variant: "primary" })` (cao 48), `w-full`, biểu tượng
`NotebookPen`, chữ `Ghi nhật ký`. Khối cuối màn; `main` đã có `pb-[calc(var(--tabbar-total)+1rem)]`
nên nút không bị thanh đáy che khi cuộn hết. Biểu mẫu thuộc E6; trang `/nhat-ky` hiện còn trống.

## 7. Trình đọc màn hình

| Phần tử | Vai trò, tên đọc |
|---|---|
| Màn | `section aria-labelledby` trỏ vào `h1`; đúng một `h1` |
| `h1` | Nhãn nhìn thấy: "Hôm nay, 11/12" |
| `‹` | `aria-label="Xem ngày trước, Thứ Năm 10/12"` |
| `›` | `aria-label="Xem ngày sau, Thứ Sáu 11/12"`; ở hôm nay: nút tắt `aria-label="Không có ngày sau hôm nay"` |
| Hàng bốn vòng | `section` có `h2 sr-only` "Điểm trong ngày" |
| Mỗi vòng | `Link href={scoreExplainHref(date, kind)}` bọc `ScoreRing` (`role="img"`, `aria-label` từ `describeScore`) + `span sr-only` "Xem giải thích." |
| Thẻ khuyến nghị | `section aria-labelledby="khuyen-nghi-tieu-de"`; danh sách dòng là `ul` |
| Dòng khuyến nghị | `sr-only` tên nhóm rồi chữ: "Tập luyện: Chạy bộ vùng 4–5 hoặc tập sức mạnh nặng." |
| Strain mục tiêu | Chữ nhìn thấy `aria-hidden`, kèm `sr-only` "Strain mục tiêu từ 13,5 đến 16,5." hoặc "Strain tối đa 10,0." |
| Chuỗi cảnh báo | Chữ nhìn thấy `aria-hidden`, kèm `sr-only` "HRV 3 ngày gần nhất: 58, rồi 52, rồi 49 mi-li-giây, dưới nền 61." |
| Dòng hoạt động | Phần nhìn thấy `aria-hidden`, một câu `sr-only`: "Chạy bộ, bắt đầu 06:10, 45 phút, Strain 11,4." |

Lời đọc bốn vòng. Chỉ Hồi phục và Strain là liên kết (thêm câu cuối "Xem giải thích."); lời đọc không còn
nhắc nền tạm tính, đang học hay độ tin cậy thấp:

| Vòng | Câu đọc |
|---|---|
| Hồi phục | "Hồi phục 72%, hồi phục tốt. Xem giải thích." |
| Giấc ngủ (không phải liên kết) | "Giấc ngủ 84 phần trăm, mức Tốt, Garmin" (`garminSleepAriaLabel`) |
| Strain | "Strain 12,8 trên 21, mức Vừa. Xem giải thích." |
| Năng lượng (không phải liên kết) | "Năng lượng 84 phần trăm, mức Dồi dào, Garmin lúc 14:02, cao nhất 85, thấp nhất 28" |
| Chưa có số (mọi lý do: đang học, thiếu HRV, không có dòng điểm) | "Hồi phục: chưa có điểm. Xem giải thích." · "Giấc ngủ: chưa có dữ liệu" · "Năng lượng: chưa có dữ liệu" |

Lời đọc thẻ khuyến nghị ở trạng thái có cảnh báo, theo thứ tự tài liệu: "Lưu ý: HRV thấp 3 ngày liền.
HRV 3 ngày gần nhất: 58, rồi 52, rồi 49 mi-li-giây, dưới nền 61. Khuyến nghị hôm nay, tiêu đề cấp 2. Hồi
phục vừa. HRV thấp 3 ngày: ưu tiên giãn cơ. Danh sách 4 mục. Tập luyện: Vùng 2 trong 30–45 phút, không
tập cường độ cao. Strain mục tiêu từ 8,0 đến 11,0. …"

## 8. Màu, vùng chạm, chuyển động

- **Màu không là tín hiệu duy nhất:** vòng điểm có nhãn dải chữ và biểu tượng; badge có chữ và biểu
  tượng; khối cảnh báo có chữ "Cảnh báo"/"Lưu ý" và biểu tượng khác hình; Strain buổi tập có chữ
  "Strain". Màu đỏ, vàng, xanh lá chỉ dùng cho Hồi phục và cảnh báo. Bốn mức Sleep Score Garmin giữ màu tím Giấc ngủ và phân biệt bằng nhãn chữ cùng biểu tượng ([`score-bands.md`](score-bands.md)).
- **Tương phản** (đều có trong `contrast-report.md`): `text` trên `surface` cho headline và dòng;
  `text-muted` trên `surface` cho `h2` thẻ và ô biểu tượng; `strain` trên `surface` 7,23:1 cho Strain mục
  tiêu và Strain buổi tập; chip badge như `badge.tsx` ghi; `text-subtle` trên `bg` 6,79:1 cho nút `›`
  tắt.
- **Vùng chạm:** `‹ ›` 44×44; nút đồng bộ 176×44; vòng Hồi phục và Strain là liên kết cả cột (khoảng 86×154); vòng Giấc ngủ và Năng lượng (nguồn Garmin) không bấm được;
  `MetricTile` cả ô (khoảng 179×98); nút Ghi nhật ký 370×48; mục thanh đáy 80×64. Dòng khuyến nghị và
  dòng hoạt động không bấm được.
- **Không cuộn ngang:** mọi khối `min-w-0`; badge `max-w-full` và `truncate`; chữ dòng và tên buổi tập
  xuống dòng; không có bề rộng cố định lớn hơn 370.
- **Dynamic Island:** đầu trang `sticky` có `pt-(--safe-top)` và nền `bg` đặc, nên nội dung cuộn không
  hiện dưới Island.
- **Chuyển động:** bốn vòng chạy `animate-ring-fill` lệch `--stagger-ring` (120ms) khi mở màn và khi đổi
  ngày (giá trị đổi); `main` có `animate-page-enter`; khung xương nhấp nháy. Thẻ, ô và dòng không có
  chuyển động riêng. Với `prefers-reduced-motion: reduce`: vòng hiện ngay giá trị cuối, khung xương
  đứng yên, chuyển trang chỉ mờ dần 160ms, nút nhấn không thu nhỏ.

## 9. Dữ liệu mẫu dùng cho ảnh và test

Một người dùng, hôm nay Thứ Sáu 11/12/2026, đồng bộ lúc 06:58.

| Trường | Đầy đủ (`todayReadyFixture`) | Có cảnh báo (`todayAlertFixture`) |
|---|---|---|
| Hồi phục, Giấc ngủ (Garmin), Strain | `72` Hồi phục tốt · `84` Tốt · `12,8` Vừa | `52` Hồi phục vừa · `48` Kém · `6,3` Nhẹ |
| headline | `Hồi phục tốt: được tập chất lượng` | `HRV thấp 3 ngày: ưu tiên giãn cơ` |
| Dòng đầu, Strain mục tiêu | `Chạy bộ vùng 4–5 hoặc tập sức mạnh nặng.` · `13,5–16,5` | `Vùng 2 trong 30–45 phút, không tập cường độ cao.` · `8,0–11,0` |
| Giấc ngủ, dinh dưỡng | `Nên đi ngủ lúc 22:45 để đủ 7g50p.` · `Uống khoảng 2.550 ml nước` | `Nên đi ngủ lúc 22:30 để đủ 8g05p.` · `Uống khoảng 2.450 ml nước` |
| Ô chỉ số | `58 ms` (+4) · `52 bpm` (−3) · `7g12p` (+12p) · `8.432 bước` (+1.204) | `49 ms` (−12) · `57 bpm` (+5) · `6g48p` (−12p) · `5.120 bước` |
| Hoạt động | `Chạy bộ · 06:10 · 45p · Strain 11,4`; `Đi bộ · 18:30 · 32p · Strain 4,2` | `Đi bộ · 07:05 · 28p · Strain 3,9` |

Con số chính xác của fixture do phase 0 quyết định; bảng này chỉ là mẫu định dạng. Không dùng số tròn
giả hay lorem ipsum trong trang mẫu.

## 10. Thẻ Năng lượng (Kinetiq)

Thẻ `Năng lượng (Kinetiq)` cho biết mức Năng lượng tự tính hiện tại (Spec §17), lượng nạp và tiêu từ giờ đi ngủ đêm qua, Body Battery của
Garmin để đối chiếu, và giờ của số liệu. Dữ liệu là `TodayResponse.kinetiqEnergy` (`TodayEnergy`: `atWake`, `current`,
`band`, `charged`, `drained`, `calibration`, `vendorBodyBattery`, `updatedAt`) trong
`packages/contracts/src/today.ts`. Phần Năng lượng chi tiết nằm ở
[`metrics-stress-energy.md`](metrics-stress-energy.md) mục 5, 6. Thẻ đứng dưới hàng bốn vòng, nơi vòng thứ tư `Năng lượng` là Body Battery của Garmin (`TodayResponse.energy`,
[`energy-ring.md`](energy-ring.md)); tiêu đề `Năng lượng (Kinetiq)` giúp phân biệt hai số. Chữ theo chốt PO #230: dải
`Dồi dào`, `Ổn`, `Đang cạn`, `Cần nghỉ`, `Đang hiệu chỉnh`, `Cập nhật lúc 14:02`, `Body Battery (Garmin)`.

### 10.1 Vị trí và phép tính màn đầu

Khối **4a**, ngay sau thẻ khuyến nghị và trước **Chỉ số chính** (`gap-3` như mọi khối).

| Phương án | Ca Đủ (402) | Ca xấu nhất (402) | Kết luận |
|---|---|---|---|
| **Sau thẻ khuyến nghị** (chọn) | Ba vòng và đầu thẻ khuyến nghị không đổi: đáy dòng đầu `items` 556 | 768, không đổi | Đạt; đỉnh thẻ Năng lượng ở khoảng 720 (thẻ khuyến nghị đủ bốn dòng cao khoảng 308, 400 → 708, + 12), hàng vòng và tên `Năng lượng (Kinetiq)` lộ trong màn đầu |
| Giữa ba vòng và thẻ khuyến nghị | 556 + 168 + 12 = 736 | 768 + 180 = **948** | Không đạt: ca xấu nhất đẩy đầu thẻ khuyến nghị quá 776; ca Tạm tính (764) chỉ còn 12 |
| Vòng thứ tư trong hàng ba vòng | Bốn cột 86,5 chứa vòng `sm` 80 | — | Đã có từ vòng Năng lượng Body Battery của Garmin (`energy-ring.md`); số Kinetiq vẫn ở thẻ riêng vì có thêm Nạp, Tiêu, hiệu chỉnh và là số khác nguồn |

Phép tính mục 2.2 giữ nguyên: Đủ **556**, Tạm tính **584**, xấu nhất **768** (≤ 776). Ở 430×932 (mục 2.3), thẻ
khuyến nghị kết thúc khoảng 705, thẻ Năng lượng 717–885, giới hạn 834: hàng vòng và hàng ba số lộ trong màn đầu.
Thẻ không có ngoại lệ ưu tiên như banner (mục 2.4): nó không bao giờ đứng trên thẻ khuyến nghị.

### 10.2 Giải phẫu

```text
┌ Link + cardVariants({ interactive: true }), p-4, gap-3 ────────── 338 ┐
│ ( 58 )  Năng lượng (Kinetiq)                                   [›]    │ hàng vòng: vòng sm 56×56
│  56     Ổn                                                            │   tên h2, nhãn dải, chip
│ Lúc dậy             Nạp                 Tiêu                          │ lưới 3 cột 112,7 (122 ở 430)
│ 94                  64                  36                            │
│ Body Battery (Garmin) 61 · Cập nhật lúc 16:12                         │ dòng cuối
└───────────────────────────────────────────────────────────────────────┘
```

| Phần | Lớp và thành phần | Nội dung (`todayEnergyFixture`) |
|---|---|---|
| Vỏ | `<section aria-labelledby="nang-luong-tieu-de">` bọc `Link href="/chi-so/stress#nang-luong"` (đang xem ngày cũ thì `/chi-so/stress?ngay=2026-12-09#nang-luong`, dựng bằng `screenHref`) tô `cardVariants({ interactive: true })`; nhấn `surface-pressed`, vòng focus | Cả thẻ là một vùng chạm 370×168 |
| Vòng | Vòng `sm` ([`charts.md`](charts.md) §2), cung `stroke-energy-<band>` trên `ring-track` (≥ 5,04:1), dài `current / 100` chu vi; số giữa `font-numeric text-headline` | `58` (làm tròn `57,9`) |
| Tên | `h2 id="nang-luong-tieu-de"` `text-footnote font-semibold text-text-muted` | `Năng lượng (Kinetiq)` |
| Nhãn dải | `text-footnote font-semibold text-energy-<band>` (≥ 6,14:1 trên `surface-pressed`) | `Ổn` (`energyBandOf(57,9)` = `ok`) |
| Chip | `CalibrationNotes` biểu tượng `Hourglass`, chỉ khi `calibration.stage = "calibrating"` | `Đang hiệu chỉnh (1/3 ngày)` |
| Mũi tên | `ChevronRight` 20px `text-subtle`, `aria-hidden` | |
| Ba số | `dl` lưới `grid-cols-3 gap-3`; `dt` `text-caption text-text-muted`, `dd` `font-numeric text-headline text-text tabular-nums` | `Lúc dậy 94` · `Nạp 64` · `Tiêu 36` |
| Dòng cuối | `p` `text-caption text-text-subtle`, `flex-wrap` | `Body Battery (Garmin) 61 · Cập nhật lúc 16:12` |

- Số hiển thị là số nguyên làm tròn: `atWake` 93,9 → `94`, `charged` 63,9 → `64`, `drained` 36 → `36`. Dải
  tính trên số đã làm tròn (`energyBandOf`), nên vòng, nhãn và màn Stress và năng lượng không lệch nhau.
- `Nạp`, `Tiêu` là lượng nạp và rút trong cửa sổ từ giờ đi ngủ đêm qua tới `updatedAt`, cùng cửa sổ với
  `EnergyDay`; chữ `Tiêu` theo tên catalog `energy.self_drained` (`Năng lượng tiêu`). Không ghi dấu `+`/`−` vì
  nhãn đã nói chiều.
- `Cập nhật lúc` = `formatTime(updatedAt)`; `updatedAt` khác ngày đang xem thì thêm ngày: `Cập nhật lúc 22:35,
  11/12`. Chữ này bắt buộc (#235): số liệu chỉ tới lần đồng bộ gần nhất, không phải "bây giờ".
- Body Battery là số của Garmin, chỉ để đối chiếu: đứng ở dòng cuối, cỡ `caption`, màu `text-subtle`, luôn có
  chữ `(Garmin)`, không có vòng hay màu dải riêng.
- Không có câu khuyến nghị trong thẻ: luật "Năng lượng 14:00 dưới 30 → nghỉ 10–20 phút" (Spec §10.6) đã là một
  dòng của thẻ khuyến nghị; lặp lại sẽ làm hai thẻ nói cùng một việc.

Cao: 16 + 56 + 12 + (16 + 24) + 12 + 16 + 16 = **168**. Có chip: cột chữ cạnh vòng cao 18 + 4 + 18 + 4 + 20 = 64,
thẻ **176**. Dòng cuối xuống hai dòng (chỉ khi có ngày trong `Cập nhật lúc`): + 16.

### 10.3 Trạng thái

| Trạng thái | Khi nào (API) | Hiển thị |
|---|---|---|
| Đầy đủ | `kinetiqEnergy` có, `calibration.stage = "ready"` | Như mục 10.2 |
| Đang hiệu chỉnh | `calibration.stage = "calibrating"` | Chip `Đang hiệu chỉnh (n/3 ngày)`, `n = daysCollected + 1` (cùng cách ghi với `metrics-stress-energy.md` mục 5); số vẫn hiện. `todayEnergyCalibratingFixture`: vòng `50`, `Đang cạn`, chip `Đang hiệu chỉnh (1/3 ngày)`, `Lúc dậy —`, `Nạp 0`, `Tiêu 0`, `Body Battery (Garmin) —`, `Cập nhật lúc 07:15` |
| Cần nghỉ | `band = "drained"` (Kinetiq 5–25) | Cung `energy-drained`, nhãn `Cần nghỉ`; không có cảnh báo riêng |
| Chưa có lúc dậy | `atWake = null` (chưa có giấc ngủ chính, mới kết nối) | Ô `Lúc dậy` là `—` `text-subtle` kèm `sr-only` `chưa có dữ liệu` |
| Không có Body Battery | `vendorBodyBattery = null` | `Body Battery (Garmin) —`, câu đọc `Body Battery của Garmin: không có dữ liệu` |
| Chưa có Năng lượng | `kinetiqEnergy` vắng hoặc `null` (chưa có nhịp tim nào, API cũ) | Vẫn là liên kết tới màn chi tiết; vòng `—` chỉ đường nền; tên `Năng lượng (Kinetiq)`; dòng `Chưa có Năng lượng` (`text-footnote text-text`) + `Kinetiq cần nhịp tim từ đồng hồ để tính Năng lượng. Đeo đồng hồ và đồng bộ Garmin.` (`text-caption text-text-subtle`); không có ba số và dòng cuối. Cao 16 + 56 + 12 + 18 + 32 + 16 = 150 |
| Ngày cũ | `?ngay=` khác hôm nay | Như đầy đủ với số của ngày đó; dòng cuối `Body Battery (Garmin) 61 · Số cuối ngày 09/12` thay `Cập nhật lúc` |
| Đang tải | `loading.tsx` | `Skeleton shape="block"` `h-42` (168) giữa khung thẻ khuyến nghị và lưới chỉ số |
| Lỗi, ngoại tuyến | Như cả màn (mục 4) | Thẻ ẩn cùng khối 3–7 khi lỗi; ngoại tuyến hiện bản lưu, dòng cuối giữ giờ cũ |

### 10.4 Trình đọc màn hình

Thẻ là một liên kết; tên đọc đủ một câu bằng `aria-label` (bắt đầu bằng chữ nhìn thấy `Năng lượng (Kinetiq)`, đạt
"nhãn nằm trong tên"). Vòng và các chữ bên trong `aria-hidden` để không đọc hai lần.

| Ca | Câu đọc của liên kết |
|---|---|
| Đầy đủ | `Năng lượng (Kinetiq) 58 trên 100, mức Ổn. Lúc dậy 94, nạp 64, tiêu 36. Body Battery của Garmin 61, để đối chiếu. Cập nhật lúc 16 giờ 12. Xem chi tiết Năng lượng.` |
| Đang hiệu chỉnh | `Năng lượng (Kinetiq) 50 trên 100, mức Đang cạn. Đang hiệu chỉnh, ngày 1 trên 3. Lúc dậy chưa có dữ liệu, nạp 0, tiêu 0. Body Battery của Garmin: không có dữ liệu. Cập nhật lúc 7 giờ 15. Xem chi tiết Năng lượng.` |
| Chưa có Năng lượng | `Năng lượng (Kinetiq): chưa có dữ liệu. Kinetiq cần nhịp tim từ đồng hồ để tính Năng lượng. Xem chi tiết Năng lượng.` |

### 10.5 Màu, vùng chạm, chuyển động

- Màu dải chỉ là tín hiệu phụ: nhãn `Ổn`, `Đang cạn`… luôn có chữ. Màu dải Năng lượng là token `energy-*` dùng chung với vòng Garmin ([`score-bands.md`](score-bands.md)); màu chỉ báo dải, còn nguồn được nói bằng tiêu đề `Năng lượng (Kinetiq)` và chữ `Body Battery (Garmin)`.
- Vùng chạm: cả thẻ 370×168 (398×168); không có nút con.
- Chuyển động: vòng `sm` chạy `animate-ring-fill` cùng lúc với hàng ba vòng (thứ tự `order = 3`, lệch
  `--stagger-ring`); giảm chuyển động thì hiện ngay giá trị cuối. Thẻ không có chuyển động khác.

### 10.6 Dữ liệu mẫu

| Trường | Đầy đủ (`todayEnergyFixture`, 01/12/2026) | Đang hiệu chỉnh (`todayEnergyCalibratingFixture`) |
|---|---|---|
| Vòng, nhãn | `58`, `Ổn` | `50`, `Đang cạn`, chip `Đang hiệu chỉnh (1/3 ngày)` |
| Lúc dậy · Nạp · Tiêu | `94` · `64` · `36` | `—` · `0` · `0` |
| Dòng cuối | `Body Battery (Garmin) 61 · Cập nhật lúc 16:12` | `Body Battery (Garmin) — · Cập nhật lúc 07:15` |

Với đồng bộ lúc 14:02 trên dữ liệu thật, dòng cuối là `Cập nhật lúc 14:02` (ví dụ trong AC của story FE). Số
của thẻ và của màn Stress và năng lượng cùng ngày, cùng giờ cập nhật phải trùng nhau (cùng dòng `derived_days`).

## 11. Thẻ khuyến nghị theo khung giờ (E8, 15/12/2026)

Khối 4 đổi thành thẻ khuyến nghị theo khung giờ khi `TodayResponse.advice` có giá trị; đặc tả đầy đủ ở
[`advice-card.md`](advice-card.md) (khung sáng, chiều, bộ chọn, kê bài, dải an toàn, cảnh báo chủ động, bản lùi) và
[`evening-summary.md`](evening-summary.md) (khung tối). `advice` vắng hoặc `null` thì giữ thẻ cũ ở mục 3; hai thẻ không
bao giờ cùng hiện. Vị trí khối không đổi (sau bốn vòng, trước thẻ Năng lượng Kinetiq).

### 11.1 Ảnh hưởng tới phép tính màn đầu (mục 2)

Thẻ mới thêm bộ chọn khung (khối 54 = 44 + đệm 2 × 4 + viền 2, cộng `gap-3` 12) giữa hàng `h2` và headline, và đổi
"dòng đầu `items`" thành dòng đầu của phần đầu tiên (khối kê bài hoặc dòng việc). Đo bằng Playwright trên mockup
(`plans/261215-1908-151-157-e8-recommendations-habit-impact/design/measurements.json`):

| Ca | 402×874: đáy dòng đầu / đỉnh thanh đáy | 430×932 |
|---|---|---|
| Khung sáng 12/12 (kê bài là dòng đầu) | 617 / 776 | 614 / 834 |
| Bản lùi 15/12 (thêm khối "Chưa có dữ liệu đêm qua") | 747 / 776 | 726 / 834 |
| Khung chiều, khung tối | thẻ cao 686 và 750; headline và khối Strain luôn ở màn đầu | 670 và 750 |

Ca xấu nhất cũ (ba cảnh báo §9) cộng bộ chọn và dải an toàn sẽ đẩy dòng đầu xuống dưới thanh đáy ở 402×874; chấp nhận
được vì cảnh báo là thông tin ưu tiên hơn (cùng lý do với ngoại lệ ở mục 2.4).

### 11.2 Khác biệt so với thẻ cũ

- `h2` theo khung: `Khuyến nghị sáng nay`, `Khuyến nghị chiều nay`, `Tổng kết hôm nay`, `Tổng kết hôm qua`, `Tổng kết Thứ Sáu, 11/12`.
- Khối cảnh báo §9 (mục 3.4) chuyển lên đầu thẻ, trên hàng `h2`, và có thêm mức "Nên kiểm tra với bác sĩ".
- Ngày cũ (`?ngay=`) chỉ có tổng kết ngày; không còn "khuyến nghị tính lại cho ngày đó".
- Lời đọc của thẻ theo [`advice-card.md`](advice-card.md) mục 11; bảng mục 7 ở trên vẫn đúng cho bốn vòng, ô chỉ số và
  dòng hoạt động.
