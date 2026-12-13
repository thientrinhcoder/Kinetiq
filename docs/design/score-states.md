# Trạng thái hiệu chỉnh của điểm

Cách vòng điểm và ô chỉ số thể hiện ba trạng thái hiệu chỉnh: **"Đang học cơ thể bạn (5/14 ngày)"**,
**"Tạm tính"** và **"Độ tin cậy thấp"** (luôn kèm lý do), cùng trạng thái **không tính được** khi đặc tả
§3.1 bỏ điểm hôm đó ("Thiếu HRV đêm qua"). Quy tắc tính nền và ngưỡng ngày nằm ở
[đặc tả công thức](../health-metrics-formula-spec.md) §2.2, §3.1; hình dạng dữ liệu ở
`packages/contracts/src/scores.ts` (`ScoreCalibration`, `ScoreFlag`, `confidence`). Tệp này chỉ nói
giao diện thể hiện chúng thế nào. Màu và nhãn dải điểm (xanh, vàng, đỏ; Tối ưu, Đủ, Thiếu) thuộc
[`score-bands.md`](score-bands.md).

**Phạm vi (quyết định 13/12/2026).** Các trạng thái này hiện ở màn giải thích điểm (`/diem/...`), ô chỉ
số và trang thử. **Bốn vòng của màn Hôm nay không hiện chúng nữa**: dưới mỗi vòng chỉ còn tên vòng, nhãn
dải (không còn dòng nguồn Garmin); ngày chưa có số hiện `—`. Màn Hôm nay dùng `todayScoreStates`
(`apps/web/src/lib/today/today-score-states.ts`) chỉ trả `full` (có số) hoặc `unscored` không lý do
(chưa có số), nên `ScoreRing` ở đó không dựng `CalibrationNotes`; lời đọc vòng cũng không nhắc nền tạm
tính hay độ tin cậy thấp. API vẫn trả `calibration` và `flags` cho nơi khác dùng (thẻ khuyến nghị, màn
giải thích). Vòng Giấc ngủ của màn Hôm nay là Sleep Score Garmin (`GarminSleepRing`), không có trạng thái
hiệu chỉnh nào.

| Nội dung | Nguồn |
|---|---|
| Vòng điểm | `apps/web/src/components/score/score-ring.tsx` (`ScoreRing`) |
| Ô chỉ số | `apps/web/src/components/score/metric-tile.tsx` (`MetricTile`) |
| Chip hiệu chỉnh và dòng lý do dùng chung | `apps/web/src/components/score/calibration-notes.tsx` (`CalibrationNotes`) |
| Kiểu `ScoreState`, lời hiển thị, lời đọc, ánh xạ từ API | `apps/web/src/components/score/score-state.ts` |
| Trang thử mọi trạng thái | `/thu-diem` (chạy `pnpm --filter @kinetiq/web dev`) |

Cả hai thành phần chỉ trình bày: nhận `state` và giá trị, không gọi API. Nơi dùng (màn giải thích điểm
#69, màn Hôm nay E4) lấy `GET /api/scores/:date` rồi gọi `scoreStateFromDetail(detail, calibration)`.

## 1. Ba trạng thái và nguồn dữ liệu

```ts
type ScoreState =
  | { kind: "learning"; daysCollected: number; daysRequired?: number }          // mặc định 14
  | { kind: "provisional"; daysCollected: number; daysRequired?: number; lowConfidence?: LowConfidenceReason[] }
  | { kind: "full"; lowConfidence?: LowConfidenceReason[] }
  | { kind: "unscored"; reasons: UnscoredReason[] };                              // Spec §3.1
```

| Trạng thái | Khi nào (API) | Điểm hiện? | Chip |
|---|---|---|---|
| Đang học | `calibration.stage = "learning"` (nền 0–6 ngày) và điểm `value = null` | Không; vòng hiện tiến độ `5/14 ngày` | "Đang học cơ thể bạn (5/14 ngày)", biểu tượng lịch (`CalendarClock`) |
| Tạm tính | `confidence = "provisional"` (nền 7–13 ngày) | Có, màu dải bình thường | "Tạm tính", biểu tượng đồng hồ cát (`Hourglass`) |
| Độ tin cậy thấp | `flags` có ít nhất một cờ ở bảng dưới; đi cùng tạm tính hoặc đủ | Có, màu dải bình thường | "Độ tin cậy thấp", biểu tượng vòng tròn chấm than (`CircleAlert`), **luôn** kèm dòng lý do |
| Đủ | `confidence = "full"`, không cờ lý do | Có | Không có chip |
| Không tính được | `value = null` ngoài giai đoạn học, `flags` có `missing_hrv` hoặc `main_sleep_too_short` | Không; vòng hiện `—` | Chip nêu thẳng lý do: "Thiếu HRV đêm qua", biểu tượng vòng gạch chéo (`CircleSlash`); **không** có chip "Độ tin cậy thấp" |

Trong giai đoạn học nền, chỉ Hồi phục chưa có điểm; Giấc ngủ và Strain vẫn tính
(`scoreDayLearningFixture`), nên chúng hiện như "Đủ". Một điểm `null` ngoài giai đoạn học (thiếu dữ
liệu ngày đó, không cờ lý do) hiện `—` với lời đọc "chưa có điểm", không phải "Đang học".

Thiếu HRV đêm qua không phải "Độ tin cậy thấp": theo đặc tả §3.1 Hồi phục hôm đó **không tính**
(`value = null`), nên giao diện không bao giờ hiện một con số Hồi phục kèm lý do "Thiếu HRV đêm qua".

| Cờ (khi `value = null`) | Lời hiển thị |
|---|---|
| `missing_hrv` | Thiếu HRV đêm qua |
| `main_sleep_too_short` | Giấc ngủ chính dưới 3 giờ |

Lý do "Độ tin cậy thấp" (thứ tự hiển thị cố định, bỏ trùng; cờ khác như `cap_skin_temp` không phải
lý do hiển thị ở đây):

| Cờ `components.flags` | Lời hiển thị |
|---|---|
| `low_wear_coverage` | Thiếu dữ liệu đeo |
| `activities_only` | Chỉ tính buổi tập |

Nhiều lý do nối bằng ` · `: "Thiếu dữ liệu đeo · Chỉ tính buổi tập". Không có lý do thì không bao giờ
hiện chip "Độ tin cậy thấp" (không có chip mà thiếu giải thích).

**Vì sao Tạm tính và Độ tin cậy thấp vẫn giữ màu dải:** con số vẫn là kết quả công thức; làm nhạt bằng
độ đục bị cấm (§2.1 của [hướng dẫn thiết kế](../design-guidelines.md)) và sẽ trượt khỏi bảng tương phản.
Chữ của chip mang trạng thái, màu không phải tín hiệu duy nhất.

## 2. Vòng điểm (`ScoreRing`)

```tsx
<ScoreRing kind="recovery" value={detail.value} state={scoreStateFromDetail(detail, day.calibration)} size="lg" order={0} />
```

| Prop | Ghi chú |
|---|---|
| `kind` | `recovery` (thang 100), `sleep` (thang 100), `strain` (thang 21) |
| `value` | Số thực từ API; `null` khi chưa tính được. Hiển thị: Hồi phục, Giấc ngủ số nguyên (`76`), Strain một chữ số thập phân (`11,1`) |
| `state` | `ScoreState` |
| `size` | `lg` 160px (màn giải thích, số `text-metric-xl`), `md` 104px (số `text-title-2`, hiện chưa dùng trên Hôm nay), `sm` 80px (hàng bốn vòng trên Hôm nay, số `text-title-3`) |
| `order` | 0, 1, 2, 3: vị trí trong hàng bốn vòng (Giấc ngủ Garmin 0, Hồi phục 1, Năng lượng 2, Strain 3), trễ `--stagger-ring` × n |

Bố cục từ trên xuống, căn giữa: vòng SVG (số ở giữa) → tên điểm `text-footnote` → nhãn dải (mọi điểm
có điểm: biểu tượng và chữ "Hồi phục tốt" / "Tối ưu" / "Vừa", lấy từ `scoreBand()` của
[`score-bands.md`](score-bands.md)) → chip hiệu chỉnh → dòng lý do. Màu cung cũng lấy từ `scoreBand()`,
xếp dải theo số đã làm tròn, nên vòng không lặp ngưỡng 67/34.

| Trạng thái | Giữa vòng | Cung | Dưới vòng |
|---|---|---|---|
| Đủ | `76` + `%` nhỏ (Hồi phục); `86`; `11,1` | Màu dải Hồi phục (`stroke-recovery-*`), `stroke-sleep`, `stroke-strain`; dài theo điểm/thang | Tên, nhãn dải |
| Đang học | `5/14` + `ngày` (lg `text-title-1` để "13/14" vừa lòng vòng) | `stroke-text-subtle`, dài 5/14 chu vi; 0/14 chỉ có đường nền | Tên, chip "Đang học cơ thể bạn (5/14 ngày)" |
| Tạm tính | Như Đủ | Như Đủ | Thêm chip "Tạm tính" |
| Độ tin cậy thấp | Như Đủ | Như Đủ | Thêm chip "Độ tin cậy thấp" và dòng lý do |
| Không tính được | `—` màu `text-subtle` | Chỉ đường nền | Tên, chip lý do "Thiếu HRV đêm qua" |
| Chưa có điểm | `—` màu `text-subtle` | Chỉ đường nền | Tên |

Cặp màu: cung trên `ring-track` 4,93–8,58:1 (`stroke-text-subtle` trên `ring-track` 4,93:1 là cặp
thêm cho trạng thái đang học, đã chạy `contrast-check.mjs --write`); chip `text-muted` và `text` trên
`surface-raised`; nhãn mức `recovery-*` trên nền trang. Chip được xuống dòng, không cắt chữ, vì cột
vòng `sm` chỉ rộng khoảng 86px ở 402pt.

## 3. Ô chỉ số (`MetricTile`)

```tsx
<MetricTile label="HRV đêm" value={formatNumber(61)} unit="ms" delta={`${formatDelta(3, "ms")} so với nền`} state={state} href="/chi-so" />
```

`value` là chuỗi đã định dạng qua `@/lib/format` (không kèm đơn vị), `unit` là phần tử riêng
`text-footnote text-text-muted`. Có `href` thì cả ô là liên kết `cardVariants({ interactive: true })`
(nhấn `surface-pressed`, vòng focus); không có thì là khối tĩnh.

| Trạng thái | Số | Dòng dưới số | Chip |
|---|---|---|---|
| Đủ | `61 ms` | "+3 ms so với nền" | — |
| Đang học, có số đo | `61 ms` | Thanh tiến độ 5/14 (`bg-text-subtle` trên `bg-ring-track`, trang trí); **ẩn** dòng so với nền vì chưa có nền | "Đang học cơ thể bạn (5/14 ngày)" |
| Đang học, ô điểm chưa có số | `5/14 ngày` | Thanh tiến độ | "Đang học cơ thể bạn (5/14 ngày)" |
| Tạm tính | `53 nhịp/phút` | "−1 nhịp/phút so với nền" | "Tạm tính" |
| Độ tin cậy thấp | `7g12p` | Dòng so với nền nếu có | "Độ tin cậy thấp" + dòng lý do |
| Không tính được | `—` | — | Chip "Thiếu HRV đêm qua" |
| Chưa có dữ liệu | `—` | — | — |

## 4. Trình đọc màn hình

Vòng điểm là `role="img"` với `aria-label` đủ câu (SVG và chữ bên trong không đọc riêng), do
`describeScore()` sinh:

| Trạng thái | Câu đọc |
|---|---|
| Đủ | "Hồi phục 76%, hồi phục tốt." · "Giấc ngủ 86 trên 100, mức Tối ưu." · "Strain 11,1 trên 21, mức Vừa." |
| Đang học | "Hồi phục: chưa có điểm. Đang học cơ thể bạn, đã có 5 trên 14 ngày dữ liệu." |
| Tạm tính | "Hồi phục 58%, hồi phục vừa. Tạm tính, nền cá nhân mới có 9 trên 14 ngày." |
| Độ tin cậy thấp | "Giấc ngủ 72 trên 100, mức Đủ. Độ tin cậy thấp: thiếu dữ liệu đeo." |
| Không tính được | "Hồi phục: chưa có điểm. Thiếu HRV đêm qua." |
| Cả hai | "Strain 9,8 trên 21, mức Nhẹ. Tạm tính, nền cá nhân mới có 9 trên 14 ngày. Độ tin cậy thấp: thiếu dữ liệu đeo, chỉ tính buổi tập." |
| Chưa có điểm | "Giấc ngủ: chưa có điểm." |

Ô chỉ số đọc theo thứ tự nội dung: tên, số, đơn vị, dòng so với nền, chip, rồi "Lý do: …" (chữ
`sr-only` trước dòng lý do). `—` được ẩn và thay bằng chữ ẩn "Chưa có dữ liệu". Biểu tượng chip và thanh
tiến độ `aria-hidden`.

## 5. Chuyển động và bản giảm chuyển động

| Chuyển động | Bình thường | `prefers-reduced-motion: reduce` |
|---|---|---|
| Cung vòng chạy (`animate-ring-fill`) | Từ 0 tới giá trị cuối trong 1100ms, `ease-ring`; hàng bốn vòng lệch 120ms | Tắt; cung hiện ngay giá trị cuối |
| Cung tiến độ khi đang học | Như trên, chạy tới 5/14 | Hiện ngay |
| Chip, thanh tiến độ ô chỉ số | Không chuyển động | Như bình thường |

Cung đặt sẵn `stroke-dashoffset: var(--ring-offset)` (giá trị cuối) và `--ring-circumference`; keyframe
`ring-fill` chỉ khai báo điểm đầu nên vòng đúng khi chuyển động tắt hoặc CSS hoạt ảnh không chạy. Số
giữa vòng không đếm lên (bản dựng máy chủ hiện ngay số cuối); đếm số là việc tuỳ chọn của luồng FE theo
[`motion.md`](motion.md).

## 6. Ngoài phạm vi thành phần

Gọi `GET /api/scores/:date`, chọn trạng thái tải, lỗi, ngoại tuyến (dùng `@/components/states`), thay
khối "Đang học cơ thể bạn" và ba ô điểm hiện có trên `apps/web/src/app/page.tsx` (E4), và phần "Vì
sao" của màn giải thích điểm (`/diem/[ngay]/[loai]`, `apps/web/src/components/score-explain/`).
