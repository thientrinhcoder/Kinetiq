# Báo cáo luồng `fe-explain` (#69, phần giao diện)

Nhánh `feat/e3-fe-explain`, cắt từ `feat/e3-core-scores` tại `5ec6053`. Ngày 10/12/2026.

## Kết quả

| Giao | Tệp |
|---|---|
| Route `/diem/[ngay]/[loai]` (`hoi-phuc`, `giac-ngu`, `strain`; ngày `YYYY-MM-DD` có thật, sai → `notFound()`) | `apps/web/src/app/diem/[ngay]/[loai]/page.tsx` |
| Màn giải thích (chỉ trình bày) | `apps/web/src/components/score-explain/score-explain.tsx` |
| Mục "Vì sao" | `components/score-explain/why-section.tsx` |
| Giấc ngủ: nhu cầu bốn phần, chỉ số phụ, giờ nên đi ngủ | `components/score-explain/sleep-details.tsx` |
| Strain: từng buổi tập, Strain mục tiêu, tải 7/28 kèm nhãn | `components/score-explain/strain-details.tsx` |
| Khung mục, hàng nhãn–giá trị | `components/score-explain/explain-section.tsx` |
| Hàm thuần đổi thành phần, cờ, trần, tải thành câu tiếng Việt | `apps/web/src/lib/scores/explain.ts` (12 test chạy thật + `it.todo`) |
| Lối tải dữ liệu duy nhất `loadScoreDay(date): Promise<ScoreDay>` | `apps/web/src/lib/scores/load-score-day.ts` |
| Mẫu dữ liệu và `?mau=` | `apps/web/src/lib/scores/score-samples.ts` |
| Phân tích đường dẫn, `scoreExplainHref` | `apps/web/src/lib/scores/score-route.ts` |
| Tab "Hôm nay" sáng ở `/diem/…` | `apps/web/src/lib/navigation/nav-items.ts` |
| Kịch bản manual test | [`manual-tests/69-score-explain.md`](../manual-tests/69-score-explain.md), `MT-69-01` … `MT-69-13` |
| Tự kiểm | [`fe-explain/`](./fe-explain/): `tu-kiem-do.json`, bốn ảnh toàn trang |

AC "mỗi điểm có phần Vì sao nêu các thành phần": cả ba màn có mục "Vì sao" (lời dẫn cách tính, mỗi
thành phần một câu như "HRV đêm qua 61 ms, cao hơn nền 3 ms", chiều tác động "Kéo điểm lên/xuống
(nhiều)", "Trọng số 50% · đóng góp +0,25"). Khi chưa có điểm, mục này nói vì sao chưa có (đang học nền,
thiếu HRV). Mỗi màn còn có cờ chất lượng bằng lời, trần an toàn (Hồi phục, Strain mục tiêu) và dòng
`algo_version 1.1.0`.

`?mau=` nhận `du` (mặc định), `thap`, `dang-hoc`, `tin-cay-thap` (bốn fixture của hợp đồng),
`thieu-hrv`, `tran-an-toan` (dựng thêm trong web qua `ScoreDaySchema.parse`, vì hợp đồng chưa có fixture
cho hai ca này và luồng không được sửa `packages/*`).

## Sửa theo đặc tả §3.1 và đổi màu vòng điểm

- `score-state.ts` cũ coi `missing_hrv` là lý do "Độ tin cậy thấp" và trang thử có mẫu "Hồi phục 31%,
  độ tin cậy thấp: thiếu HRV", tức có điểm nhưng kém tin cậy. Đặc tả §3.1 nói thiếu HRV thì **không
  tính** Hồi phục. Đã thêm trạng thái `{ kind: "unscored", reasons }` (cờ `missing_hrv`,
  `main_sleep_too_short` khi `value = null` ngoài giai đoạn học); `LOW_CONFIDENCE_REASONS` chỉ còn
  `low_wear_coverage`, `activities_only`. Vòng hiện `—`, chip "Thiếu HRV đêm qua", không có chip "Độ tin
  cậy thấp", lời đọc "Hồi phục: chưa có điểm. Thiếu HRV đêm qua." Hai mẫu `mau-*-thieu-hrv` trên `/thu-diem`,
  `docs/design/score-states.md` và `manual-tests/56-calibration-states.md` (MT-56-07, MT-56-09) đã sửa theo.
- `ScoreRing` bỏ `getRecoveryLevel` (ngưỡng lặp trong `components/ui/badge`); màu cung, nhãn dải và
  biểu tượng lấy từ `scoreBand()` theo số đã làm tròn. Nhãn dải giờ hiện cho cả Giấc ngủ ("Tối ưu") và
  Strain ("Vừa"), đúng §4 của `score-bands.md` ("vòng điểm luôn có nhãn chữ"); lời đọc thành "Giấc ngủ 86
  trên 100, mức Tối ưu." `getRecoveryLevel` vẫn còn trong `badge.tsx` vì `RecoveryBadge` cũ dùng; không còn
  nơi nào trong `components/score` gọi nó.

## Quyết định nhỏ

| Quyết định | Lý do |
|---|---|
| `loadScoreDay(date, { sample })`: tham số thứ hai tuỳ chọn | Giữ chữ ký `loadScoreDay(date): Promise<ScoreDay>` cho luồng nối API; trang chỉ đọc `?mau=` rồi truyền vào |
| Chiều tác động theo đóng góp: < 0,05 "Gần như không đổi điểm", ≥ 0,5 thêm "nhiều" (HRV lệch nền 1σ) | Câu dễ hiểu thay cho số z; vẫn hiện số đóng góp cho người muốn xem |
| Chiều tác động bằng chữ và mũi tên, không tô xanh/đỏ | Xanh/vàng/đỏ dành cho dải Hồi phục (nguyên tắc 3 của design guidelines) |
| Cờ trần an toàn không lặp trong danh sách cờ, nói ở câu trần | Một lý do chỉ nói một lần |
| Chỉ số phụ dùng lại `MetricTile`; `%` viết liền vào giá trị (`92%`) | Spec §2.5; tile để đơn vị tách bằng khoảng trắng |
| `/diem/…` làm tab "Hôm nay" sáng | Màn giải thích là trang con của Hôm nay; không mục nào sáng thì lạc hướng |

## Kiểm tra

- `pnpm install`, rồi `pnpm build && pnpm lint && pnpm typecheck && pnpm test` ở gốc worktree: cả bốn thoát
  0. `apps/web`: 2 tệp test chạy thật (38 test qua, trong đó 12 của `explain.test.ts`), 1.856 `todo`. Lint
  còn một cảnh báo có sẵn ở `components/garmin/garmin-key-form.tsx:114`, không thuộc luồng này.
- Tự kiểm bằng Playwright (Chromium 1255, `next start -p 4734`, chế độ mock, phiên Admin giả), 402×874 và
  430×932, tỉ lệ 2; kết quả ở [`fe-explain/tu-kiem-do.json`](./fe-explain/tu-kiem-do.json):
  - 12 tổ hợp loại × mẫu mỗi cỡ: `scrollWidth = clientWidth`, không phần tử tràn phải, không vùng chạm nào
    dưới 44×44, một `h1` nằm dưới đầu trang dính (top 108px), Console không lỗi, tab "Hôm nay" sáng.
  - Nhãn vòng đúng câu, ví dụ "Hồi phục: chưa có điểm. Thiếu HRV đêm qua.", "Strain 9,8 trên 21, mức Nhẹ.
    Tạm tính, … Độ tin cậy thấp: thiếu dữ liệu đeo, chỉ tính buổi tập."
  - `animationName` `ring-fill` khi bình thường, `none` khi `reducedMotion: "reduce"`.
  - Lỗi lint `react-hooks/static-components` ở nhãn dải (tạo thành phần biểu tượng trong lúc dựng) đã sửa
    bằng `createElement`.
- Đã dừng máy chủ web cổng 4734 do luồng khởi động; cổng trống khi kết thúc.

## Còn mở

- **HTTP 404:** đường dẫn sai gọi `notFound()` và hiện nội dung "không tìm thấy", nhưng mã HTTP là 200
  (thử cả khi bỏ `generateMetadata`, vẫn 200): Next.js 16 đã gửi phần đầu trang của layout trước khi trang
  con chạy. Người dùng thấy đúng trang 404; nếu cần mã 404 thật thì phải chặn sớm hơn (ví dụ `proxy.ts`),
  ngoài phạm vi luồng này. MT-69-09 ghi lại mã thực tế.
- Hợp đồng chưa có fixture cho thiếu HRV và trần an toàn; nên thêm vào `packages/contracts/src/fixtures/scores.ts`
  ở phiên điều phối để dùng chung với API.
- Nhu cầu ngủ hiển thị từng phần làm tròn riêng nên cộng tay có thể lệch tổng 1 phút (7g30p + 17p + 34p
  = 8g21p, tổng API 500,3 → 8g20p), trong sai số ±1 phút của kế hoạch.
- Luồng `be-scores-api` đổi thân `loadScoreDay` sang `GET /api/scores/:date`; `?mau=` khi đó chỉ còn ý nghĩa
  ở chế độ mock. Ô điểm trên màn Hôm nay chưa trỏ tới màn này (E4); dùng `scoreExplainHref(date, kind)`.
- Ô phase `fe-explain` trong `phase-02-baseline-explain-ui.md` để phiên điều phối đánh dấu khi gộp.
