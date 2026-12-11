# Báo cáo luồng `be-recovery` (#58): điểm Hồi phục và trần an toàn

Nhánh `feat/e3-be-recovery`, ngày 11/12/2026. Kịch bản kiểm thử:
[manual-tests/58-recovery.md](../manual-tests/58-recovery.md).

## Đã làm

| Tệp | Nội dung |
|---|---|
| `packages/scoring/src/recovery.ts` | `computeRecovery(input)` theo §4.1–§4.4; `illnessSignsForDay(day, baselines)` (§9, dấu hiệu theo ngày); `recoveryBand(value)` xếp dải trên số đã làm tròn; kiểu `RecoveryInput`, `RecoveryBaselines`, `IllnessSign` |
| `packages/scoring/src/recovery.test.ts` | 4 test chạy thật, 25 `it.todo` tiếng Việt |
| `packages/scoring/src/scripts/recovery-demo.ts`, `scripts/fixtures/recovery-sample.json` | Lệnh `pnpm --filter @kinetiq/scoring recovery:demo`, 12 ca MT-58-01 … MT-58-12 |
| `packages/scoring/src/index.ts` | Thêm `export * from "./recovery.js";` |
| `packages/scoring/package.json` | Thêm script `recovery:demo` (tsc rồi node, cùng khuôn `baseline:demo`) |

Không sửa `params/v1.ts`, `types.ts`, `baseline.ts`, `validate.ts`.

## Hợp đồng `computeRecovery`

Đầu vào:

- `day`: kết quả `validateDay` của ngày D (dùng `mainSleepValid`, `hrvNightMs`, `restingHrBpm`,
  `respirationBrpm`, `flags`).
- `baselines`: `BaselineStats` của `lnHrv` (đơn vị ln ms), `restingHr`, `respiration`.
- `sleepPct`: Giấc ngủ % đêm qua (số thực), `null` thì bỏ thành phần giấc ngủ.
- `journalSick`: mặc định `false`.

Kết quả `RecoveryResult`: `value` (số thực 1–99, đã áp trần) hoặc `null`; `band` theo số làm tròn;
`stage`; `z`; `cap`; `components` luôn đủ bốn mục `hrv` (ms, nền e^μ), `restingHr` (bpm), `sleep` (pct,
nền `null`), `respiration` (brpm), mỗi mục có `z`, `weight`, `contribution` = w·z/Σw (Σw chỉ trên thành
phần hợp lệ); `flags`.

## Cách hiểu đã áp (cần PO xác nhận nếu khác)

- **Không có điểm** khi: giấc ngủ chính không hợp lệ, thiếu HRV, hoặc nền HRV còn học (n < 7, `stage =
  learning`, không thêm cờ vì `ScoreFlag` không có mã cho trạng thái này). Không có giấc ngủ chính nào
  thì thêm cờ `no_main_sleep`; có nhưng dưới 180 phút thì giữ `main_sleep_too_short` từ `validateDay`.
  Cả hai ca đều có `missing_hrv` (cùng quy ước của `validateDay`).
- **Thành phần phụ** (nhịp nghỉ, nhịp thở) bị bỏ, kèm cờ `*_component_skipped`, khi số đo không hợp lệ
  **hoặc** nền của chỉ số đó còn học (n < 7).
- **Giai đoạn của điểm** = nền non nhất trong các thành phần đã dùng; `provisional` thì gắn cờ
  `provisional`. Ví dụ HRV đủ 14 đêm nhưng nhịp nghỉ mới 9 đêm → "Tạm tính".
- **z nhịp thở**: dùng z đã kẹp ±3 (§2.2) rồi mới trừ 1σ, nên z_rr ∈ [−2, 0]. Đặc tả §4.1 viết
  `(x − μ)/σ` không kẹp; hai cách chỉ khác khi nhịp thở cao hơn nền > 3σ.
- **Trần**: ghi `cap` (trần thấp nhất) và cờ `cap_*` cho mọi điều kiện thoả, kể cả khi điểm trước trần đã
  thấp hơn trần, để phần "Vì sao" luôn nêu điều kiện. `value = min(điểm, trần)`.
- **Dấu hiệu sắp ốm** (§9, tính trên chính ngày D, không cần chuỗi): `hrv_low` (z_hrv ≤ −1,0),
  `rhr_high` (rhr ≥ μ + max(2σ, 5)), `resp_high` (resp ≥ μ + 1,5); ≥ 2 → trần 40. Ngưỡng đọc từ `ALERTS`.
- **Nhiệt độ da**: không có trong gói Personal, theo phase-03 v1 bỏ cả dấu hiệu `temp_high` lẫn trần 50
  theo nhiệt độ; cờ `cap_skin_temp` chưa bao giờ được gắn. Vì vậy "≥ 2 trong 4" thực tế là "≥ 2 trong 3".
- Thiết bị nguồn không là đầu vào của công thức; cùng số đo cho cùng kết quả (test Cirqa/Fenix so
  `toEqual` toàn bộ kết quả).

## Kiểm thử

- `recovery.test.ts`: test vector §13 (75,7 → 76% xanh; 14,7 → 15% đỏ, sai số ±0,5, kèm z từng thành
  phần), Cirqa và Fenix cho cùng kết quả, trần 40 khi có hai dấu hiệu (điểm trước trần khoảng 85,9).
  Đầu vào đi qua `validateDay` như lớp gọi thật; nền dựng thẳng `BaselineStats`.
- `pnpm install`, `pnpm build && pnpm lint && pnpm typecheck && pnpm test`: xanh. `scoring` 18 passed |
  78 todo. `apps/web` lint có 1 cảnh báo có sẵn, không thuộc luồng này.
- `pnpm --filter @kinetiq/scoring recovery:demo`: in đúng số trong kịch bản (MT-58-01 … MT-58-12).

## Việc còn lại, đề xuất sửa tệp ngoài phạm vi

- `types.ts`: không có cờ cho "đang học" ở Hồi phục; hiện suy ra từ `stage = learning`. Nếu màn hình cần
  cờ riêng thì thêm mã `learning` vào `ScoreFlag`.
- `params/v1.ts`: `RECOVERY.caps.skinTemp` và `skinTempCapDeltaC`, `ALERTS.tempHigh` chưa được dùng (không
  có dữ liệu nhiệt độ da). Giữ để khi có nguồn khác.
- `index.test.ts` còn `it.todo` cũ về Hồi phục (trùng ý với `recovery.test.ts`); không thuộc tệp sở hữu.
- `recompute-scores` chưa gọi `computeRecovery`; việc nối thuộc phase-04.
