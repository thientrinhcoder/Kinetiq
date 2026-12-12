# Báo cáo luồng `be-formulas` (đợt 0)

Nhánh `feat/e5-be-formulas`, cắt từ `feat/e5-metrics` (`0673ea3`). Chỉ trong `packages/scoring`, chỉ có hàm
thuần; không có migration, worker, API hay giao diện. Không sửa `@kinetiq/contracts`.

## Đã làm

- **Căng thẳng (#223)**, `src/stress/stress.ts`:
  - `stressSeries(input)` theo §16.1: tính trên lưới 2 phút, hr_s là trung vị 5 bước, bỏ mẫu ngoài 30–230,
    loại giấc ngủ chính, ngủ trưa, hoạt động và 30 phút sau hoạt động; x ≥ 0,30 là vận động; S theo x0 0,04,
    x1 0,26.
  - `stressDay()` theo §16.2: avg, max trượt 30 phút, `sleepAvg` riêng, thời gian theo dải (giây) cộng thêm
    vận động và không đo, `coveragePct`/`lowWear`, `series`, `gaps`.
  - `resolveDerivedHr()`: μ_rhr, hoặc nhịp nghỉ hồ sơ khi n < 7, cùng giai đoạn hiệu chỉnh và cờ tạm tính.
  - `stressScore()`.
- **Năng lượng (#231, hàm thuần)**, `src/energy/energy.ts`:
  - `energySeries(input, start)` theo §17.1. `start` là `EnergyCarry { level, gapMin, daysCollected }` của
    ngày trước; `null` ở ngày đầu (E = 50). Hàm trả `carry` cho ngày sau.
  - `energyDay()` theo §17.2, `sleepChargePerHour()`.
  - Ba ngày đầu `calibrating`, ngày 4 `ready`. Thiếu mẫu quá 24 giờ liên tục thì đặt lại E = 50 và hiệu
    chỉnh lại từ 0.
- **Lệch nền (#95, phần tính)**, `src/baseline-deviation.ts`, hàm `baselineDeviation({ from, to, days })`:
  - Mỗi ngày (tối đa 90 ngày) có dải nền μ±σ cho HRV (ms, từ nền ln), nhịp nghỉ và nhịp thở. Dải là `null`
    khi đang học.
  - Mỗi ngày có cảnh báo và lý do bỏ qua, lấy từ `evaluateAlerts` cùng `illnessSignsForDay`. Không đổi luật,
    không thêm mã cảnh báo mới.
- **Tham số** trong `params/v1.ts`: `STRESS`, `ENERGY`, `BASELINE_DEVIATION`. Không đổi giá trị cũ. Không tăng
  `ALGO_VERSION`, vì bảng §11 v1.1.0 đã có sẵn các tham số này và PO duyệt "tham số v1.1.0".
- **Export** trong `index.ts`: ba dòng, xem phần lệch.
- **Test case** `it.todo` tiếng Việt: `stress/stress.test.ts`, `energy/energy.test.ts`,
  `baseline-deviation.test.ts`.
- **Demo** `src/scripts/stress-energy-demo.ts` và lệnh `stress-energy:demo`:
  - Có 93 ca: test vector §17.3, các ca biên (S 25/26, x 0,30, phút 30/32 sau hoạt động, độ phủ đúng 60%,
    khoảng trống 24 giờ và 24 giờ 2 phút, khoảng trống nối qua ngày, ba ngày hiệu chỉnh), ca lỗi, ca tất
    định, và ca parse bằng `StressDaySchema`/`EnergyDaySchema`.
  - Kết quả: 93/93 ĐẠT, `exit=0`.
- **Manual test**: `manual-tests/223-stress-formula.md`, `231-energy-formula.md`, `95-baseline-deviation-calc.md`.

## Cách lớp gọi dùng (cho worker, API)

```ts
const { hr, calibration } = resolveDerivedHr({ restingHr, profileHrRestBpm, hrMaxBpm }); // hr null → không ghi ngày
const steps = stressSeries({ date, window, mainSleep, naps, activities, samples, hr });
const stress = stressDay({ date, steps, calibration, updatedAt });
const energy = energySeries({ steps, recovery, sleepNeedMin }, previousCarry); // gọi tuần tự mọi ngày
const energyD = energyDay({ date, series: energy, mainSleep, closed, updatedAt }); // lưu energy.carry khi closed
```

`window` của ngày D là từ `sleep_start` của giấc chính ngày D (thiếu thì 04:00 D) tới `sleep_start` của giấc
chính ngày D + 1 (thiếu thì 04:00 D + 1). Nếu ngày chưa hết, cửa sổ cắt ở lần đồng bộ cuối. Cách này đúng với
quyết định điều phối. `samples` lấy thêm 4 phút ở hai đầu. `activities` gồm cả các hoạt động kết thúc trong 30
phút trước đầu cửa sổ.

## Quy ước cài đặt (spec chưa nói rõ, đã chọn và ghi trong comment đầu tệp)

1. **Lưới bước và mẫu thiếu.** Bước canh theo mốc 2 phút tuyệt đối. Bước không có mẫu hợp lệ của chính nó
   được tính là "không đo", kể cả khi bước bên cạnh có mẫu.
2. **Mốc 30 phút sau hoạt động.** Mốc này tính cả phút thứ 30: mẫu ở phút 30 bị loại, mẫu ở phút 32 được
   tính.
3. **"Giờ thức"** (độ phủ và thời gian theo dải) không gồm giấc ngủ chính và ngủ trưa.
4. **`max`** lấy trung bình các mẫu được tính trong 30 phút bắt đầu từ mỗi mẫu, rồi chọn giá trị lớn nhất.
   Chỉ cần ít nhất một mẫu trong cửa sổ.
5. **Nhịp nghỉ khi n < 7 mà hồ sơ không có `hr_rest_used`.** Dùng trung vị các đêm đã có, giống Strain §6.1.
   Nếu cũng không có thì `hr` là null.
6. **Nghỉ nạp năng lượng.** Cả chuỗi bước liền nhau có S ở dải Nghỉ (đã làm tròn ≤ 25) và dài ≥ 20 phút đều
   nạp +1,5/giờ, tính cả 20 phút đầu. Test vector cho thấy nghỉ 0,8 giờ nạp đúng 1,2. Hệ quả: khi dữ liệu mới
   về, giá trị của vài bước cuối có thể đổi.
7. **30 phút sau hoạt động, phía Năng lượng.** §17.1 không xếp khoảng này vào "vận động", nên Năng lượng vẫn
   rút theo S khi x < 0,30. Test vector rút −3,2/giờ suốt 5 giờ sau buổi chạy. Khoảng này chỉ bị loại khỏi
   thống kê Căng thẳng.
8. **`charged`, `drained`** cộng ΔE thực sau khi chặn 5–100. Lần đặt lại không tính vào hai số này.
9. **Đặt lại** xảy ra tại mẫu đầu tiên sau khoảng thiếu mẫu > 1.440 phút. Đếm khoảng thiếu dựa trên bước
   không có mẫu ở mọi trạng thái, và đếm nối qua ngày nhờ `carry.gapMin`.
10. **Dải HRV** không đối xứng khi đổi từ ln sang ms. `BaselineBand` có `mean`, `sd`, `low`, `high`;
    `sd = (high − low)/2` để map sang `MetricBaseline { mean, sd }`.

## Kiểm tra

Chạy ở gốc worktree, theo đúng thứ tự:

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | OK |
| `pnpm build` | OK |
| `pnpm lint` | OK |
| `pnpm typecheck` | OK |
| `pnpm test` | OK. `packages/scoring`: 66 passed, 267 todo; các gói khác giữ nguyên |
| `pnpm --filter @kinetiq/scoring stress-energy:demo` | 93/93 ĐẠT, `exit=0` |

- Không có database và không chạy tiến trình nền.
- Không có migration nên không cần `rls:check`.

## Lệch so với plan

- `index.ts` có thêm **ba** dòng export (`stress/stress.js`, `energy/energy.js`, `baseline-deviation.js`),
  không phải một dòng. Lý do: ba module thuộc ba tệp riêng mà plan đã giao cho luồng. Cả ba dòng nằm liền
  nhau ở cuối tệp, nên nếu có xung đột merge thì gộp dễ.
- Ngưỡng dải Căng thẳng 25/50/75 không đưa vào `params/v1.ts`, vì `stressBandOf` của contracts đã giữ. Ngưỡng
  `lowWear` dùng `STRESS_LOW_WEAR_COVERAGE_PCT` của contracts, để kết quả luôn khớp phần refine của schema.

## Câu hỏi còn mở

1. **`illness` và AC "không cảnh báo từ dữ liệu một đêm".** `evaluateAlerts` sẵn có bật `illness` khi một
   ngày có ≥ 2 dấu hiệu. Đặc tả §9 cũng ghi rõ "không cần đủ chuỗi". Theo yêu cầu không đổi luật, luồng giữ
   nguyên hành vi này, và demo có ca minh hoạ. Cần PO hoặc điều phối chốt một trong hai hướng: chấp nhận
   (vì ≥ 2 chỉ số cùng lệch), hoặc lọc `illness` khỏi lịch sử ở lớp API.
2. **`MetricBaseline { mean, sd }` với HRV.** Hợp đồng này không biểu diễn đúng được dải không đối xứng. Hàm
   đã trả sẵn `low`/`high`. Nếu muốn vẽ đúng, hợp đồng nên có thêm `low`/`high`. Luồng không sửa contracts.
