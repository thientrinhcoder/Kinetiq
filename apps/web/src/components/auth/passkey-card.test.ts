import { describe, it } from "vitest";

describe("PasskeyCard", () => {
  describe("ca thường", () => {
    it.todo("h2 'Passkey' kèm huy hiệu '2 passkey' khi có hai passkey");
    it.todo("mỗi dòng hiện tên 'iPhone 16 Pro' và 'Thêm ngày 14/11/2026 · Dùng lần cuối 05/12/2026' qua formatDate");
    it.todo("passkey có lastUsedAt null hiện 'Chưa dùng lần nào'");
    it.todo("passkey không có lastUsedAt (máy chủ không ghi) chỉ hiện 'Thêm ngày 14/11/2026'");
    it.todo("bấm 'Thêm passkey' gọi onAdd");
    it.todo("addButtonRef trỏ tới nút 'Thêm passkey' để nơi dùng đưa con trỏ về sau khi xoá");
  });
  describe("trạng thái trống", () => {
    it.todo("không có passkey: khối 'Chưa có passkey nào' và nút 'Thêm passkey', không có huy hiệu số lượng");
  });
  describe("xoá có bước xác nhận", () => {
    it.todo("bấm thùng rác 'Xoá passkey iPhone 16 Pro' mở nhóm xác nhận, aria-expanded=true, chưa gọi onDelete");
    it.todo("mở xác nhận: con trỏ tới nút 'Giữ lại'");
    it.todo("bấm 'Xoá passkey' trong nhóm xác nhận gọi onDelete(id)");
    it.todo("bấm 'Giữ lại' đóng nhóm và trả con trỏ về nút thùng rác của dòng");
    it.todo("deletingId trùng dòng: nút xác nhận 'Đang xoá…', nút Giữ lại và thùng rác vô hiệu");
  });
  describe("trạng thái thao tác", () => {
    it.todo("adding: nút thêm 'Đang chờ passkey…' aria-busy");
    it.todo("add-cancelled: 'Đã huỷ thêm passkey.' role='status'");
    it.todo("add-failed: 'Chưa thêm được passkey. Hãy thử lại sau ít phút.' role='alert'");
    it.todo("unsupported: 'Thiết bị này chưa hỗ trợ passkey.' và nút thêm vô hiệu");
    it.todo("delete-failed: 'Chưa xoá được passkey. Hãy thử lại sau ít phút.' role='alert'");
    it.todo("offline: thông báo ngoại tuyến");
  });
  describe("trợ năng", () => {
    it.todo("nút thùng rác 44×44 có nhãn gồm tên passkey; vòng focus không bị cắt");
    it.todo("tên passkey dài xuống dòng, không cuộn ngang ở 402×874");
  });
});
