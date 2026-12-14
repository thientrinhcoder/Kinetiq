import { describe, expect, it } from "vitest";
import { scoreDataRange, stressHistoryRange, trainingDataRange } from "./score-store.js";

describe("loadScoreDataset", () => {
  it.todo("đọc sleeps, daily_metrics, profiles trong [ngày nhỏ nhất − 31, ngày lớn nhất + 1] dưới withUserContext của chính người đó");
  it.todo("cửa sổ Strain từng ngày đọc qua readStrainInput; chỉ lấy buổi tập chính, id là mã buổi tập phía nguồn");
  it.todo("HRmax và mốc vùng từ readHrProfile; chưa có profiles thì năm sinh null, giới tính unspecified, nền ngủ null");
  it.todo("nhịp cao nhất theo ngày lịch Việt Nam chỉ tính mẫu 30–230");
  it.todo("người A không đọc được dòng của người B (RLS)");
  it.todo("sickDates là các ngày có mục nhật ký sick trong [baselineFrom, ngày lớn nhất + 1]; không có nhật ký thì tập rỗng");
});

describe("saveScores", () => {
  it.todo("upsert theo (user_id, score_date, kind, algo_version): chạy lại không thêm dòng, giữ id và created_at");
  it.todo("ngày trong scope không còn kind recovery (mất HRV): xoá dòng recovery cùng algo_version, giữ dòng phiên bản khác");
  it.todo("dòng ngoài scope (người khác, ngày khác, algo_version khác): ném RangeError, không ghi gì");
  it.todo("upsert và xoá cùng một transaction: lỗi giữa chừng không để lại dòng nào");
});

describe("scoreDataRange", () => {
  it.todo("['2026-12-10', '2026-12-01'] cho from 2026-10-31, to 2026-12-11");
  it.todo("danh sách rỗng: ném RangeError tiếng Việt");
});

describe("recomputeUserScores khi người dùng đã bị xoá", () => {
  it.todo("vi phạm khoá ngoại scores_user_id_user_id_fk: trả userGone, không ném lỗi để pg-boss khỏi thử lại");
  it.todo("lỗi khoá ngoại khác hoặc lỗi DB khác: vẫn ném lại để pg-boss thử lại");
  it.todo("tính lại lịch sử: người đã bị xoá thì không xếp lô kế tiếp và báo lô cuối");
});

describe("loadScoreDataset: cân nặng", () => {
  it.todo("lần khám 68,5 kg ngày 01/12 và cân Garmin 67,9 kg ngày 08/12: bodyWeights có cả hai, Strain ngày 05/12 dùng 68,5");
  it.todo("lần cân mới nhất trước đầu khoảng đọc vẫn nằm trong bodyWeights để ngày đầu khoảng có cân nặng");
  it.todo("không có lần cân nào thì bodyWeights rỗng và cờ bodyweight_sets_skipped được giữ");
});

describe("trainingDataRange", () => {
  it("ngày nhỏ nhất 2026-12-08: cửa sổ Strain từ 112 ngày trước, nền từ 28 ngày trước đó, VO2 max từ 40 ngày trước", () => {
    expect(trainingDataRange(["2026-12-10", "2026-12-08"])).toEqual({
      hrFrom: "2026-08-18",
      baselineFrom: "2026-07-21",
      vo2From: "2026-10-29",
    });
  });
  it("rộng hơn khoảng đọc của bốn điểm đầu và danh sách rỗng ném RangeError", () => {
    const { from } = scoreDataRange(["2026-12-08"]);
    expect(trainingDataRange(["2026-12-08"]).hrFrom < from).toBe(true);
    expect(() => trainingDataRange([])).toThrow(RangeError);
  });
});

describe("stressHistoryRange", () => {
  it("ngày nhỏ nhất 2026-12-08, lớn nhất 2026-12-10: từ 29 ngày trước ngày nhỏ nhất tới ngày lớn nhất", () => {
    expect(stressHistoryRange(["2026-12-10", "2026-12-08"])).toEqual({ from: "2026-11-09", to: "2026-12-10" });
  });
  it("danh sách rỗng ném RangeError", () => {
    expect(() => stressHistoryRange([])).toThrow(RangeError);
  });
});
