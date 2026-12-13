import { describe, it } from "vitest";

describe("LabResultEditForm", () => {
  describe("ca thường", () => {
    it.todo("tải danh sách rồi điền dòng theo id: ngày đo, nơi khám, chỉ số, giá trị, đơn vị, khoảng tham chiếu");
    it.todo("chỉ gửi trường đã đổi bằng PATCH; xong về /toi/xet-nghiem kèm dải 'Đã lưu thay đổi cho Glucose lúc đói.'");
    it.todo("không đổi gì thì không gọi API, về danh sách không có dải");
    it.todo("dòng source photo có chú thích 'Nhập từ ảnh phiếu khám.'; dòng có refText hiện 'Trên phiếu ghi: …'");
    it.todo("Xoá kết quả này mở ConfirmSheet 'Xoá kết quả Glucose lúc đói ngày 05/12/2026?'; Xoá kết quả gọi DELETE rồi về danh sách kèm dải 'Đã xoá kết quả …'");
  });
  describe("ca biên", () => {
    it.todo("Giữ lại đóng hộp xác nhận, không gọi API, trả focus về nút Xoá kết quả này");
    it.todo("đang xoá: nút xác nhận có vòng xoay, mọi đường đóng bị chặn, các nút khác vô hiệu");
    it.todo("đổi ngày hoặc nơi khám có gợi ý 'Đổi ngày hoặc nơi khám sẽ chuyển kết quả này sang lần khám khác.'");
    it.todo("đổi từ Chỉ số khác sang chỉ số danh mục gửi name: null cùng analyte và unit");
  });
  describe("ca lỗi", () => {
    it.todo("id không có trong danh sách: EmptyState 'Không tìm thấy kết quả này' kèm 'Về Kết quả xét nghiệm'");
    it.todo("PATCH hoặc DELETE trả 404: chuyển sang màn không tìm thấy");
    it.todo("400 gắn câu của API vào ô theo path (value, unit, refHigh…)");
    it.todo("lỗi mạng khi lưu: dải 'Chưa lưu được thay đổi'; khi xoá: 'Chưa xoá được kết quả', đóng hộp xác nhận");
    it.todo("GET lỗi: ErrorState 'Không tải được kết quả này' và nút Thử lại");
    it.todo("401 gọi refresh phiên của app");
  });
});
