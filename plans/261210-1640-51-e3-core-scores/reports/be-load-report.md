# Báo cáo luồng `be-load` (#64): Strain mục tiêu, tải 7/28 ngày, vùng nhịp tim cá nhân

Nhánh `feat/e3-be-load`, ngày 11/12/2026. Kịch bản kiểm thử:
[manual-tests/64-load-target-zones.md](../manual-tests/64-load-target-zones.md).

## Đã làm

### `packages/scoring/src/` (hàm thuần, không I/O)

| Tệp | Nội dung |
|---|---|
| `load.ts` | `computeLoad(trimpByDay)` trả `LoadResult` (cấp tính EWMA_7, mãn tính EWMA_28 qua `ewmaLast`, ACWR = cấp tính / max(mãn tính, 10), chênh 7/28 %, nhãn, độ đơn điệu) hoặc `null` khi chuỗi rỗng; `loadBand(acwr)`; `monotony(trimpByDay)` |
| `target-strain.ts` | `targetStrain({ recovery, acwr, sickJournal, illnessSigns })` trả `TargetStrainResult` hoặc `null` khi không có Recovery (§6.5) |
| `hr-zones.ts` | `hrZones({ restingHrBpm, hrMaxBpm, zoneFloorsBpm })` trả `{ source: "garmin" \| "karvonen", zones: HrZoneRange[5] }` hoặc `null` (§8) |
| `*.test.ts` của ba tệp trên | 9 ca chạy thật, 24 `it.todo` tiếng Việt |
| `scripts/load-demo.ts`, `scripts/fixtures/load-sample.json` | Lệnh `pnpm --filter @kinetiq/scoring load:demo` |
| `index.ts` | Thêm 3 dòng export |

`package.json` thêm script `load:demo`. Kiểu mới khai báo trong tệp của luồng (không sửa `types.ts`):
`TargetStrainInput`, `HrZonesInput`, `HrZonesResult`, `HrZoneSource`. `params/v1.ts`, `types.ts`,
`ewma.ts` không đổi; mọi hằng số đọc từ `TARGET_STRAIN`, `LOAD`, `HR_ZONES`, `RECOVERY.bands`,
`STRAIN.scale.max`.

## Quyết định áp và cách hiểu

- Biên ACWR theo quyết định 11/12/2026: `< 0,8` đang giảm, `0,8 ≤ ACWR ≤ 1,3` tối ưu, `1,3 < ACWR ≤ 1,5`
  cao, `> 1,5` tăng quá nhanh. So trên ACWR số thực, không làm tròn.
- Vùng nhịp tim: vùng Garmin dùng khi `hrZoneFloorsBpm` có đủ 5 ngưỡng dương, tăng dần ngặt và ngưỡng vùng
  5 < HRmax; vùng i đi từ ngưỡng i tới ngưỡng i + 1 (cùng quy ước biên chung như Karvonen 132–145, 145–158),
  vùng 5 tới HRmax. Không hợp lệ hoặc không có thì Karvonen, làm tròn nhịp/phút gần nhất. Karvonen thiếu
  nhịp nghỉ thì trả `null`. HRmax do lớp gọi chọn theo §6.1 rồi truyền vào.
- Strain mục tiêu: ngưỡng Recovery ≥ 67 (cộng 1) và dải đỏ < 34 (trần 10) so trên Recovery **đã làm tròn
  hiển thị**, theo §2.5 (dải xếp trên giá trị làm tròn). Tâm tính từ Recovery số thực. Không có ACWR thì
  không điều chỉnh theo tải. Tâm và khoảng kẹp 0–21.
- Trần: `cap` = trần nhỏ nhất trong các điều kiện đang có (10 dải đỏ, 8 ốm/mệt hoặc dấu hiệu sắp ốm), ghi
  cả khi không chạm, để phần "Vì sao" hiện được; `null` khi không có điều kiện. Trần kẹp tâm và hai cận về
  không quá trần.
- Độ đơn điệu dùng độ lệch chuẩn **tổng thể** (chia 7) của tối đa 7 ngày cuối; chuỗi ngắn hơn dùng các
  ngày đã có; độ lệch 0 (gồm 1 ngày, tuần đều, tuần toàn 0) trả `null`.
- TRIMP âm hoặc không hữu hạn: `ewmaSeries` ném `RangeError` tiếng Việt; ACWR âm, Recovery ngoài 0–100,
  HRmax ≤ nhịp nghỉ cũng ném `RangeError`.

## Kiểm thử

- Chạy thật: EWMA 7/28 trên chuỗi 8 ngày tự tính tay (cấp tính 85,7143, mãn tính 75, ACWR 1,1429), sàn
  mãn tính 10, biên ACWR 0,8 / 1,3 / 1,5 (cả hai phía), độ đơn điệu 1,3608 và trường hợp null; Strain mục
  tiêu Recovery 76, ACWR 0,82 → tâm 13,1, khoảng 11,6–14,6 (sai số `TEST_TOLERANCE.strain`), không có
  Recovery → null; vùng 2 Karvonen 132–145, vùng Garmin.
- `pnpm install`, rồi `pnpm build && pnpm lint && pnpm typecheck && pnpm test`: xanh. `scoring` 23 passed
  | 77 todo. `apps/web` lint có 1 cảnh báo có sẵn, không thuộc luồng này.
- `pnpm --filter @kinetiq/scoring load:demo`: in đúng các số trong kịch bản MT-64-01 … MT-64-13; số tay
  của MT-64-03, MT-64-04 đối chiếu thêm bằng tính riêng.

## Việc còn lại, rủi ro (cần PO xác nhận)

- **Trần làm khoảng suy biến.** Recovery 80 kèm nhật ký ốm cho tâm 8, khoảng 8–8. Đặc tả chỉ nói "Trần";
  nếu muốn khoảng có độ rộng (ví dụ 5–8, tức `[trần − 3; trần]`) cần PO chốt và ghi vào §6.5.
- **Trần 10 dải đỏ hiện không bao giờ chạm**: Recovery < 34 cho tâm ≤ 7,96, cận trên ≤ 9,46, và luật
  cộng 1 chỉ áp khi Recovery ≥ 67. Giữ đúng đặc tả; PO có thể bỏ hoặc đổi ý nghĩa.
- Độ lệch chuẩn tổng thể hay mẫu (chia 6) cho độ đơn điệu: đặc tả không nói; Foster 1998 thường tính trên
  cả tuần. Đổi sang chia 6 thì độ đơn điệu giảm khoảng 7,4%, cần ghi vào §7 nếu chọn.
- `LoadResult` không có cờ "độ đơn điệu > 2,0 kèm tải cao"; lớp khuyến nghị đọc `monotony` và
  `LOAD.monotonyHigh` để tự xét. Nếu muốn cờ trong kết quả thì cần sửa `types.ts` (ngoài phạm vi).
- `HrZoneRange` không có trường nguồn; nguồn trả ở `HrZonesResult.source`. Nếu lớp lưu cần nguồn theo từng
  vùng thì thêm vào `types.ts` (ngoài phạm vi).
- Ghép `computeLoad` → `targetStrain` (truyền `acwr`) và đọc Recovery, nhật ký, `illness_signs` là việc
  của lớp gọi (`recompute-scores` / worker), chưa làm ở luồng này.
