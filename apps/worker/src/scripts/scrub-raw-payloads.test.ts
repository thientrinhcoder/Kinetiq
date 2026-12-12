import { describe, it } from "vitest";

describe("raw-payloads:scrub", () => {
  it.todo("bản thô activities-search có startLatitude, endLongitude, locationName 'Quan 2' được bỏ các khoá đó, trường khác giữ nguyên");
  it.todo("bản thô activity-detail:<id> mất geoPolylineDTO, polyline và metadataDTO.activityImages[] (kể cả latitude, url của ảnh)");
  it.todo("payload_hash được tính lại bằng canonicalHash của payload đã dọn, khớp băm khi đồng bộ lại cùng cửa sổ");
  it.todo("chạy lần hai không đổi dòng nào: in '0 dòng đã đổi'");
  it.todo("bản thô endpoint khác (sleep-daily, heart-rate-daily) không bị đọc hay sửa dù có khoá latitude");
  it.todo("--dry-run in số dòng sẽ đổi và không ghi gì: payload, payload_hash, updated_at giữ nguyên");
  it.todo("dọn bản thô của mọi người có bản thô buổi tập, kể cả người có kết nối needs_reauth hay invalid");
  it.todo("mỗi người một transaction ghi bằng ngữ cảnh member của chính chủ dòng; lỗi giữa chừng huỷ phần của người đó");
  it.todo("đầu ra chỉ có số người, số bản thô, số dòng đổi; không in payload, địa danh hay mã người dùng");
  it.todo("bảng chuẩn hoá không đổi sau khi dọn: renormalize --compare cho băm giống hệt");
  it.todo("không có bản thô buổi tập nào: in 'Tổng: 0 người' và thoát mã 0");
  it.todo("tham số lạ (--force) báo lỗi kèm cách dùng, thoát mã 1");
  it.todo("thiếu KINETIQ_DATABASE_URL báo lỗi tiếng Việt, thoát mã 1");
});
