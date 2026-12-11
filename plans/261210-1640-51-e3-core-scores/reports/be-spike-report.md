# Báo cáo luồng BE: hiệu chỉnh điểm trên dữ liệu Garmin thật

Nhánh `feat/e3-be-spike` (worktree `.worktrees/be-spike`), cắt từ `feat/e3-core-scores`. Database
`kinetiq_e3_real` trên `kinetiq-postgres` (127.0.0.1:5433), giữ lại. Garmin thật, không dùng máy chủ giả
lập. Không push, không PR. Không đổi tham số nào ở `packages/scoring/src/params/v1.ts`.

## Kết quả

Đủ dữ liệu: nạp 84 ngày (19/09–11/12/2026), tính lại 84 ngày, **69 ngày đủ cả Hồi phục, Giấc ngủ, Strain**
(vượt mốc 30). Cửa sổ 30 ngày gần nhất có 29 ngày đủ ba điểm vì một ngày Garmin không trả HRV.

| Chỉ tiêu 12.3 | Mục tiêu | Kết quả (84 ngày / 30 ngày) | Đánh giá |
|---|---|---|---|
| Dải xanh / vàng / đỏ Hồi phục | 35–55 / 30–50 / 10–20% | 34,8 / 34,8 / 30,4% ; 31,0 / 37,9 / 31,0% | Xanh lệch nhẹ, vàng đạt, **đỏ lệch** |
| Spearman Hồi phục ↔ Body Battery sáng | ≥ 0,50 | 0,82 / 0,88 | Đạt |
| Giấc ngủ % trung vị | 75–90 | 86,3 / 83,9 | Đạt |
| Strain ngày ít vận động | 2–6 | 0,5 / 0,4 | Lệch (thấp) |
| Strain buổi chạy 35–55 phút | 8–12 | 4,9 (n 4) / 4,4 (n 2) | Lệch, mẫu quá nhỏ |
| Spearman Giấc ngủ ↔ `vendor_score` | không có mục tiêu | 0,50 / 0,62 | Tham khảo |
| Spearman Hồi phục ↔ cảm nhận năng lượng | ≥ 0,30 | chưa có số liệu | Chờ điền CSV |

Báo cáo đầy đủ và đề xuất: [docs/spikes/score-calibration-30d.md](../../../docs/spikes/score-calibration-30d.md).

## Đã làm

| Phần | File |
|---|---|
| Lệnh báo cáo hiệu chỉnh `scores:calibration` (thống kê thuần, đọc dưới RLS, đầu ra chỉ số tổng hợp) | `apps/worker/src/scripts/score-calibration-report.ts`, script ở `apps/worker/package.json` |
| Danh sách ca test (chỉ `it.todo`, tiêu đề tiếng Việt) | `apps/worker/src/scripts/score-calibration-report.test.ts` |
| Mẫu cảm nhận năng lượng: 69 ngày đủ điểm, cột năng lượng trống | `reports/cam-nhan.csv` |
| Báo cáo hiệu chỉnh | `docs/spikes/score-calibration-30d.md` |
| Manual test MT-68-01…07 và evidence | `manual-tests/68-calibration-spike.md`, `evidence/68-spike/` |

Script chịu được `value` và `confidence` null (bỏ qua, đếm "không tính được"); các nhánh này mới kiểm bằng
đọc mã và kiểu dữ liệu, chưa có dòng null thật vì luồng `feat/e3-be-nullable` chưa hợp nhất. File
`cam-nhan.csv` thiếu thì chỉ tiêu cảm nhận bị bỏ; đã thử đường có điền bằng một CSV giả ngoài repo (chỉ để kiểm
đường chạy, không ghi vào báo cáo).

## Điểm cần biết

- `backfill:run` chỉ nạp 28 ngày (tham số `--end-date` không có tác dụng sau khi có tiến độ), nên 56 ngày cũ
  hơn nạp bằng `sync:once` theo tám khúc 7 ngày. Lệnh sync:once xếp job `recompute-scores` vào hàng đợi mà không
  có worker chạy; điểm được tính bằng `scores:recompute`.
- Người dùng thử `owner@kinetiq.test` dùng hồ sơ tạm (năm sinh 1988, giới `unspecified`): Strain phụ thuộc
  hồ sơ này, nên đề xuất về Strain cần tính lại sau khi nhập hồ sơ thật.
- Body Battery sáng là xấp xỉ bằng `body_battery_max` của ngày.
- 8 ngày thiếu HRV hiện không có dòng Hồi phục; phần nullable do luồng khác làm.
- File `.env` của worktree chép từ `be-recompute` (đổi tên database, bỏ `GARMIN_PERSONAL_API_BASE_URL`, API
  cổng 4781); không commit. `db:setup` chạy lại với cùng mật khẩu role đã có, không đổi mật khẩu.

## Kiểm tra

`pnpm build && pnpm lint && pnpm typecheck && pnpm test` xanh (lint chỉ còn cảnh báo cũ của `apps/web`).
Quét key: không file nào trong `plans`, `docs`, `apps/worker/src` chứa key; evidence không chứa mã người dùng
thật. Đã chạy lại `scores:calibration` hai lần, đầu ra giống hệt (cùng SHA-1).

Không có tiến trình nào còn chạy (không bật API hay worker; các lệnh nạp và tính đã kết thúc). Database
`kinetiq_e3_real` được giữ.

## Việc còn mở

- Điền `reports/cam-nhan.csv` (năng lượng 1–5) rồi chạy lại để có chỉ tiêu cảm nhận.
- Backtest theo mục 12.2 trước khi đổi `c`, `trimpMinReserve` hay `a`; xem đề xuất trong báo cáo.
- Chạy lại sau khi `feat/e3-be-nullable` hợp nhất để tách "không tính được" khỏi "không có dòng".
