import { describe, it } from "vitest";

describe("/thu-hom-nay (mở được khi chưa đăng nhập)", () => {
  it.todo("mở được khi chưa đăng nhập, như mọi trang /thu-*");
  it.todo("mở được khi chưa đăng nhập, như mọi trang /thu-*");
  it.todo("mặc định hiện mẫu ready; ?mau= lạ cũng rơi về ready");
  it.todo("?mau=learning hiện badge 'Đang học 5/14 ngày' và ô chỉ số có thanh tiến độ 5/14");
  it.todo("?mau=provisional hiện badge theo dải Hồi phục vừa, ô chỉ số không có chip");
  it.todo("?mau=alert hiện khối 'Lưu ý' trên đầu thẻ, trước hàng đầu thẻ");
  it.todo("?mau=alert-baseline thêm 'dưới nền 61 ms của bạn'; ?mau=alert-no-baseline thì không");
  it.todo("?mau=alert-multi gộp thành một khối, tiêu đề theo cảnh báo ưu tiên cao nhất");
  it.todo("?mau=no-activities hiện dòng 'Chưa có hoạt động'");
  it.todo("?mau=insufficient hiện badge 'Chưa có Hồi phục' và ô HRV là '—' kèm 'Chưa có dữ liệu'");
  it.todo("không cuộn ngang ở 402×874 và 430×932; mọi vùng chạm ≥ 44×44");
});
