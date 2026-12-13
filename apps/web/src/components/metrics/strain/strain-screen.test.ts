import { describe, it } from "vitest";

describe("StrainScreen", () => {
  it.todo("đủ khối: tóm tắt, hoạt động, vùng nhịp tim, nhịp tim trong ngày, tải luyện tập, xu hướng");
  it.todo("mốc vùng nhịp tim lấy từ màn Thể lực; màn Thể lực lỗi thì dòng phụ chỉ ghi tên vùng");
  it.todo("giấc ngủ chính từ màn Giấc ngủ làm dải Ngủ; thiếu thì không dải");
  it.todo("API lỗi hoặc 401 xử lý như màn Giấc ngủ");
});

describe("StrainLoad", () => {
  it.todo("đủ 28 ngày: hiện Tải 28 ngày và Tỷ lệ tải 7/28 ngày 1,09 nhãn Tối ưu, Tải 7 ngày cao hơn 28 ngày 9%");
  it.todo("chưa đủ 28 ngày: ẩn Tải 28 ngày, ACWR là dòng Hiện khi có đủ 28 ngày dữ liệu, không bịa số");
  it.todo("ba mã Garmin gói Personal luôn hiện Thiết bị không hỗ trợ");
});

describe("StrainTrendCards", () => {
  it.todo("ba thẻ khi chưa đủ 28 ngày, bốn thẻ khi load.acwr có số");
});

describe("StrainActivities", () => {
  it.todo("mỗi buổi là liên kết /chi-so/hoat-dong/<id>; tên buổi tập hiển thị nguyên văn");
  it.todo("strain null hiện — vẫn có chữ Strain");
  it.todo("không có buổi: hôm nay chờ đồng bộ, ngày khác Ngày này không có buổi tập nào");
  it.todo("hai buổi đầu nằm trên thanh đáy ở 402×874");
});
