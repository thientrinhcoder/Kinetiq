---
phase: 2
title: "Vòng Năng lượng (Body Battery Garmin) trên màn Hôm nay"
status: pending
priority: P1
---

# Phase 02: Vòng Năng lượng

## Bối cảnh

`daily_metrics` đã có `body_battery_max`, `body_battery_min` và `body_battery_latest`, nạp từ
`daily-summaries: data[].bodyBattery.*` (`packages/sources/src/garmin/normalize.ts`). Màn Hôm nay hiện
có ba vòng trong `apps/web/src/components/today/score-row.tsx` (`grid-cols-3`).

## File

| File | Thay đổi |
|---|---|
| `packages/contracts/src/today.ts` | Thêm `energy`: `{ value: int 0–100 \| null, max, min, band: "full" \| "ok" \| "low" \| "drained" \| null, source: "garmin", asOf: IsoDateTime \| null, final: boolean }` |
| `packages/contracts/src/fixtures/today.ts` | Fixture có năng lượng và fixture không có |
| `apps/api/src/today/today-reads.ts` | Đọc thêm ba cột Body Battery trong truy vấn `daily_metrics` hiện có |
| `apps/api/src/today/build-today-summary.ts` | Dựng `energy`. `asOf` lấy từ `updatedAt` (lần đồng bộ gần nhất). `final = date < hôm nay`. Xếp dải theo §17.2 |
| Tài liệu OpenAPI | Sinh lại như E4 đã làm |
| `docs/design/` (file vòng điểm hoặc app-frame) | Bố cục bốn vòng ở 402 px, màu bốn dải, nhãn phụ |
| `apps/web/src/components/today/score-row.tsx` | Bốn cột; vòng Năng lượng tô theo `value / 100`; nhãn phụ `Garmin · 14:02` hoặc `Cuối ngày`; không phải liên kết |
| `apps/web/src/components/today/today-format.ts`, `today-skeleton.tsx` | Định dạng và khung chờ cho vòng thứ tư |
| Test cạnh từng file | Ca thường, biên (0, 25/26, 50/51, 75/76, 100) và thiếu dữ liệu (`null` hiện "—") |

## Các bước

1. Viết hợp đồng và fixture, chạy `pnpm --filter @kinetiq/contracts test`.
2. Làm API, chạy test API và sinh lại OpenAPI.
3. Ghi thiết kế: bốn vòng phải vừa màn đầu ở 402×874 cùng đầu thẻ khuyến nghị. Nếu không vừa thì thu
   đường kính vòng, không chuyển sang hai hàng.
4. Làm giao diện, chụp 402×874 và 430×932 vào `evidence/`, gồm ngày hôm nay, ngày đã qua và ngày không có
   Body Battery.
5. Chạy `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

## Rủi ro

- Số Body Battery có thể cũ tới 4 giờ so với app Garmin. Nhãn giờ cập nhật giúp người dùng biết điều này;
  muốn số mới hơn thì bấm đồng bộ tay.
- Bốn vòng làm mỗi vòng nhỏ hơn, nên chữ số phải vẫn đọc được ở 402 px.

## Hoàn tác

Bỏ khối `energy` trong hợp đồng và API, trả `score-row` về ba cột. Không có migration nên không phải
khôi phục database.
