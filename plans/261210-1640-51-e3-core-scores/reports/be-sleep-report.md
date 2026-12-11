# Báo cáo luồng `be-sleep` (#61): nhu cầu ngủ, điểm Giấc ngủ, chỉ số phụ, giờ nên đi ngủ

Nhánh `feat/e3-be-sleep`, ngày 11/12/2026. Kịch bản kiểm thử:
[manual-tests/61-sleep.md](../manual-tests/61-sleep.md).

## Đã làm

### `packages/scoring/src/` (hàm thuần, không I/O)

| Tệp | Nội dung |
|---|---|
| `sleep.ts` | `sleepNeed` (§5.1), `scoreSleep` trả `SleepResult` kèm `components` (§5.2, §5.3), `bedtime` trả `HH:mm` giờ Việt Nam hoặc `null` (§5.4), `circularMeanMinutes`, `sleepConsistency`, `sleepBand`, `vnMinuteOfDay`, `formatHoursMinutes` (`8g20p`) |
| `sleep.test.ts` | 6 test chạy thật (5 test vector §13, 1 trung bình vòng tròn), 16 `it.todo` |
| `scripts/sleep-demo.ts`, `scripts/fixtures/sleep-sample.json` | Lệnh `pnpm --filter @kinetiq/scoring sleep:demo` (tsc rồi node), ca MT-61-01 tới MT-61-10 |
| `index.ts` | Thêm 1 dòng `export * from "./sleep.js"` |
| `package.json` | Thêm 1 script `sleep:demo` |

Kiểu mới khai báo trong `sleep.ts` (không sửa `types.ts`): `PreviousNightNeed`, `SleepNeedInput`,
`SleepNeed`, `NightTimes`, `SleepScoreInput`, `BedtimeInput`. `params/v1.ts`, `baseline.ts`,
`validate.ts` không đổi; `bedtime` dùng `median` của `baseline.ts`.

### Test vector §13

| Đại lượng | Đặc tả | Kết quả |
|---|---|---|
| Bù strain | 16,8 | 16,8 |
| Nợ ngủ | 33,5 | 33,5 |
| Nhu cầu | 500,3 phút → 8g20p | 500,3 → `8g20p` |
| Giấc ngủ | 86,4 → 86%, Tối ưu | 86,348 → 86%, `optimal` |
| Giờ nên đi ngủ | 21:25 | `21:25` (21:24,7 làm tròn phút) |

Đặc tả làm tròn trung gian 86,4; số thực 86,348 cùng số hiển thị và dải, không lệch thật.

## Cách hiểu đã chọn (chưa có quyết định riêng)

- **Tuổi** = năm của ngày D − `birthYear` (hồ sơ chỉ có năm sinh). ≤ 17 tuổi nhận 510 phút, kể cả dưới
  14 (signoff Q7, giữ như `SLEEP.ageBands`).
- **`sleepNeedBaseMin` ngoài 390–570** bị kẹp về khoảng này (API hồ sơ đã kiểm tra; kẹp chỉ để phòng).
- **Nợ ngủ khi đêm thiếu dữ liệu**: `asleepMin: null` cho t = 0 (phương án tạm của signoff Q8). Lớp gọi
  truyền nhu cầu đã tính của các đêm trước; nếu đêm trước không có điểm, lớp gọi tự quyết nhu cầu.
- **Hai số nợ ngủ**: `needParts.debtMin` là bù nợ đã áp trần 60; `secondary.debtMin` là nợ có trọng số
  chưa áp trần ("Nợ ngủ như 5.1", hiển thị `0g34p`). MT-61-05: bù 60, nợ hiển thị 106 phút.
- **Hiệu quả ngủ** chia cho `sleepEnd − sleepStart` (giờ bắt đầu ngủ Garmin chốt, không có giờ lên
  giường, signoff Q15). Kết quả có thể vượt 100 nếu nguồn ghi ngủ thực dài hơn khoảng này; không kẹp.
- **Độ đều** dùng các đêm trước có sẵn, tối đa 7; chưa có đêm nào thì `null`. Đặc tả không nói số đêm tối
  thiểu. Lệch tính theo khoảng cách vòng tròn ngắn nhất (≤ 720 phút).
- **`circularMeanMinutes`** trả `null` khi dãy rỗng hoặc các giờ triệt tiêu nhau (ví dụ 00:00 và 12:00).
- **Giờ dậy mục tiêu** không có báo thức: trung vị **số học** phút trong ngày của 7 giờ dậy đầu danh sách
  (đêm gần nhất trước). Đúng cho giờ dậy buổi sáng; giờ dậy quanh nửa đêm (đi xa, §3.2.4) sẽ lệch, chưa
  xử lý. Không có báo thức và không có giờ dậy nào thì `bedtime` trả `null`.
- **Giờ báo thức** sai dạng `HH:mm` coi như không có mục tiêu (`null`). Hiện chưa có chỗ lưu báo thức
  (signoff Q14), lớp gọi truyền `null`.
- **Không có giấc ngủ chính**: vẫn tính `needMin` (ngủ trưa lấy từ `napMin` của đầu vào), `value`/`band`
  `null`, cờ `no_main_sleep`; chỉ số phụ trừ nợ ngủ là `null`.
- **`components`** có khoá `asleep`, `need`, `need_base`, `need_strain_bonus`, `need_debt`,
  `need_nap_deduction` (đơn vị `min`), `efficiency`, `consistency`, `restorative` (đơn vị `pct`; độ đều
  là điểm 0–100, dùng `pct` vì `ScoreComponent.unit` không có đơn vị "điểm"), `sleep_debt` (`min`).

## Cần phiên điều phối xem

- `ScoreComponent.unit` không có đơn vị cho điểm 0–100 (độ đều). Nếu muốn tách, thêm giá trị vào
  `types.ts` và `contracts/scores.ts` (không sửa trong luồng này).
- Thứ tự tính một ngày (plan): `recompute` cần giữ nhu cầu của 3 đêm trước (`needMin` đã lưu trong
  `components` khoá `need`) để truyền vào `previousNights`.

## Kiểm tra

`pnpm install`, rồi `pnpm build && pnpm lint && pnpm typecheck && pnpm test` ở gốc worktree: xanh.
`packages/scoring`: 20 passed, 69 todo. Cảnh báo lint `apps/web` (directive eslint-disable thừa) có sẵn
từ trước, không thuộc luồng này. `pnpm --filter @kinetiq/scoring sleep:demo` in đúng số mong đợi trong
kịch bản.
