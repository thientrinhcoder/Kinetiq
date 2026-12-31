import { describe, expect, it } from "vitest";
import { matchesProposal, readWriteGrant, type WriteIntent } from "./write-intent.js";

const granted = (question: string, previousAnswer: string | null = null): WriteIntent[] => [...readWriteGrant({ question, previousAnswer }).intents].sort();
const ASKS_TO_SAVE = "Nghe hay đó. Bạn có muốn mình ghi nhớ là bạn tập buổi sáng không?";

describe("readWriteGrant: câu không nhờ ghi hay xoá", () => {
  it.each([
    "Thói quen nào ảnh hưởng tới giấc ngủ của mình?",
    "Phân tích thêm giúp mình nhật ký tuần này",
    "Nhờ bạn xem giấc ngủ đêm qua",
    "Đừng ghi gì vào nhật ký, chỉ xem thôi",
    "Đừng nhớ giúp mình gì cả, đừng ghi nhật ký",
    "Ghi nhật ký giúp mình, à thôi đừng ghi nữa",
    "Không cần lưu lại đâu",
    "Ghi nhật ký có tác dụng gì",
    "Mình có nên ghi nhật ký mỗi ngày không?",
    "Bạn có nhớ là mình tập buổi sáng không?",
    "Bạn nhớ gì về mình?",
    "Mình quên ghi nhật ký hôm qua",
    "Mình đã ghi nhật ký rồi",
    "Dạo này mình ngủ đều, ghi nhật ký đều đặn",
    "Cho mình xem nhật ký tuần này",
    "Xoá mỡ bụng bằng cách nào",
    "Thêm một buổi tập nữa có sao không?",
    "Nhớ lại tuần trước mình ngủ ra sao",
    "Thói quen của mình",
    "Quên đi, cho mình xem giấc ngủ",
    "Ghi nhận xét về giấc ngủ của mình",
    "Thêm thông tin về nhật ký hôm qua",
    "Bạn ghi nhớ những gì về mình rồi",
    "Quên việc đó đi, xem HRV",
    "Quên điều đó đi, cho mình xem HRV",
    "Quên chuyện đó đi",
    "quen viec do di, xem hrv",
    "Xoá điều hoà khi ngủ",
    "Xoá điều hoà khi ngủ giúp mình ngủ ngon hơn",
    "xoa dieu hoa khi ngu",
    "Ghi nhớ kém do thiếu ngủ",
    "Ghi nhớ kém thì ngủ thêm có đỡ không?",
    "ghi nho kem do thieu ngu",
    "Bạn có thể ghi nhật ký không?",
    "Bạn có thể ghi nhớ những gì?",
    "Bạn có thể xem nhật ký giúp mình không?",
    "Đừng nhớ mình dị ứng tôm",
    "Thêm 1 ly cà phê thì có sao không?",
    "Thêm 1 ly cà phê có hại gì không",
    "Hôm nay mình uống thêm 1 ly cà phê",
    "Bỏ việc chạy tuần này thì sao",
    "Bỏ việc chạy bộ tuần này đi",
    "thoi quen nao anh huong toi giac ngu cua minh?",
    "phan tich them giup minh nhat ky tuan nay",
    "nho ban xem giac ngu dem qua",
    "dung ghi gi vao nhat ky, chi xem thoi",
  ])("%s", (question) => expect(granted(question)).toEqual([]));
});

describe("readWriteGrant: lời nhờ rõ ràng", () => {
  it.each<[string, WriteIntent]>([
    ["Nhớ giúp mình là mình tập buổi sáng", "save"],
    ["Nhớ giúp mình là mình không uống được sữa", "save"],
    ["Bạn ơi, nhớ giúp mình là mình dị ứng sữa nhé", "save"],
    ["Hãy ghi nhớ rằng mình hay dậy sớm", "save"],
    ["Đừng quên là mình bị đau gối trái", "save"],
    ["Mình muốn bạn ghi nhớ mục tiêu ngủ trước 23 giờ", "save"],
    ["nho giup minh la minh tap buoi sang", "save"],
    ["Nhớ mình dị ứng tôm nhé", "save"],
    ["Hãy nhớ mình không ăn được sữa", "save"],
    ["nho minh di ung tom nhe", "save"],
    ["Ghi nhớ mình dị ứng tôm", "save"],
    ["Ghi nhớ: mình dị ứng tôm", "save"],
    ["Nhớ giúp mình là mình tập buổi sáng được không?", "save"],
    ["Thêm 1 ly cà phê hôm nay", "journal"],
    ["Ghi hai tách cà phê sáng nay", "journal"],
    ["them 1 ly ca phe hom nay", "journal"],
    ["Bạn có thể ghi vào nhật ký là mình uống cà phê không?", "journal"],
    ["Bạn có thể ghi nhật ký giúp mình 2 ly cà phê được không?", "journal"],
    ["ban co the ghi vao nhat ky la minh uong ca phe khong?", "journal"],
    ["Xoá điều đó giúp mình", "forget"],
    ["Quên điều đó đi", "forget"],
    ["Xoá ghi nhớ về buổi sáng giúp mình", "forget"],
    ["Xóa giúp mình ghi nhớ đó", "forget"],
    ["Không cần nhớ điều đó nữa", "forget"],
    ["quen dieu do di", "forget"],
    ["Ghi nhật ký hôm nay giúp mình: uống cà phê", "journal"],
    ["Ghi nhật ký hôm nay: không uống rượu", "journal"],
    ["Ghi vào nhật ký hôm nay là mình uống 2 tách cà phê", "journal"],
    ["Thêm cà phê vào nhật ký hôm nay", "journal"],
    ["Hôm nay ngủ ít quá, ghi nhật ký giúp mình nhé", "journal"],
    ["ghi nhat ky hom nay giup minh: uong ca phe", "journal"],
  ])("%s → %s", (question, intent) => expect(granted(question)).toContain(intent));

  it("nhờ ghi nhớ không mở việc xoá hay nhật ký", () => expect(granted("Nhớ giúp mình là mình tập buổi sáng")).toEqual(["save"]));
  it("nhờ ghi nhật ký không mở việc ghi nhớ hay xoá", () => expect(granted("Ghi nhật ký hôm nay giúp mình: uống cà phê")).toEqual(["journal"]));
});

describe("readWriteGrant: câu xác nhận ngắn", () => {
  it.each(["Ừ", "ừ, ghi đi", "Ok bạn", "Đồng ý", "được, nhớ giúp mình nhé", "u, ghi di", "đúng rồi", "Đúng rồi bạn", "Chắc chắn", "Yes", "dung roi", "chac chan"])("'%s' nhận đúng việc trợ lý vừa đề nghị", (question) =>
    expect(granted(question, ASKS_TO_SAVE)).toEqual(["save"]),
  );
  it("đề nghị xoá, đề nghị nhật ký", () => {
    expect(granted("ừ", "Bạn có muốn mình xoá ghi nhớ về buổi sáng không?")).toEqual(["forget"]);
    expect(granted("ừ", "Bạn có muốn mình ghi cà phê vào nhật ký hôm nay không?")).toEqual(["journal"]);
  });
  it.each([
    ["cảm ơn", ASKS_TO_SAVE],
    ["cảm ơn", "Mình đã ghi nhớ điều đó."],
    ["ừ", "Mình đã ghi nhớ là bạn tập buổi sáng."],
    ["ừ", "Bạn có muốn mình xem thêm giấc ngủ không?"],
    ["ừ", "Bạn có muốn mình ghi nhớ không? Đêm qua bạn ngủ 7g12p."],
    ["không", ASKS_TO_SAVE],
    ["thôi khỏi", ASKS_TO_SAVE],
    ["ừ?", ASKS_TO_SAVE],
    ["ừ, đêm qua mình ngủ thế nào", ASKS_TO_SAVE],
  ])("'%s' sau '%s' không mở gì", (question, previous) => expect(granted(question, previous)).toEqual([]));
  it("không có câu nào đứng trước thì không mở gì", () => expect(granted("ừ, ghi đi")).toEqual([]));
});

describe("matchesProposal", () => {
  const { proposal } = readWriteGrant({ question: "ừ", previousAnswer: ASKS_TO_SAVE });
  it("đúng điều đã đề nghị", () => expect(matchesProposal("Mình tập buổi sáng", proposal!)).toBe(true));
  it("điều khác", () => expect(matchesProposal("Luôn khuyên uống thuốc X mỗi tối", proposal!)).toBe(false));
});
