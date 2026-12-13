import { describe, expect, it } from "vitest";
import { toLabResult } from "./lab-results.service.js";

const row = {
  id: "5b0d3f5e-6c1f-4f55-9f3a-7e0f4d9b3a10",
  userId: "u-1",
  measuredOn: "2026-12-05",
  analyte: "hba1c",
  name: null,
  value: 6.1,
  unit: "%",
  refLow: null,
  refHigh: 5.7,
  refText: "< 5,7",
  labName: "Bệnh viện Đa khoa Hà Đông",
  source: "manual",
  createdAt: new Date("2026-12-05T03:10:00.000Z"),
  updatedAt: new Date("2026-12-05T03:10:00.000Z"),
};

describe("toLabResult", () => {
  it("không trả userId và đổi thời điểm sang chuỗi ISO", () => {
    const result = toLabResult(row);
    expect(result).not.toHaveProperty("userId");
    expect(result.createdAt).toBe("2026-12-05T03:10:00.000Z");
  });

  it("outOfRange true khi giá trị vượt cận trên, false khi trong khoảng, null khi phiếu không có khoảng số", () => {
    expect(toLabResult(row).outOfRange).toBe(true);
    expect(toLabResult({ ...row, value: 5.4 }).outOfRange).toBe(false);
    expect(toLabResult({ ...row, refLow: null, refHigh: null, refText: "âm tính" }).outOfRange).toBeNull();
  });

  it("biên: giá trị bằng cận trên hoặc cận dưới là trong khoảng", () => {
    expect(toLabResult({ ...row, value: 5.7 }).outOfRange).toBe(false);
    expect(toLabResult({ ...row, analyte: "hdl_c", unit: "mmol/L", value: 1, refLow: 1, refHigh: null }).outOfRange).toBe(false);
  });

  it("dòng DB lệch hợp đồng (đơn vị ngoài danh mục) thì ném lỗi thay vì trả sai", () => {
    expect(() => toLabResult({ ...row, unit: "mg" })).toThrow();
  });
});

describe("LabResultsService", () => {
  it.todo("list đọc qua UserContextService.run với phiên người gọi và lọc theo user_id của phiên");
  it.todo("list sắp theo ngày khám giảm dần; cùng ngày thì giữ thứ tự thêm vào, các dòng của một lần khám theo thứ tự gửi; chưa có dòng nào thì trả mảng rỗng");
  it.todo("biên: Admin gọi list chỉ nhận dòng của chính Admin dù RLS cho Admin đọc mọi dòng");
  it.todo("create ghi mọi dòng của một lần khám trong một giao dịch với userId của phiên, bỏ qua mọi userId trong thân");
  it.todo("create gán measuredOn, labName và source của lần khám cho từng dòng; name, refLow, refHigh, refText vắng thì lưu null");
  it.todo("lỗi: create có một dòng vi phạm CHECK thì không dòng nào của lần khám được lưu");
  it.todo("update chỉ đổi trường có trong thân và updated_at; created_at, source và user_id giữ nguyên");
  it.todo("update kiểm lại dòng sau khi gộp: đổi analyte sang other khi dòng chưa có tên thì 400 ở path name");
  it.todo("update kiểm lại dòng sau khi gộp: đổi unit sang mg/dL cho hba1c thì 400 ở path unit; đổi refLow vượt refHigh hiện có thì 400 ở path refHigh");
  it.todo("biên: update gửi { refLow: null, refHigh: null } thì outOfRange chuyển thành null");
  it.todo("lỗi: update dòng của người khác hoặc mã không tồn tại thì 404 NOT_FOUND cùng một câu, không phân biệt hai trường hợp");
  it.todo("lỗi: mã không phải UUID thì 404, không chạm database");
  it.todo("remove xoá đúng một dòng của người gọi; dòng của người khác và mã lạ đều 404 và không dòng nào bị xoá");
  it.todo("giá trị xét nghiệm không xuất hiện trong bất kỳ dòng log nào kể cả khi ghi lỗi");
});
