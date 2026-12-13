import { describe, it } from "vitest";

describe("readRawPayloads", () => {
  it.todo("đọc dòng có khoảng ngày giao [from − 1, to + 1] của đúng người và nguồn");
  it.todo("sắp theo fetched_at, endpoint, window_start, id để chuẩn hoá tất định");
  it.todo("không đọc được dòng của người khác (RLS)");
});

describe("normalizeStoredRange", () => {
  it.todo("upsert theo khoá chống trùng; cột đổi lấy từ excluded, updated_at là now(), created_at giữ nguyên");
  it.todo("hr_samples hơn 1.000 dòng được ghi theo từng khúc 1.000");
  it.todo("không sinh dòng ngoài [from, to] dù payload phủ rộng hơn");
  it.todo("nguồn chưa có bộ chuẩn hoá thì lỗi kiểu ngay lúc biên dịch (bảng NORMALIZERS theo DataSource)");
});

describe("replaceNormalizedRange", () => {
  it.todo("dòng trong khoảng không còn trong kết quả chuẩn hoá (buổi tập bị xoá trên Garmin) bị xoá và trả trong removed");
  it.todo("dòng còn trong kết quả giữ id và created_at, updated_at là now() của transaction");
  it.todo("đồng bộ lại cùng nội dung: removed rỗng ở cả chín bảng, số dòng không đổi");
  it.todo("không xoá dòng ngoài [from, to] dù cùng người và nguồn");
  it.todo("không xoá dòng của người khác (RLS) hay của nguồn khác");
  it.todo("mẫu nhịp tim vắng ở payload heart-rate-daily mới bị xoá; giấc ngủ chính biến mất thì dòng sleeps của ngày đó bị xoá");
  it.todo("data trả về là kết quả chuẩn hoá vừa ghi, counts bằng số phần tử của data");
  it.todo("normalizeStoredRange trả counts của replaceNormalizedRange");
});

describe("deleteNormalizedRange, digestNormalizedRange", () => {
  it.todo("khoảng ngày: metric_date, sleep_date trong [from, to]; ts, start_at trong ngày lịch Việt Nam của khoảng");
  it.todo("băm bỏ id, created_at, updated_at nên chuẩn hoá lại cùng nội dung cho cùng băm");
  it.todo("băm đổi khi một giá trị cột nội dung đổi");
  it.todo("bảng rỗng trong khoảng có số dòng 0 và băm của mảng rỗng");
});

describe("replaceHrProfile", () => {
  it.todo("đọc dòng heart-rate-zones mới nhất của người đó và upsert source_hr_profiles theo (user_id, source)");
  it.todo("chạy lại với cùng bản thô thì vẫn một dòng, giữ created_at, cập nhật updated_at");
  it.todo("bản thô mới có HRmax khác thì ghi đè HRmax và raw_payload_id trỏ bản thô mới");
  it.todo("biên: chưa có bản thô heart-rate-zones thì không ghi gì, trả null");
  it.todo("biên: bản thô không có bộ DEFAULT hay bộ chung thì giữ nguyên dòng cũ");
  it.todo("cách ly: chạy trong withUserContext của A không đọc được bản thô heart-rate-zones của B");
});

describe("readHrProfile", () => {
  it.todo("trả { hrMaxBpm: 186, hrZoneFloorsBpm: [93, 112, 130, 149, 168] } khớp ProfileInput của @kinetiq/scoring");
  it.todo("biên: chưa có dòng source_hr_profiles thì trả { hrMaxBpm: null, hrZoneFloorsBpm: null }");
  it.todo("biên: thiếu một trong năm mốc vùng thì hrZoneFloorsBpm là null, hrMaxBpm vẫn có");
  it.todo("cách ly: đọc bằng userId của A không bao giờ thấy dòng của B (RLS), kể cả khi truyền source đúng");
  it.todo("lỗi: userId rỗng thì withUserContext ném lỗi tiếng Việt, không truy vấn");
});

describe("replaceNormalizedRange: bảng chỉ số mở rộng", () => {
  it.todo("upsert day_series theo (user_id, source, metric_date, kind), points là mảng [phút, giá trị]");
  it.todo("upsert activity_details sau activities; khoá ngoại tới activities không vi phạm");
  it.todo("upsert fitness_metrics, body_measurements, cycle_days theo ngày, đồng bộ lại không tạo dòng trùng");
  it.todo("dòng chi tiết của buổi tập đã bị xoá khỏi nguồn bị xoá và có trong removed.activityDetails");
  it.todo("dòng cân nặng, chu kỳ, chuỗi không còn trong chuẩn hoá mới bị xoá, có trong removed");
  it.todo("không đụng dòng của người khác hay của khoảng ngoài phạm vi");
});

describe("readKnownActivityDetailIds", () => {
  it.todo("trả mã buổi có bản thô activity-detail:<id> với window trong khoảng nới một ngày mỗi phía");
  it.todo("bản thô endpoint khác hay của người khác không được tính");
});

describe("deleteNormalizedRange, digestNormalizedRange: chín bảng", () => {
  it.todo("xoá activity_details trước activities, số dòng đã xoá từng bảng đúng");
  it.todo("băm gồm day_series, activity_details, fitness_metrics, body_measurements, cycle_days, bỏ id và mốc thời gian");
});

describe("readKnownActivityDetailIds: kéo lại buổi gần đây", () => {
  it.todo("refreshFrom 2026-12-10: bản thô activity-detail có window_start 2026-12-10 trở đi không tính là đã có");
  it.todo("bản thô có window_start trước refreshFrom vẫn tính là đã có, không kéo lại");
  it.todo("không truyền refreshFrom thì giữ cách cũ: mọi bản thô trong khoảng nới ±1 ngày tính là đã có");
});
