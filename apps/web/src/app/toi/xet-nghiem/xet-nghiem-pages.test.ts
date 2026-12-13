import { describe, it } from "vitest";

describe("/toi/xet-nghiem", () => {
  it.todo("tiêu đề tab 'Kết quả xét nghiệm · Kinetiq', đúng một h1");
  it.todo("cần đăng nhập: chưa có phiên thì AuthGate chuyển về /dang-nhap");
  it.todo("liên kết '‹ Tôi' về /toi, cao ít nhất 44px, giữ ?kich-ban khi có");
  it.todo("thanh điều hướng đáy đánh dấu mục 'Tôi'");
  it.todo("không cuộn ngang ở 402×874 và 430×932");
});

describe("/toi/xet-nghiem/them", () => {
  it.todo("tiêu đề tab 'Thêm kết quả xét nghiệm · Kinetiq', đúng một h1, liên kết '‹ Kết quả xét nghiệm'");
  it.todo("không cuộn ngang ở 402×874 và 430×932 với 1 dòng và với 40 dòng");
});

describe("/toi/xet-nghiem/[id]", () => {
  it.todo("tiêu đề tab 'Sửa kết quả xét nghiệm · Kinetiq', đúng một h1 'Sửa kết quả'");
  it.todo("mã dòng lạ hoặc của người khác: màn 'Không tìm thấy kết quả này', không lộ dòng nào");
});

describe("/toi/xet-nghiem/them?cach=chup", () => {
  it.todo("tiêu đề tab 'Chụp phiếu khám · Kinetiq', đúng một h1 ('Chụp phiếu khám', bước soát 'Soát kết quả')");
  it.todo("không cuộn ngang ở 402×874 và 430×932 ở mọi bước");
  it.todo("cach khác 'chup' (?cach=tay) mở biểu mẫu nhập tay");
});
