# Manual test #84: từ điển tên chỉ số và quy ước định dạng

Đặc tả: [`docs/design/metric-dictionary.md`](../../../docs/design/metric-dictionary.md), sinh bởi
[`docs/design/metric-dictionary.mjs`](../../../docs/design/metric-dictionary.mjs) từ `METRIC_CATALOG` của
`@kinetiq/contracts` và bộ định dạng `apps/web/src/lib/format`. AC story: từ điển **khớp `metric_catalog`**.

MT-84-01 tới MT-84-06 chạy ngay trên nhánh `feat/e5-ds-charts` (không cần database hay cổng). MT-84-07 cần
API của luồng `be-metrics-api` (đợt 2); MT-84-08, MT-84-09 cần màn Chỉ số của đợt 3.

## Chuẩn bị

1. Ở gốc worktree, Node ≥ 22.18 (Node tự bỏ kiểu khi script nạp `apps/web/src/lib/format/*.ts`):

```sh
pnpm install --frozen-lockfile
pnpm build          # script đọc packages/contracts/dist qua @kinetiq/contracts
```

2. Evidence lưu ở `plans/261212-1556-79-e5-metrics/evidence/84/`: `MT-84-NN.txt` cho lệnh và kết quả,
   `MT-84-NN.json` cho API, `MT-84-NN-402x874.png`, `…-430x932.png` cho giao diện.
3. MT-84-07: API bản build trên cổng 4953 với database `kinetiq_e5_qa` (luồng `qa-api`), đăng nhập một
   tài khoản thành viên. Lưu cookie phiên vào tệp tạm quyền 600 ngoài repo
   (`COOKIE=$(mktemp); chmod 600 "$COOKIE"`), không ghi cookie hay mật khẩu vào tệp kịch bản hay evidence;
   xoá tệp tạm khi xong. Dừng API khi xong.
4. MT-84-08, MT-84-09: web cổng 4955 như [manual test #106](./106-chart-design.md) mục Chuẩn bị (Playwright,
   hai cỡ, safe-area mô phỏng).

## Các ca

| Mã | Mục đích | Chuẩn bị, dữ liệu | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| MT-84-01 | Từ điển khớp danh mục | Bản build hiện tại | `node docs/design/metric-dictionary.mjs --check > MT-84-01.txt; echo "exit=$?" >> MT-84-01.txt` | Một dòng `KHỚP  196 mã, bảng dịch và tệp sinh ra đều khớp.`, `exit=0`, không dòng `LỆCH` |
| MT-84-02 | `--check` bắt được lệch | Bản sao làm việc, không commit | Sửa tay một ô trong `metric-dictionary.md` (ví dụ `HRV đêm qua` thành `HRV đêm`), chạy `--check`; rồi chạy script không cờ và `git diff --exit-code docs/design/metric-dictionary.md` | Lần đầu `LỆCH  metric-dictionary.md lệch với METRIC_CATALOG…`, `exit=1`; sau khi sinh lại, `git diff` sạch, `--check` thoát 0 |
| MT-84-03 | Đủ mã, không chép tay | Bản build | `node --input-type=module -e 'import { createRequire } from "node:module"; import { pathToFileURL } from "node:url"; const r = createRequire(process.cwd() + "/apps/web/package.json"); const c = await import(pathToFileURL(r.resolve("@kinetiq/contracts"))); const fs = await import("node:fs"); const md = fs.readFileSync("docs/design/metric-dictionary.md", "utf8"); const miss = c.METRIC_CODES.filter((k) => !md.includes("| \`" + k + "\` |")); console.log(c.METRIC_CODES.length, "mã;", miss.length, "thiếu", miss.join(" "));'` | `196 mã; 0 thiếu`; mỗi mã đúng một dòng ở mục 4, đúng màn, tên trùng `nameVi`, đơn vị trùng `unit` |
| MT-84-04 | Quy ước định dạng theo tiêu chí chung | Mục 2 của từ điển | Đọc bảng | Có đủ và đúng: `7g12p`, `45p`, `23:30`/`22:45`, `8.432`, `12,4`, `1,05`, `72%`, `8.432 bước`, `54 nhịp/phút`, `14,2 nhịp thở/phút`, `58 ms`, `2.140 kcal`, `5,2 km`, `5:32/km`, `+4 ms`, `−3 nhịp/phút` (U+2212), `12–14`, `48–60 ms` (gạch en), `14/11/2026`, `—` cho thiếu |
| MT-84-05 | Ví dụ từng mã và trạng thái | Mục 4 của từ điển | Đọc các dòng mẫu | `hrv.night_avg` `58 ms`, `+4 ms so với nền`; `activity_day.steps` `8.432 bước`; `sleep.stage.deep` `1g05p`; `strain.day` `12,4`; `sleep.start` `23:30`; 15 mã `unsupported` của danh mục mục 11 hiện `Thiết bị không hỗ trợ`; `workout.route` hiện `Chưa hỗ trợ bản đồ`; `sleep.hypnogram` trỏ tới cột giai đoạn ngủ; không mã nào hiện `0` thay cho thiếu |
| MT-84-06 | Bản dịch nhãn Garmin | Mục 5 của từ điển; fixture | Đọc bảng; đối chiếu với nhãn trong fixture (`NONE`, `ALIGNED`, `BALANCED`, `UNBALANCED`, `LACTATE_THRESHOLD`, `follicular`, `TEMPO`, `RECOVERY`) | Mọi mã `label` được hỗ trợ có bảng dịch (7 mã); `BALANCED` → `Cân bằng`, `follicular` → `Nang noãn` (khớp không phân biệt hoa thường), `TEMPO` → `Tempo`; bốn giai đoạn `CyclePhase` đều có; `fitness.training_status`, `device.model` ghi lý do không dịch; câu dự phòng `Chưa có bản dịch` |
| MT-84-07 | Khớp API danh mục | API cổng 4953, cookie phiên trong tệp tạm | `curl -sS -b "$COOKIE" http://localhost:4953/api/metrics/catalog > "$TMP/catalog.json"`; lưu request (che cookie) và response vào `MT-84-07.json`; so `metrics[].code`, `nameVi`, `unit`, `support`, `trend` với dòng tương ứng ở mục 4 | Status 200; 196 mã, không mã nào có trong API mà thiếu trong từ điển hay ngược lại; tên, đơn vị, hỗ trợ, xu hướng trùng từng dòng |
| MT-84-08 | Giao diện dùng đúng tên và định dạng | Màn `/chi-so/hoi-phuc`, `/chi-so/sinh-hoat`, `/chi-so/stress` với tài khoản QA 90 ngày; cả hai cỡ | Chụp `MT-84-08a/b/c-402x874.png`, `…-430x932.png` | Tiêu đề ô dùng đúng `nameVi` (`HRV đêm qua`, `Nhịp tim nghỉ`, `Bước chân`, `Căng thẳng`); số theo cột Ví dụ (`58 ms`, `8.432 bước`, `5g38p`); nhãn Garmin đã dịch (`Cân bằng`), không chữ thô `BALANCED` |
| MT-84-09 | Trạng thái `no_data`, `unsupported` trên giao diện | Tài khoản chỉ Cirqa, màn `/chi-so/the-luc`, `/chi-so/sinh-hoat`; cả hai cỡ | Chụp `MT-84-09-…png` | VO2 max hiện `Thiết bị không hỗ trợ` (chưa từng có giá trị nên `status` API là `unsupported`) (mục 1 của từ điển), không hiện `0`; Endurance Score, Hill Score hiện `Thiết bị không hỗ trợ` |

## Tổng hợp

Ghi Đạt / Không đạt và đường dẫn evidence vào `evidence/results-ui.md` (MT-84-08, 09) và
`evidence/results-api.md` (MT-84-01…07). Lệch ở từ điển hoặc bảng dịch giao lại luồng `ds-charts`; lệch
tên trong danh mục ghi vào báo cáo để phiên điều phối quyết (không sửa `@kinetiq/contracts` trong luồng
thiết kế).
