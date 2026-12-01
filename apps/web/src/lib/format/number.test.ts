import { describe, it } from "vitest";

describe("formatNumber", () => {
  describe("ca thường", () => {
    it.todo("dấu thập phân là dấu phẩy: 12.4 với 1 chữ số thập phân hiển thị '12,4'");
    it.todo("dấu phân nhóm nghìn là dấu chấm: 8432 hiển thị '8.432'");
    it.todo("số lớn 1234567 hiển thị '1.234.567'");
    it.todo("mặc định không có phần thập phân: 58.3 hiển thị '58'");
  });

  describe("làm tròn", () => {
    it.todo("làm tròn nửa lên: 12.45 với 1 chữ số thập phân hiển thị '12,5'");
    it.todo("giữ số 0 cuối khi chỉ định chữ số thập phân: 12 với 1 chữ số hiển thị '12,0'");
    it.todo("-0.4 làm tròn về 0 hiển thị '0', không phải '−0'");
  });

  describe("số âm", () => {
    it.todo("dùng dấu trừ U+2212: -12.4 hiển thị '−12,4', không dùng gạch nối '-'");
  });

  describe("ca lỗi", () => {
    it.todo("NaN, Infinity, null hoặc undefined hiển thị '—'");
  });
});

describe("formatWithUnit", () => {
  it.todo("58 với đơn vị 'ms' hiển thị '58 ms', có một khoảng trắng");
  it.todo("8432 với đơn vị 'bước' hiển thị '8.432 bước'");
  it.todo("52 với đơn vị 'nhịp/phút' hiển thị '52 nhịp/phút'");
  it.todo("giá trị không hợp lệ hiển thị '—', không kèm đơn vị");
});

describe("formatPercent (đầu vào là điểm phần trăm 0–100)", () => {
  it.todo("72 hiển thị '72%', không có khoảng trắng trước '%'");
  it.todo("0 hiển thị '0%' và 100 hiển thị '100%'");
  it.todo("làm tròn: 71.6 hiển thị '72%'");
  it.todo("72.5 với 1 chữ số thập phân hiển thị '72,5%'");
  it.todo("giá trị không hợp lệ hiển thị '—'");
});

describe("formatRange", () => {
  it.todo("12 tới 14 hiển thị '12–14' với gạch en U+2013, không khoảng trắng");
  it.todo("có đơn vị: 50 tới 60 'ms' hiển thị '50–60 ms', đơn vị ghi một lần ở cuối");
  it.todo("hai đầu bằng nhau sau làm tròn: 12 tới 12 hiển thị '12'");
  it.todo("đầu dưới lớn hơn đầu trên thì đảo lại: 14 tới 12 hiển thị '12–14'");
  it.todo("số thập phân: 11.5 tới 13.25 với 1 chữ số hiển thị '11,5–13,3'");
  it.todo("một đầu không hợp lệ thì hiển thị '—'");
});

describe("formatDelta", () => {
  it.todo("4 với đơn vị 'ms' hiển thị '+4 ms'");
  it.todo("số âm dùng dấu trừ U+2212: -3 với 'ms' hiển thị '−3 ms'");
  it.todo("0 hiển thị '0 ms', không có dấu");
  it.todo("làm tròn về 0: 0.4 và -0.4 đều hiển thị '0 ms', không phải '+0' hay '−0'");
  it.todo("có thập phân: -1.25 với 1 chữ số và đơn vị '%' hiển thị '−1,3%'");
  it.todo("không có đơn vị: 2 hiển thị '+2'");
  it.todo("giá trị không hợp lệ hiển thị '—'");
});
