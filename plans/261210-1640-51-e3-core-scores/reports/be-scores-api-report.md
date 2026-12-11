# Báo cáo luồng `be-scores-api` (#69)

Nhánh `feat/e3-be-scores-api`, database `kinetiq_e3_scoresapi`, API 4722, web 4735. Kịch bản:
[manual-tests/69-scores-api.md](../manual-tests/69-scores-api.md); evidence: `evidence/69-api/`.

## Kết quả

| Hạng mục | Trạng thái |
|---|---|
| Hợp đồng lưu `scores.components` + `scoreDayFromRows` | Xong, 13 test chạy thật |
| `GET /api/scores/:date` (`ScoresModule`) | Xong |
| OpenAPI, `isolation:check` | Xong, 152/152 lượt đạt |
| Web `loadScoreDay` gọi API, `?mau=` giữ fixture | Xong |
| Kịch bản MT-69API-01…09 | Đã chạy một lượt, tất cả đạt |
| `pnpm build && lint && typecheck && test`, `rls:check`, `spike:rls-pool` | Xanh (lint chỉ còn 1 cảnh báo có sẵn ở `garmin-key-form.tsx`) |

## Hợp đồng lưu (`packages/contracts/src/scores.ts`, chỉ thêm)

- `StoredRecoveryComponentsSchema` = `RecoveryScoreDetailSchema` bỏ `value`, `confidence` → `{ band, cap, components, flags }`.
- `StoredSleepComponentsSchema` → `{ band, need, secondary, bedtime, components, flags }`.
- `StoredStrainComponentsSchema` → `{ trimp, activities, target, load, components, flags }`.
- `ScoreRow` (`kind`, `value`, `confidence`, `algoVersion`, `components: unknown`), `ScoreCalibration`.
- `scoreDayFromRows(date, rows, calibration, defaultAlgoVersion?)`: kiểm `components` theo `kind`, ghép với
  cột `value`/`confidence`; loại không có dòng thì điểm null, không thành phần; ném lỗi khi lệch phiên bản,
  trùng loại, `components` sai dạng hoặc không có dòng mà thiếu phiên bản mặc định. Tham số thứ tư thêm vào chữ
  ký được giao vì contracts không phụ thuộc `@kinetiq/scoring`, nên ngày chưa có dòng cần phiên bản từ nơi gọi.
- Fixture: `scoreDayMissingHrvFixture`, `scoreDayCappedFixture` chuyển từ web sang
  `packages/contracts/src/fixtures/scores.ts`; thêm `scoreRowsReadyFixture` (ba dòng của ngày 01/12).

## API

- `apps/api/src/scores/`: `ScoresModule`, `ScoresController` (`GET /api/scores/:date`), `ScoresService`,
  `ScoreDatePipe` (400 `VALIDATION_FAILED`, details `{ path: "date", message: "Ngày phải có dạng YYYY-MM-DD và là
  ngày có thật, ví dụ 2026-12-01." }`), `score-day.ts` (hàm thuần `pickAlgoVersion`, `compareSemver`,
  `calibrationFor`).
- Đọc qua `UserContextService` và luôn lọc `user_id` của phiên (Admin không nhận điểm người khác). Route không
  có `@AllowPasswordChangeRequired` nên mật khẩu tạm nhận 403 (MT-69API-01).
- Phiên bản: `ALGO_VERSION` nếu có dòng, không thì mới nhất theo semver số; không trộn phiên bản.
- `calibration`: không có dòng → `learning`, `daysCollected` = số ngày có `sleeps`/`daily_metrics` trong
  `[date−28, date−1]`, tối đa 14. Có dòng → giai đoạn theo `confidence` của dòng Hồi phục; không có dòng Hồi
  phục thì theo số ngày (`calibrationStage` của `@kinetiq/scoring`); `daysCollected` kẹp vào khoảng của giai
  đoạn (full 14, provisional 7–13, learning 0–6). Quy tắc khi có dòng là quyết định của luồng này (đề bài chỉ
  nêu ca không có dòng).
- `apps/api/package.json`: thêm phụ thuộc `@kinetiq/scoring` (lấy `ALGO_VERSION`, `calibrationStage`), thêm
  `--filter @kinetiq/scoring` vào lệnh `dev`, `seed:admin`, `sources:connect-from-env`.
- OpenAPI: path `/api/scores/{date}` (200 `ScoreDay`, 400, 401, 403, 429); `openapi.json` sinh lại.
- Isolation: target mới `scoreDate`; B có dòng recovery 1.1.0 (giá trị riêng mỗi lượt) và strain (tên buổi tập
  mang dấu lượt chạy) ngày 07/12, `components` đúng schema lưu. A gọi `/api/scores/2026-12-07` nhận 200
  learning không chứa dấu nào của B: ĐẠT; khách 401: ĐẠT.

## Web

- `endpoints.scoreDay(date)` trong `apps/web/src/lib/api/endpoints.ts` (theo quy ước "mọi endpoint ở đây").
- `loadScoreDay(date, { sample?, client? })`: có `sample` hoặc chế độ `mock` thì trả fixture; còn lại gọi API
  từ server component, chuyển tiếp header `cookie` của yêu cầu (`next/headers`).
- `readScoreSample(raw)`: không có `?mau=` → `undefined` (gọi API); có → mẫu như cũ.
- `app/diem/[ngay]/[loai]/page.tsx`: bắt `ApiClientError` như màn Hôm nay, hiện h1 và khung
  `Chưa tải được điểm` kèm `userMessage`; 401 do lớp chặn tuyến phía trình duyệt chuyển về đăng nhập.

## Kịch bản đã chạy (11/12/2026)

01 mật khẩu tạm 403 → 200 sau khi đổi; 02 điểm 75,7/86,4/11,05 và thành phần; 03 learning 3/14 (đếm theo ngày,
bỏ ngày ngoài cửa sổ và chính ngày đó); 04 sáu dạng ngày sai đều 400 tiếng Việt; 05 1.0.0+1.1.0 → 1.1.0,
1.0.0+1.0.2 → 1.0.2, chỉ 1.0.0 → 1.0.0; 06 A không thấy điểm B, `isolation:check` đạt; 07 Admin nhận learning
của mình, không phiên 401; 08 `components` `{}` → 500 `INTERNAL` thông điệp chung; 09 web 402×874 lấy từ API
(ngày 02/12 hiện 65 và `algo_version 1.0.2`), `?mau=thap` vẫn chạy, API tắt không sập trang. Ảnh chụp bằng
Chrome headless shell, cookie phiên chuyển qua máy chủ nhỏ ở `localhost:4736` đọc tệp jar, không in mật khẩu
hay cookie. Đã xoá tài khoản thử và dừng API, web, máy chủ cookie.

## Lưu ý cho luồng khác

- `be-recompute`: cột `scores.value` và `confidence` là NOT NULL, nên ngày "thiếu HRV" (Hồi phục null kèm cờ
  `missing_hrv`) không lưu được dòng; API trả Hồi phục null nhưng mất cờ. Giấc ngủ/Strain ở giai đoạn learning
  cũng phải lưu `confidence` provisional/full, trong khi fixture learning để null. Cần chốt: thêm dòng
  `value` null (migration) hoặc chấp nhận mất cờ.
- `manual-tests/69-score-explain.md` ghi "`?mau=` không còn tác dụng ở chế độ api"; nay `?mau=` vẫn chạy ở mọi
  chế độ theo yêu cầu luồng này. Tệp đó không thuộc luồng này nên chưa sửa.
- Màn khi API tắt: lớp chặn tuyến phủ "Chưa kiểm tra được phiên đăng nhập" lên khung lỗi của trang (giống các
  màn khác).
