import { describe, it } from "vitest";

describe("renormalize", () => {
  it.todo("xoá dòng chuẩn hoá của khoảng ở chín bảng rồi chuẩn hoá lại từ raw_payloads, không gọi nguồn");
  it.todo("raw_payloads giữ nguyên sau khi chuẩn hoá lại");
  it.todo("compare: băm trước và sau giống hệt ở chín bảng khi dữ liệu chưa bị sửa");
  it.todo("compare: sửa tay steps của một dòng daily_metrics thì báo khác ở daily_metrics; sau đó giá trị về đúng như bản thô");
  it.todo("compare: xoá tay một mẫu hr_samples thì báo khác ở hr_samples; sau đó đủ lại số mẫu");
  it.todo("không đụng dòng ngoài khoảng ngày hay dòng của người khác");
  it.todo("người không có raw_payloads trong khoảng: xoá 0, ghi 0, không lỗi");
  it.todo("lỗi giữa chừng: transaction huỷ, dòng đã xoá được giữ lại");
  it.todo("đầu vào sai (from sau to, ngày không có thật): ném RangeError");
});

describe("renormalize: lấp lịch sử cho bảng mới", () => {
  it.todo("raw_payloads đã có daily-summaries cũ: chuẩn hoá lại lấp cột mới của daily_metrics, không gọi Garmin");
  it.todo("raw_payloads activity-detail:<id> đã có: chuẩn hoá lại sinh activity_details với detail_fetched true");
  it.todo("đếm số dòng đã xoá và đã ghi của cả chín bảng");
});
