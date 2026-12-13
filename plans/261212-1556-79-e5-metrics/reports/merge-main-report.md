# Báo cáo merge `origin/main` (#269) vào `feat/e5-metrics`

Ngày 13/12/2026. Lệnh: `git merge --no-ff origin/main`. Hướng chốt của chủ dự án (đã đính chính một lần): vòng Năng lượng trên Hôm nay giữ Body Battery của Garmin như `main`; Năng lượng Kinetiq của E5 chuyển sang trường riêng và thẻ riêng.

## Xung đột và cách giải

| Tệp | Cách giải |
|---|---|
| `apps/web/src/styles/tokens.css` | Giữ token Căng thẳng, `activity`, `unmeasured`, `chart-baseline` của E5; bỏ bốn token `energy-full/good/low/depleted` của E5; giữ `energy-full/ok/low/drained` của `main`. |
| `docs/design/contrast-check.mjs`, `contrast-report.md` | Một bộ `ENERGY_BANDS` (`full/ok/low/drained`), bỏ cặp màu trùng, sinh lại báo cáo: 135/135 cặp đạt, thấp nhất 3,17:1. |
| `apps/web/src/components/today/today-skeleton.tsx` | Chỉ là chú thích: bốn vòng (main) cộng thẻ `Năng lượng (Kinetiq)` (E5). Thân hàm tự gộp đúng (4 cột vòng, khối `h-42`). |
| `packages/contracts/src/today.test.ts` | Giữ cả hai nhóm test; nhóm E5 đổi lời `energy` thành `kinetiqEnergy`; `energyBandOf` nay import từ `derived.js`. |

## Hợp nhất và đổi tên

- Một `ENERGY_BANDS ["full","ok","low","drained"]`, một `EnergyBandSchema` (meta id `EnergyBand`) và một `energyBandOf` (làm tròn rồi xếp dải) nằm ở `packages/contracts/src/derived.ts`. Đã xoá bản của `today.ts` (kể cả `ENERGY_BAND_MIN`, không còn nơi dùng).
- Cận dưới: Spec §17.2 ghi `Cạn 5–25` (Kinetiq kẹp từ 5, §17.1) còn Body Battery có thể là 0–4. Hàm `energyBandOf` xếp mọi số dưới 26 vào `drained`; schema Kinetiq (`TodayEnergy`, `EnergyDay`) giữ `min 5`, schema Body Battery giữ `0–100`. Nhãn dải của biểu đồ Kinetiq vẫn ghi `5–25`, vòng Garmin ghi `0–25` (đúng như tài liệu `energy-ring.md` của main).
- `good`→`ok`, `depleted`→`drained` ở: `labels.ts`, `chart-tones.ts` (token `energy-ok`, `energy-drained`), fixture `todayEnergyFixture`, `charts.md`, `today-screen.md`, từ điển chỉ số (sinh lại). Scoring, worker, API không có chữ dải cũ nên không cần đổi. Rà `grep` còn lại chỉ là `good` của Hồi phục, Garmin status, Badge.
- `TodayResponse.energy` giữ `EnergySchema` của main (Body Battery, source `garmin`); API `energy.ts`, `energy-ring.tsx`, `score-row.tsx` không đổi hành vi.
- Năng lượng Kinetiq: `TodayResponse.kinetiqEnergy` (`TodayEnergySchema`, nullable và optional). Đổi ở contracts, `build-today-summary.ts`, fixture, `contracts-probe.ts`, `apps/web/src/app/(today)/page.tsx`, OpenAPI (sinh lại bằng `pnpm build`). `recommendation.facts.energy`, `StressEnergyFacts.energy`, `energyAt1400`, `stressYesterday` giữ nguyên tên.
- Thẻ Kinetiq dưới hàng vòng: tiêu đề và vòng nhỏ, `aria-label`, `h2` đều là `Năng lượng (Kinetiq)`; nội dung (Lúc dậy, Nạp, Tiêu, hiệu chỉnh, Body Battery đối chiếu), liên kết `?ngay=` giữ nguyên. Màn `/chi-so/stress` vẫn đọc Body Battery từ các mã `energy.vendor_*` của danh mục nên không đổi.
- Vòng thứ tư (Garmin) và thẻ Kinetiq không lặp một số: vòng là Body Battery, thẻ là số Kinetiq, hai nguồn khác nhau và có tên khác nhau.

## Phiên bản thuật toán

`ALGO_VERSION` chỉ có một hằng số: `1.1.0` ở E5, `1.2.0` ở `main`; kết quả là `1.2.0`. Strain 1.2.0 giữ nguyên (`trimpMinReserve 0,2`). Sau merge, `stress-energy:demo` ban đầu lệch 1 ca vì `STRESS.activityMinReserve` đang trỏ `STRAIN.trimpMinReserve` nên Căng thẳng và Năng lượng bị hạ ngưỡng vận động xuống 0,20, trái Spec §16.1, §17.1 (tạm giữ 0,30). Đã đặt `activityMinReserve: 0.3` riêng; Căng thẳng và Năng lượng giữ đúng kết quả cũ, nhưng dòng `derived_days` mới sẽ mang `algo_version 1.2.0`.

## Thiết kế mâu thuẫn và lựa chọn

- `today-screen.md` mục 10.1 của E5 từng loại phương án "vòng thứ tư trong hàng ba vòng"; `main` đã làm hàng bốn vòng. Chọn cách ít đổi nhất: giữ cả hai (vòng Garmin, thẻ Kinetiq dưới thẻ khuyến nghị), sửa dòng bảng cho khớp thực tế, không đổi phép tính chiều cao màn đầu vì thẻ vẫn đứng sau thẻ khuyến nghị.
- Đã không đo lại chiều cao thẻ ở 402×874 và 430×932 (không chạy server); việc kiểm giao diện do điều phối.
- Spec §17 giữ "giai đoạn 1: Body Battery" cho vòng, không đổi.

## Kết quả các lệnh kiểm

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | Đạt (lockfile đã khớp) |
| `pnpm build` | Đạt, sinh lại `apps/api/openapi.json` |
| `pnpm lint` | Đạt, 1 cảnh báo có sẵn ở `garmin-key-form.tsx` |
| `pnpm typecheck` | Đạt |
| `pnpm test` | Đạt: contracts 30, scoring 67, web 104, api 31, sources 3 (còn lại là `todo`) |
| `contracts:probe` | 65/65 ca đạt |
| `node docs/design/metric-dictionary.mjs --check` | Khớp 196 mã (sau khi sinh lại bảng dải) |
| `node docs/design/contrast-check.mjs` | 135/135 đạt |
| `stress-energy:demo` | 94/94 ca đạt (trước khi tách ngưỡng 0,30: 93/94) |
| `recommend:demo` | 78 ca, 0 FAIL |
| Rà dải cũ bằng `grep` | Không còn `depleted`, `energy-good`; `good` còn lại thuộc Hồi phục, Garmin status, Badge |

## Chưa làm

- Chưa chạy server nên chưa đo giao diện.
- Chưa tính lại `derived_days` trên dữ liệu thật sau khi `ALGO_VERSION` thành 1.2.0 (kết quả số không đổi).
