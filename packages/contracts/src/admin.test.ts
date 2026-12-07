import { describe, it } from "vitest";

describe("admin: MemberSummary và danh sách", () => {
  it.todo("chấp nhận { id, email: \"lan.tran@kinetiq.local\", name: \"Trần Thị Lan\", role: \"member\", mustChangePassword: true, createdAt: \"2026-12-07T08:30:00+07:00\" }");
  it.todo("chấp nhận createdAt dạng \"2026-12-07T01:30:00.000Z\"");
  it.todo("từ chối role ngoài admin/member, createdAt không phải ISO 8601 như \"07/12/2026\"");
  it.todo("ListMembersResponse chấp nhận users rỗng và users có cả Admin lẫn thành viên");
  it.todo("CreateMemberResponse từ chối thiếu user");
});

describe("admin: CreateMemberRequest", () => {
  it.todo("chấp nhận { name: \"Nguyễn Minh Khôi\", email: \"khoi.nguyen@kinetiq.local\", temporaryPassword: \"KhoiTam2026\" }");
  it.todo("cắt khoảng trắng của name; chuẩn hoá email \" Khoi.Nguyen@Kinetiq.Local \" thành \"khoi.nguyen@kinetiq.local\"");
  it.todo("biên: name 1 ký tự và đúng 80 ký tự được nhận; 81 ký tự bị từ chối \"Họ tên dài tối đa 80 ký tự.\"");
  it.todo("lỗi: name rỗng hoặc chỉ có khoảng trắng bị từ chối \"Nhập họ tên.\"");
  it.todo("lỗi: email sai định dạng \"lan.tran@\" bị từ chối \"Email không hợp lệ.\"");
  it.todo("lỗi: temporaryPassword yếu \"abcdefghij\" bị từ chối với lời của quy tắc 4");
  it.todo("lỗi: thân có role \"admin\" hoặc mustChangePassword bị từ chối \"Không nhận trường: role.\" (strict)");
});
