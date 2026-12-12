# Báo cáo luồng `ds-charts` (đợt 1)

Nhánh `feat/e5-ds-charts`, cắt từ `feat/e5-metrics` (`0673ea3`). Story #106 (P0, biểu đồ dùng chung) và
#84 (từ điển tên chỉ số). Chỉ tài liệu thiết kế, token, script kiểm; không component React, không đổi
`@kinetiq/contracts`.

## Đã làm

- **Đặc tả biểu đồ** [`docs/design/charts.md`](../../../docs/design/charts.md): vòng điểm biến thể `sm`
  56px, bộ chọn `7 ngày | 30 ngày | 90 ngày`, biểu đồ xu hướng (cột hoặc đường, dải nền μ±σ, điểm hôm nay,
  ngày thiếu không nối, lớp giai đoạn chu kỳ), đường cong 24 giờ (Căng thẳng theo khối 10 phút, Năng
  lượng theo dải, chuỗi Garmin; khoảng ngủ, Vận động, Không đo, đường "Bây giờ"), cột giai đoạn ngủ (chạm
  hiện `Sâu · 1g05p`), thanh vùng nhịp tim (`Vùng 2 · 32p`), ô `Chưa hỗ trợ bản đồ`. Mỗi thành phần có
  giải phẫu, số đo px ở 402 và 430, token, sáu trạng thái, câu đọc tiếng Việt, chạm và bàn phím,
  chuyển động và bản giảm chuyển động. Mục 11 liệt kê nội dung trang mẫu `/thu-bieu-do` cho `fe-charts`.
- **Token mới** trong `apps/web/src/styles/tokens.css`: `stress-rest`, `stress-low`, `stress-medium`,
  `stress-high`, `activity`, `unmeasured`, `energy-full`, `energy-good`, `energy-low`, `energy-depleted`,
  `chart-baseline`. Hậu tố trùng `STRESS_BANDS`, `ENERGY_BANDS` để FE ghép lớp không cần bảng ánh xạ.
  Thêm 7 `it.todo` trong `tokens.test.ts`.
- **Tương phản**: mở rộng `allowedPairs()` của `docs/design/contrast-check.mjs` (dải làm chữ ≥ 4,5:1 trên
  bốn nền; dải trên `ring-track`; Vận động, Không đo ≥ 3:1; mọi nét dữ liệu và mép dải trên
  `chart-baseline`), thêm bảng "Dải Căng thẳng và Năng lượng không chỉ dựa vào màu"; sinh lại
  `contrast-report.md`: 135 cặp, 135 đạt (trước 69).
- **Từ điển** [`docs/design/metric-dictionary.md`](../../../docs/design/metric-dictionary.md) do
  [`metric-dictionary.mjs`](../../../docs/design/metric-dictionary.mjs) sinh: 196 mã theo màn (tên, đơn vị
  API, định dạng, ví dụ, so với nền, nguồn, hỗ trợ, xu hướng, nằm ở đâu), quy ước định dạng, dải Căng
  thẳng/Năng lượng, bản dịch 7 mã nhãn chữ Garmin. Ví dụ lấy từ giá trị fixture, định dạng bằng chính
  `apps/web/src/lib/format` (script nạp tệp `.ts` qua type stripping của Node và một hook phân giải đuôi).
  `--check` báo lệch tệp sinh ra, mã nhãn/danh sách/chuỗi thiếu bảng, nhãn fixture chưa dịch, khoá dải
  lệch enum contracts.
- **Manual test** [`106-chart-design.md`](../manual-tests/106-chart-design.md) (28 ca, ảnh 402×874 và
  430×932 trên `/thu-bieu-do`), [`84-metric-dictionary.md`](../manual-tests/84-metric-dictionary.md) (9 ca).

## Tệp chính

| Tệp | Nội dung |
|---|---|
| `docs/design/charts.md` | Đặc tả thư viện biểu đồ (mới) |
| `docs/design/metric-dictionary.md`, `.mjs` | Từ điển sinh tự động và script sinh/kiểm (mới) |
| `apps/web/src/styles/tokens.css` | 11 token màu biểu đồ |
| `apps/web/src/styles/tokens.test.ts` | 7 `it.todo` cho token biểu đồ |
| `docs/design/contrast-check.mjs`, `contrast-report.md` | Cặp mới, bảng dải, báo cáo sinh lại |
| `plans/…/manual-tests/106-chart-design.md`, `84-metric-dictionary.md` | Kịch bản kiểm tay |

Hợp đồng thêm vào: không.

## Lệnh kiểm tra (gốc worktree)

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | Thoát 0 |
| `pnpm build` | Thoát 0 |
| `pnpm lint` | Thoát 0; một cảnh báo có sẵn ở `apps/web` (directive eslint-disable thừa, không thuộc luồng này) |
| `pnpm typecheck` | Thoát 0 |
| `pnpm test` | Thoát 0; web 63 passed, 2.070 todo (thêm 7); các gói khác không đổi |
| `node docs/design/contrast-check.mjs` | 135 cặp, 135 đạt, thấp nhất 3,17:1 (`border-strong` có sẵn); thấp nhất trong cặp mới 3,50:1 (`unmeasured` trên `surface-pressed`) |
| `node docs/design/metric-dictionary.mjs --check` | `KHỚP  196 mã…`, thoát 0; thử sửa tay một ô thì thoát 1 với dòng `LỆCH` |

Không chạy tiến trình nền nào (không web, API, fake), không dùng database.

## Lệch so với plan và lý do

- **Màu dải Căng thẳng gần màu Hồi phục.** Spec §16.2 cho Căng thẳng "vàng nhạt" và "đỏ cam", trong khi
  design guidelines dành vàng, đỏ cho Hồi phục. Chọn `stress-low` vàng cát nhạt `#f2d38c` và `stress-high`
  đỏ cam `#f5743a`, khác rõ `recovery-fair`, `recovery-low`, để giữ thang giống Garmin như Spec yêu cầu;
  dải còn đọc được từ trục 0–100 và chữ, nên màu không là tín hiệu duy nhất.
- **Không cập nhật `docs/design-guidelines.md`** vì nằm ngoài danh sách tệp của luồng; bảng màu §2.1 và
  bảng nguồn ở đầu tệp chưa có token biểu đồ và liên kết `charts.md`, `metric-dictionary.md`. Đề nghị
  phiên điều phối hoặc luồng `fe-charts` thêm hai dòng.
- **`clock`, `distance`, `pace`, chênh thời lượng chưa có hàm trong `@/lib/format`.** Script định nghĩa kết
  quả mong đợi (`23:30`, `5,2 km`, `5:32/km`, `−1g05p`); `fe-charts` cần thêm hàm cho ra đúng chuỗi đó.
- **Bản dịch nhãn Garmin nằm trong `metric-dictionary.mjs`** (xuất `LABELS_VI`, import không ghi tệp).
  Web cần một module thời chạy (ví dụ `apps/web/src/lib/metrics/labels-vi.ts` do `fe-charts` sở hữu);
  nên để `--check` so module đó với `LABELS_VI` khi nó có.
- **Không dựng mẫu hình ảnh**: không được viết component, nên chưa chụp được 402×874 và 430×932; các ca
  chụp ở MT-106-04…28 chạy sau khi `fe-charts` dựng `/thu-bieu-do`.

## Danh mục: chỗ thiếu hoặc nên sửa (không sửa contracts, ghi để phiên điều phối quyết)

| Mã | Vấn đề | Đề nghị |
|---|---|---|
| `sleep.score` | `unit: "%"` nên từ điển định dạng `84%`, nhưng `ScoreRing` và `score-bands.md` chỉ ghi `%` cho Hồi phục | Đổi `unit` thành `null`, hoặc ghi rõ từ điển là ngoại lệ |
| `activity_day.intensity_min.*`, `workout.intensity_min.*`, `activity_day.intensity_min.goal` | `format: "integer"` đơn vị `phút` cho ra `34 phút`, lệch quy ước thời lượng `45p` | Đổi sang `duration` |
| `workout.feel` | Garmin thường trả 0, 25, 50, 75, 100 (năm mức cảm giác, cần đối chiếu `raw_payloads`); `integer` hiện `75` không có nghĩa với người dùng | Đổi sang `label` và thêm bảng dịch, hoặc giữ số kèm thang |
| `workout.rpe` | Garmin thường lưu RPE nhân 10 (10–100, cần đối chiếu `raw_payloads`); fixture ghi `6` | `be-ingest` chốt thang (chia 10 khi chuẩn hoá) |
| `stressDayFullFixture.gaps` | Không có khoảng `sleep` dù chuỗi bắt đầu 06:10; biểu đồ phải lấy khoảng ngủ từ màn Giấc ngủ | `be-derived` trả `gaps` loại `sleep` |
| `circadian.alignment_status`, `stress.qualifier`, `hrv.vendor_status`, `workout.te_label`, `zones.method`, `sleep.breathing_disruption` | Tập giá trị thô của Garmin mới thấy một phần trong fixture; bảng dịch bổ sung theo giá trị Garmin đã biết | Luồng `be-ingest` liệt kê giá trị thật từ `raw_payloads` (đếm theo nhãn, không xuất dữ liệu cá nhân) rồi đối chiếu `LABELS_VI` |

## Câu hỏi còn mở

- Phiên điều phối duyệt hai màu `stress-low`, `stress-high` (gần dải Hồi phục nhưng khác hex, theo Spec
  §16.2) hay muốn thang khác.
- Mặc định bộ chọn khoảng là `30 ngày` và giữ trên URL `?khoang=`; màn nào cần mặc định khác thì luồng
  `ds-screens-*` ghi rõ.
- Ai sở hữu module dịch nhãn Garmin thời chạy (`fe-charts` hay luồng màn) và có nối vào `--check` không.
