/*
 * Hàm thuần dùng chung của `GET /api/scores/:date`, `GET /api/today` và lời khuyên buổi sáng: chọn phiên bản công
 * thức để đọc, dựng `calibration` và ghép các dòng `scores` thành `ScoreDay`. Mã sống ở `@kinetiq/worker` để worker
 * và API dựng cùng một ngày như nhau.
 */
export { calibrationFor, DATA_WINDOW_DAYS, inScoreDay, scoreDayFromStoredRows, toScoreRow } from "@kinetiq/worker";

// Chọn phiên bản công thức dùng chung với worker, nằm ở `@kinetiq/scoring`.
export { compareSemver, pickAlgoVersion } from "@kinetiq/scoring";
