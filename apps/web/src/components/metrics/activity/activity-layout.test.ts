import { describe, it } from "vitest";

describe("summaryCodes", () => {
  it.todo("loại có quãng đường: thời lượng, quãng đường, tốc độ, nhịp tim TB, calo, hiệu quả hiếu khí");
  it.todo("strength_training: thời lượng, tải cơ bắp, nhịp tim TB, nhịp tim cao nhất, calo, hiệu quả hiếu khí");
  it.todo("loại khác: thêm phút vận động mạnh thay quãng đường");
});

describe("detailGroups", () => {
  it.todo("đúng thứ tự mười nhóm; mã đã ở thẻ tóm tắt không lặp");
  it.todo("nhóm trống sau khi bỏ mã thì không dựng");
  it.todo("buổi không phải sức mạnh có dòng Tải cơ bắp ở nhóm Hiệu quả tập");
});
