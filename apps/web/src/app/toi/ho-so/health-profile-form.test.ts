import { describe, it } from "vitest";

describe("HealthProfileForm", () => {
  describe("ca thường", () => {
    it.todo("tải hồ sơ hiện tại và điền sẵn các ô; cân nặng 68.5 hiện '68,5'");
    it.todo("bấm Lưu gửi PUT chỉ với trường đã đổi rồi chuyển /toi?da-luu=ho-so");
    it.todo("ô Năm bỏ thuốc chỉ hiện khi chọn 'Đã bỏ', thụt vào dưới lựa chọn đó");
    it.todo("nhãn 'Mặc định theo tuổi (…)' đổi theo năm sinh đang nhập");
  });
  describe("ca biên", () => {
    it.todo("không đổi gì thì không gọi API và về /toi không có dải");
    it.todo("đổi khỏi 'Đã bỏ' gửi kèm smokingQuitYear null; chọn lại 'Đã bỏ' giữ số đã gõ");
    it.todo("nhu cầu ngủ lẻ 455 có thêm lựa chọn '7g35p (đang dùng)'");
    it.todo("đang lưu: nút 'Đang lưu…' aria-busy, ô readOnly, Huỷ vẫn bấm được");
    it.todo("sửa một ô thì lỗi của ô đó biến mất, lỗi ô khác giữ");
  });
  describe("ca lỗi", () => {
    it.todo("lỗi client: không gọi API, focus vào khối 'Có N ô cần sửa', liên kết nhảy tới ô");
    it.todo("400 từ API: hiện nguyên details[].message cạnh ô theo path; path lạ vào khối tóm tắt");
    it.todo("503: dải 'Hệ thống đang bận' kèm câu của API, giữ nguyên giá trị đã nhập, focus vào dải");
    it.todo("mất mạng: dải 'Chưa gửi được hồ sơ'");
    it.todo("401 gọi refresh phiên; GET lỗi hiện ErrorState với nút Thử lại");
  });
});
