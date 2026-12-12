# Báo cáo luồng `ds-screens-a` (đợt 2)

Nhánh `feat/e5-ds-screens-a`, cắt từ `feat/e5-metrics` (`a7ef7bd`). Chỉ tài liệu thiết kế và manual test;
không code React, không sửa hợp đồng. Skill `ak-frontend-design` (luồng mô tả không viết code).

## Đã làm

- `docs/design/metrics-sleep.md` (#86): mục 1 **Khung màn Chỉ số (chuẩn chung)** cho sáu màn chi tiết (route,
  `?ngay=`, `?khoang=` mặc định 30, khối đầu màn một hàng, thẻ tóm tắt, mục Xu hướng có bộ chọn khoảng dính,
  danh sách chi tiết, gộp nhóm trống, trạng thái cấp màn, chỗ khác với `ds-screens-b`); màn Giấc ngủ: tám khối,
  cột giai đoạn ngủ ca 23:30 → 06:10 với `Sâu · 1g05p`, Tối nay, Ngủ trưa, sáu thẻ xu hướng, bốn nhóm chi tiết,
  ánh xạ đủ 40 mã, màn đầu (đáy cột 738 ở 402, 735 ở 430).
- `docs/design/metrics-strain.md` (#90): màn Strain tám khối (tóm tắt, hoạt động, vùng nhịp tim, nhịp tim trong
  ngày, tải luyện tập ẩn ACWR khi chưa đủ 28 ngày, bốn thẻ xu hướng), ánh xạ 14 mã, màn đầu; màn chi tiết
  hoạt động `/chi-so/hoat-dong/[id]` mười một khối (sáu ô theo loại buổi, vùng nhịp tim, ô `Chưa hỗ trợ bản đồ`,
  vùng công suất, `splitSummaries`, thời gian tốt nhất, bài sức mạnh, giáo án, chi tiết), bảng dịch loại đoạn,
  bài sức mạnh, bước giáo án, `404`, ánh xạ 53 mã, màn đầu (đáy Vùng 2 714/711). Ví dụ AC `Vùng 2 · 32p`.
- `docs/design/metrics-recovery.md` (#96): thẻ cảnh báo đúng bốn mẫu PO #94 và câu chung, thẻ tóm tắt, sáu thẻ
  xu hướng (ba thẻ có **dải nền cá nhân** lấy `baseline.low/high`), Đêm qua (HRV trong đêm, SpO2 theo giờ), nhịp
  tim cao bất thường, chi tiết có `Nhiệt độ da khi ngủ`, `Training Readiness`, `Thời gian hồi phục (Garmin)` là
  `Thiết bị không hỗ trợ`, ánh xạ 22 mã, màn đầu (đáy vùng vẽ HRV 764/761, dải nền thấy trọn).
- Manual test `86-sleep-design.md` (22 ca), `90-strain-design.md` (24 ca), `96-recovery-design.md` (22 ca): ca
  kiểm đặc tả chạy được ngay; các ca còn lại chạy trên màn thật sau đợt 3 ở 402×874 và 430×932, lượt mock và
  lượt api (`kinetiq_e5_qaui`, API 4954, web 4955), kiểm chữ, trạng thái, tương phản, vùng chạm, màn đầu, trình
  đọc màn hình, giảm chuyển động; SQL sao lưu trước, dữ liệu cho `Vùng 2 · 32p` và bốn cảnh báo.

## Tệp chính

| Tệp | Nội dung |
|---|---|
| `docs/design/metrics-sleep.md` | Chuẩn khung màn Chỉ số + màn Giấc ngủ |
| `docs/design/metrics-strain.md` | Màn Strain + chi tiết hoạt động |
| `docs/design/metrics-recovery.md` | Màn Hồi phục + thẻ cảnh báo |
| `plans/261212-1556-79-e5-metrics/manual-tests/{86-sleep,90-strain,96-recovery}-design.md` | Manual test |

## Hợp đồng thêm vào

Không. Thiết kế chỉ dùng trường có sẵn; ba chỗ dữ liệu lấy từ endpoint khác, không cần đổi hợp đồng:

- Màn Strain và chi tiết hoạt động gọi thêm `getMetricsScreen("fitness", { date })` để có `hrZoneFloors` (dòng
  `129–146 nhịp/phút · Nền hiếu khí`).
- Màn Hồi phục vẽ xu hướng `sleep.resp_avg` (màn Giấc ngủ) và `energy.vendor_max` (màn Stress) qua
  `GET /api/metrics/trend` (tra theo mã).

## Lệnh kiểm tra (gốc worktree)

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | Thoát 0 |
| `pnpm build` | Thoát 0 |
| `pnpm lint` | Thoát 0 |
| `pnpm typecheck` | Thoát 0 |
| `pnpm test` | Thoát 0 (web 63 passed, 2.072 todo; api 12 passed, 627 todo; các gói khác không đổi) |

Chạy cả trước và sau khi viết tài liệu. Không chạy tiến trình nền nào (không API, web, fake); không dùng
database.

## Lệch so với plan và lý do

- **Khung chung khác bản đầu của `ds-screens-b`** (bảng ở `metrics-sleep.md` §1.7, cần phiên điều phối chốt):
  tôi giữ `h1` và bộ chọn ngày **cùng một hàng** (khối đầu ở 234), vì tách hai hàng như `metrics-stress-energy.md`
  (khối đầu ở 278) đẩy đáy cột giai đoạn ngủ xuống 782 và đáy vùng vẽ HRV xuống 808, cả hai quá 776 nên mất AC
  #86, #96 trên màn đầu. Đã nhận theo `ds-screens-b`: bộ chọn khoảng dính `sticky top-(--header-total) bg-bg py-2`
  (khe trước và sau đổi từ 12 thành 4 để chiều cao mục không đổi), chữ lỗi chung `Không tải được dữ liệu`, chữ
  đang tải `Đang tải <tên màn>…`, prop `headingLevel`, `Suspense` cho thẻ dưới màn đầu.
- **Không vẽ xu hướng cho mọi mã có xu hướng** trên ba màn này (6, 4, 6 thẻ); mã còn lại hiện số trong ngày ở
  danh sách. AC "mỗi chỉ số có xu hướng 7/30/90" là của #99, không phải #86, #90, #96; vẽ hết sẽ hơn 4.000px mỗi
  màn.
- **Ô `Chưa hỗ trợ bản đồ` đặt sau vùng nhịp tim**, không đầu màn: số buổi tập quan trọng hơn ô không có bản đồ,
  và giữ hàng `Vùng 2` trong màn đầu. Ô có ở mọi buổi (kể cả sức mạnh) theo charts §8.
- **Bài sức mạnh ghi `4 hiệp · 32 lần`** (tổng), không `4 hiệp × 8 lần` như ví dụ của `metric-dictionary.md`:
  hợp đồng chỉ trả tổng `reps`, chia ra sẽ sai khi các hiệp không đều.
- **Mép dải nền lấy `baseline.low/high`**, không `μ ± σ` như câu ở charts §4.4: plan đã thêm `low`, `high` vì dải
  HRV lệch. Chú giải HRV fixture thành `49–60 ms` (charts ví dụ `48–60 ms`).

## Phát hiện cho luồng khác

| Vấn đề | Ảnh hưởng | Đề xuất, giao |
|---|---|---|
| `RecommendationAlert` của `illness` có `series: []`, không có số dấu hiệu, nên không điền được `{n}` trong mẫu PO `Hôm nay có {n} chỉ số cùng lệch khỏi mức nền.` | Thẻ `Nhiều chỉ số cùng lệch nền` không dựng đúng chữ PO; MT-96-06 ca 20/11 ghi Chặn | Thêm trường tuỳ chọn (ví dụ `signCount`) vào `RecommendationAlert` hoặc `RecoveryScreenResponse`; phiên điều phối quyết định, `be-metrics-api` làm. Không bịa số |
| Mẫu `illness` có chữ `Hôm nay` cố định | Xem ngày cũ sẽ ghi sai | PO chốt: giữ nguyên hay thay bằng `Ngày 20/11` |
| `recoveryScreenAlertFixture`: chuỗi `58 → 52 → 49` với `baseline: 58`, ngày đầu bằng nền nên không thể là "thấp hơn nền 3 ngày" | Ảnh mock hiện `58 → 52 → 49 ms · nền 58 ms`, mâu thuẫn | Sửa fixture (chỉ thêm/sửa dữ liệu mẫu, luồng sở hữu contracts) |
| Mock: kịch bản `alert` không đổi màn Chỉ số sang `recoveryScreenAlertFixture` | Không chụp được thẻ cảnh báo bằng mock; MT-96 dùng SQL lượt api | `fe-recovery-body` nối `alert` → `{ ...metricScreenFullFixtures, recovery: recoveryScreenAlertFixture }` trong mock (chỉ thêm) |
| Fixture vùng nhịp tim cho `Vùng 2 · 24p` (màn) và `9p` (buổi chạy), không có ca `32p` | AC #90 kiểm bằng SQL trên `activities.hr_zone_2_seconds` (MT-90-04) | Nếu API đọc vùng từ bảng khác, `be-metrics-api` báo tên bảng; hoặc thêm fixture `32p` |
| charts §7: ví dụ hàng 15/32/22/13/3 nhưng dòng mặc định `Tổng 1g17p` (đúng là `1g25p`) | Lệch nhỏ trong tài liệu | `ds-charts` sửa |
| Mẫu PO `rhr_high_streak` dùng `bpm`, cả màn dùng `nhịp/phút` | Hai đơn vị trên cùng màn | Giữ đúng chữ PO; PO cân nhắc đổi thành `nhịp/phút` |

## Câu hỏi còn mở

1. Chốt khung màn Chỉ số: một hàng (`h1` + bộ chọn ngày, chuẩn này) hay hai hàng (bản đầu `ds-screens-b`)?
2. Thêm số dấu hiệu cho cảnh báo `illness` vào hợp đồng, và chữ `Hôm nay` của mẫu khi xem ngày cũ.
3. PO có muốn đổi `bpm` thành `nhịp/phút` trong mẫu `rhr_high_streak` cho đồng nhất không.
