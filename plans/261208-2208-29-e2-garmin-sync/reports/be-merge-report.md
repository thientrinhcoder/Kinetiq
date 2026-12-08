# Báo cáo luồng `be-merge` (#41)

Ngày 08/12/2026 · nhánh `feat/e2-be-merge` · database `kinetiq_e2_merge` (5433) · máy chủ giả lập
cổng 4642 · trạng thái: xong, commit cục bộ, chưa merge. Story #41 "[BE] Gộp dữ liệu hai thiết bị của
cùng một người". AC: khoảng thời gian trùng không bị tính Strain hai lần. Quy tắc:
[docs/garmin-multi-device-rules.md](../../../docs/garmin-multi-device-rules.md) (chốt ở #40).

## Đã giao

| Tệp | Việc |
|---|---|
| `packages/sources/src/garmin/merge-devices.ts` | Hàm thuần: `mergeHrSamples`, `napUnionSeconds`, `activityOverlapSeconds`, `isDuplicateActivity`, `comparePrimaryPriority`, `selectPrimaryActivities`, `activityZoneSeconds`, `primaryZoneWeights`, `physiologicalDayWindow`, `strainInputForDay`; hằng `DUPLICATE_OVERLAP_RATIO`, `VALID_HR_BPM`, `MAX_SAMPLE_GAP_SECONDS`, `ACTIVITIES_ONLY_LABEL`. Xuất trong `index.ts` |
| `packages/sources/src/garmin/normalize.ts` | Mẫu nhịp tim gộp qua `mergeHrSamples` (thay vòng lặp riêng; hành vi không đổi). Nhóm Garmin đã gộp lấy nguyên; mọi `activityId` vẫn lưu |
| `apps/worker/src/sync/strain-input.ts` | `readStrainInput(db, { userId, source, date })`: đọc `sleeps` (giờ dậy D, D + 1), `hr_samples`, `activities` của ngày sinh lý trong `withUserContext`, áp `strainInputForDay` |
| `apps/worker/src/scripts/strain-input-show.ts`, `cli-args.ts` | Lệnh `strain-input:show` và `parseStrainInputArgs` |
| `tools/garmin-fake/src/overlap-activity.ts`, `modes.ts`, `server.ts`, `data-store.ts`, `README.md` | Chế độ `overlap-activity` (chỉ thêm; mặc định tắt) |
| `*.test.ts` | `it.todo`: 58 trong `merge-devices.test.ts` (gồm 10 ca bắt buộc mục 8 dạng cho/khi/thì), 9 `strain-input.test.ts`, 7 thêm ở `cli-args.test.ts`, 10 `overlap-activity.test.ts`, 2 ở `modes.test.ts`; sửa 1 todo cũ ở `packages/sources/src/index.test.ts` ("tách theo deviceId" trái quy tắc N1) |
| [manual-tests/41-merge-devices.md](../manual-tests/41-merge-devices.md) | MT-41-01 … MT-41-08 |

`apps/worker/package.json`: thêm script `strain-input:show`; `src/index.ts` thêm một dòng `export`.
Không sửa `packages/contracts`, `packages/db` (không migration), `apps/api`, `apps/web`,
`apps/worker/src/handlers`, `apps/worker/src/schedule`.

## Quyết định hiện thực

- **Chọn lúc đọc, không đổi lược đồ** (mục 4.3 bước 3). `selectPrimaryActivities` là hàm dùng chung cho
  danh sách buổi tập (API sau này) và tầng tính điểm E3. Trả mỗi buổi kèm `isPrimary`, `duplicateOf`,
  sắp theo giờ bắt đầu rồi `activityId`.
- **Gom nhóm tham lam theo thứ tự ưu tiên**, không theo thành phần liên thông: buổi ưu tiên nhất chưa
  bị nhận là bản ghi chính và nhận các buổi trùng ≥ 50% với **chính nó**. Chuỗi A~B~C (A không trùng C)
  cho A và C cùng là bản ghi chính; phần giao A–C (nếu có) được trừ bằng hệ số ở `primaryZoneWeights`.
  Gom liên thông sẽ bỏ C dù thời gian của C không nằm trong A, tức tính thiếu.
- **Trùng cần giao thật** (`overlap > 0`): buổi thời lượng 0 không trùng buổi nào (nếu không, điều kiện
  `giao ≥ 50% × 0` luôn đúng).
- **`activityId` so như số** (BigInt) khi là chuỗi số, để "id nhỏ hơn" đúng với id Garmin.
- **Hệ số giao < 50%** tính trên **hợp** các bản ghi chính bắt đầu trước, nên ba buổi chồng nhau không
  trừ một khoảng hai lần.
- **`strainInputForDay`**: mẫu hợp lệ là 30–230 (mục 3.1 đặc tả); có ≥ 1 mẫu hợp lệ → `source:
  "hr_samples"` chỉ mang mẫu và `sampleSeconds` (Δt tới mẫu kế, tối đa 5 phút, mục 6.2); không có →
  `source: "activities"`, nhãn "Chỉ tính buổi tập", giây theo vùng của bản ghi chính đã nhân hệ số; bản
  ghi chính không có vùng bị bỏ khỏi đầu vào. Không có cả hai → `source: "none"`. Kiểu trả về là union
  nên không thể mang cả mẫu lẫn giây theo vùng.
- **Ngày sinh lý** (`physiologicalDayWindow`, mục 2.1): `[giờ dậy D, giờ dậy D + 1)`, thiếu giấc ngủ
  chính thì mốc 04:00 giờ Việt Nam. Đặt ở `@kinetiq/sources` để E3 dùng lại.
- **Ngủ trưa**: `napUnionSeconds` (hợp các giấc, trừ phần trong giấc ngủ chính) có cho ca bắt buộc
  2.100 giây, nhưng đồng bộ chưa kéo `sleep-summaries` nên chuẩn hoá vẫn lưu `napTimeSeconds` của Garmin
  (mục 4.2 bước 1). Hàm chờ tầng tính điểm khi cần từng giấc.
- **Chế độ `overlap-activity`** chèn sau mỗi buổi một bản `stop_watch` theo đúng MT-40-14 (id + 10¹²,
  `distance = 0`, sớm 2 phút, dài hơn 7 phút, giây theo vùng giữ nguyên). Áp trước phân trang; đặt qua
  `/__fake/mode` như chế độ lỗi, kết hợp được với chúng.

## Chữ ký cho E3 và API danh sách buổi tập

```ts
import {
  selectPrimaryActivities, strainInputForDay, physiologicalDayWindow, primaryZoneWeights,
  type ActivitySelection, type StrainDayInput, type MergeableActivity,
} from "@kinetiq/sources";

// Dòng `activities` từ DB và `NormalizedActivity` đều thoả MergeableActivity.
selectPrimaryActivities<T extends MergeableActivity>(xs: Iterable<T>): ActivitySelection<T>[];
strainInputForDay<S extends { ts: Date; bpm: number | null }, T extends MergeableActivity>(
  hrSamples: Iterable<S>, activities: Iterable<T>): StrainDayInput<S, T>;
physiologicalDayWindow(date: string, wakeOfDay: Date | null, wakeOfNextDay: Date | null): { start: Date; end: Date };

// apps/worker
readStrainInput(db, { userId, source, date }): Promise<{ date; window; boundary; input: StrainDayInput }>;
```

E3 chỉ cần áp TRIMP (mục 6.2) lên `input.samples` hoặc lên `input.zoneSeconds` (dự phòng theo vùng)
rồi thang 0–21; không cần biết về thiết bị.

## Kiểm chứng (chạy thật, máy chủ giả lập 4642)

Mọi `sync:once` in `Nguồn garmin: http://127.0.0.1:4642`. Không chép số đo sức khoẻ vào đây.

| Ca | Kết quả |
|---|---|
| Chuẩn bị | `db:setup`, `migrate`, `queue:migrate` trên `kinetiq_e2_merge`; hai người `mt41-owner`, `mt41-other`, key thử lưu mã hoá |
| MT-41-01 spike, chế độ mặc định | `sync:once` 16/10–09/11 rồi 10–14/11: 18 buổi; 30 ngày sinh lý 16/10–14/11: 14 ngày có buổi tập, tổng 18 buổi, 18 bản ghi chính, 0 bị loại, mọi ngày nguồn `hr_samples` (khớp spike: 0 cặp buổi chồng nhau) |
| MT-41-02 ngày có mẫu (12/11) | `Buổi tập: 1 · bản ghi chính: 1 · bị loại vì trùng: 0`, nguồn `hr_samples`, 721 mẫu hợp lệ |
| MT-41-03 `overlap-activity` | `activities 12` (6 gốc + 6 chèn); 12/11: `Buổi tập: 2 · bản ghi chính: 1 · bị loại vì trùng: 1`, vẫn 721 mẫu, cùng số giây có nhịp, tổng giây vùng tham khảo bằng trước khi chèn; 14/11: `4 · 2 · 2` |
| MT-41-04 xoá 721 mẫu của ngày 12/11 | nguồn `activities` nhãn "Chỉ tính buổi tập", một dòng hệ số (bản ghi chính, hệ số 1), tổng giây vùng bằng tổng một buổi (không gấp đôi) |
| MT-41-05 `renormalize --compare` | ở chế độ chèn trước khi xoá: `Giống hệt`, exit 0; sau khi xoá: lần 1 `KHÁC ở: hr_samples` exit 1 (khôi phục 2432 → 3153 dòng), lần 2 exit 0 |
| MT-41-06 tắt chế độ | dự phòng 12/11 `Buổi tập: 1 · … bị loại vì trùng: 0`, tổng giây vùng bằng MT-41-04 |
| MT-41-07 RLS | `mt41-other` ngày 12/11: `Buổi tập: 0 …`, nguồn không có, exit 0 |
| MT-41-08 lỗi tham số | ngày sai dạng, thiếu `--date`, tham số lạ `--from`: lời tiếng Việt/`Unknown option`, exit 1 |
| Hàm thuần | Chạy trực tiếp bằng Node trên ví dụ trong quy tắc: chạy 05:30–06:20 (8.200 m) với `stop_watch` 05:28–06:25 → chạy là chính; giao 20/60 phút → cả hai chính, hệ số buổi sau 2/3; ngủ trưa 12:40–13:15 và 12:42–13:10 → 2.100 giây; ts 05:32 148 rồi 151 → giữ 151, bỏ null |

Cổng kiểm ở gốc worktree: `pnpm lint`, `pnpm typecheck`, `pnpm test` (sources 194 todo, worker 142, garmin-fake 58), `pnpm build` đều mã thoát 0. Máy chủ giả lập đã dừng theo PID, cổng 4642 trống.

## Lưu ý cho phiên điều phối

- **Đồng bộ không xoá buổi đã biến mất khỏi Garmin** (có từ #37): `syncUser` chỉ upsert. Ở MT-41-06,
  sau khi tắt chế độ chèn, `sync:once` ghi 6 buổi nhưng bảng vẫn 12 dòng tới khi chạy `renormalize`.
  Ngoài đời: người dùng xoá buổi trùng trên Garmin Connect thì Kinetiq vẫn giữ (dù `selectPrimaryActivities`
  vẫn loại nó khỏi Strain nếu nó trùng). Đề xuất cho #46/late-data: trong `normalizeStoredRange`, xoá
  dòng `activities` của khoảng không còn trong bản thô (hoặc dùng `deleteNormalizedRange` trước khi ghi).
- **Giây theo vùng của Garmin có thể lớn hơn `duration`** (thấy ở buổi `indoor_cardio` 12/11 của spike).
  Kinetiq lưu nguyên (mục 4.8 bước 2); E3 cần biết khi dùng dự phòng.
- Thứ tự ưu tiên khiến bản `stop_watch` dài hơn thắng buổi gốc không có quãng đường (12/11, 14/11 khi
  bật chế độ). Đúng quy tắc PO; với buổi có quãng đường (`running`) buổi gốc thắng như MT-40-14.
- MT-40-13, MT-40-14 có thể chạy bằng chế độ `overlap-activity` và `strain-input:show` (MT-41-03, 04).
- `queue:migrate` chỉ build `@kinetiq/db`; khi `dist` của `@kinetiq/sources` cũ thì `tsc` của worker
  báo thiếu export. Chạy `pnpm --filter "@kinetiq/worker^..." build` trước (đã ghi trong MT-41).
