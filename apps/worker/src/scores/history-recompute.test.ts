import { describe, it } from "vitest";

describe("scores: tính lại lịch sử theo lô", () => {
  it.todo("processRecomputeHistoryJob tính một lô 14 ngày qua recomputeUserScores với đúng algoVersion của job");
  it.todo("processRecomputeHistoryJob xếp lô kế tiếp với cursorDate cộng 14 ngày và cùng toDate, sau khi lô này đã ghi xong");
  it.todo("lô cuối (chạm toDate) không xếp lô kế và trả last true");
  it.todo("chạy lại cùng một lô cho cùng dòng scores (băm bảng không đổi) và lần xếp lô kế thứ hai trả null");
  it.todo("điểm của phiên bản khác của cùng người giữ nguyên số dòng và nội dung sau khi chạy hết chuỗi lô");
  it.todo("lỗi: recomputeUserScores ném lỗi thì không xếp lô kế và lỗi được ném lại để pg-boss thử lại đúng lô");
  it.todo("lỗi: xếp lô kế ném lỗi thì ném lại; lần thử lại tính lô đó lần nữa rồi xếp lại lô kế");
  it.todo("lỗi: dữ liệu job sai (thiếu userId, ngày sai dạng) ném lỗi, không đọc DB");
  it.todo("job của phiên bản khác phiên bản worker đang tính trả stale và không ghi dòng nào");
  it.todo("startHistoryRecompute người có ngày dữ liệu 17/10…14/11 và chưa có điểm ở 1.1.0 xếp job { cursorDate 2026-10-17, toDate 2026-11-14 } và báo 2 lô");
  it.todo("startHistoryRecompute người đã có điểm ở phiên bản đó thì bỏ qua (has-scores) trừ khi force");
  it.todo("startHistoryRecompute người chưa có ngày dữ liệu nào thì bỏ qua (no-data-days)");
  it.todo("startHistoryRecompute gọi lần hai cùng khoảng ngày trả exists, không sinh job thứ hai");
  it.todo("startPendingHistoryRecomputes chỉ xét người trong danh sách đồng bộ, mỗi người một lần dù có nhiều nguồn, và lọc theo userId khi có");
  it.todo("lỗi: một người lỗi đọc thì ghi failed cho người đó, người khác vẫn được xếp");
  it.todo("RLS: job của người A chỉ đọc và ghi dòng của A, không đổi dòng nào của B");
});

describe("recompute-history xếp recompute-derived ở lô cuối", () => {
  it.todo("đổi ALGO_VERSION: lô cuối xếp recompute-derived full true, Năng lượng lịch sử đọc Hồi phục của phiên bản mới thay vì mặc định 50");
  it.todo("lô chưa phải cuối, người dùng đã bị xoá hoặc nhãn dev khác ALGO_VERSION: không xếp recompute-derived");
  it.todo("lô cuối chạy lại sau lỗi: id cố định từ id job lô cuối nên không sinh job recompute-derived thứ hai");
});
