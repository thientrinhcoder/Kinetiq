import type { KinetiqTrainingStatus, TrainingStatusDay } from "@kinetiq/contracts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { acwrText, explainRule, holdNote, hrvStatusLabel, sessionTitle, vo2Detail } from "./training-copy";
import { TrainingDayView } from "./training-day-view";

const kinetiq: KinetiqTrainingStatus = {
  value: 1.53,
  confidence: "full",
  label: "overreaching",
  rawLabel: "overreaching",
  rule: 2,
  acwr: 1.53,
  acuteLoad: 61.1,
  chronicLoad: 40.1,
  chainDays: 81,
  validSessions14d: 5,
  hrvStatus: "BALANCED",
  hrvBad: false,
  vo2: {
    trend: "up",
    delta: 1.4,
    first: { date: "2026-11-16", value: 51.7 },
    last: { date: "2026-12-08", value: 53.1 },
  },
  sessions: [
    { id: "a1", type: "boxing", name: "Võ thuật", date: "2026-12-07", load: 94.2, source: "garmin" },
    { id: "a2", type: "stop_watch", name: null, date: "2026-12-05", load: null, source: "missing" },
  ],
  flags: ["session_load_missing"],
};

const day = (over: Partial<KinetiqTrainingStatus> | null): TrainingStatusDay => ({
  date: "2026-12-08",
  algoVersion: "1.4.0",
  kinetiq: over === null ? null : { ...kinetiq, ...over },
});

const render = (value: TrainingStatusDay) => renderToStaticMarkup(createElement(TrainingDayView, { day: value }));

describe("TrainingDayView", () => {
  it("có bốn khối: trạng thái, tải tập, VO2 max, HRV Status; ghi rõ đây là ước tính", () => {
    const html = render(day({}));
    for (const slot of ["training-status", "training-load", "training-vo2", "training-hrv"]) {
      expect(html).toContain(`data-slot="${slot}"`);
    }
    expect(html).toContain("Ước tính từ tải tập, VO2 max và HRV");
    expect(html).toContain("HRV Status của Garmin");
  });

  it("nhãn, ACWR, tải 7 và 28 ngày theo định dạng Việt Nam", () => {
    const html = render(day({}));
    expect(html).toMatch(/data-slot="training-label" data-label="overreaching">Quá tải</);
    expect(html).toMatch(/data-slot="training-acwr">1,53</);
    expect(html).toContain(">61,1<");
    expect(html).toContain(">40,1<");
    expect(html).toContain("Tải gần đây quá cao so với nền 4 tuần; nên xen ngày nhẹ.");
  });

  it("câu giải thích dựng từ luật 2 kèm số ACWR", () => {
    expect(render(day({}))).toContain("ACWR 1,53 lớn hơn 1,5: tải 7 ngày gấp 1,53 lần nền 28 ngày.");
  });

  it("nhãn thô khác nhãn hiển thị thì hiện 'Chờ xác nhận' và câu giải thích vì sao đang giữ nhãn cũ", () => {
    const html = render(day({ label: "overreaching", rawLabel: "recovery", rule: 5, acwr: 0.8 }));
    expect(html).toContain("Chờ xác nhận");
    expect(html).toContain("Kết quả hôm nay là &quot;Phục hồi&quot;");
    expect(html).toContain("đang giữ &quot;Quá tải&quot;");
    expect(render(day({}))).not.toContain("Chờ xác nhận");
  });

  it("liệt kê buổi tập kèm nguồn tải; buổi thiếu tải hiện —", () => {
    const html = render(day({}));
    expect(html).toContain("Võ thuật");
    expect(html).toContain("07/12 · Garmin");
    expect(html).toContain("94,2");
    expect(html).toContain("05/12 · Thiếu tải");
    expect(html).toContain("Có buổi thiếu cả Training Load lẫn nhịp tim");
    expect(html).not.toContain("Một số buổi dùng tải tính từ nhịp tim");
  });

  it("không có buổi nào thì ghi rõ, không để khối trống", () => {
    expect(render(day({ sessions: [], flags: [] }))).toContain("Chưa có buổi tập nào trong 7 ngày gần nhất.");
  });

  it("VO2 max tăng hiện mức, giá trị cuối và khoảng ngày; chưa rõ thì nói cần gì", () => {
    const up = render(day({}));
    expect(up).toMatch(/data-trend="up">Tăng</);
    expect(up).toContain("53,1 ml/kg/phút");
    expect(up).toContain("+1,4 ml/kg/phút từ 16/11 đến 08/12");
    const unknown = render(day({ vo2: { trend: "unknown", delta: null, first: null, last: null } }));
    expect(unknown).toMatch(/data-trend="unknown">Chưa rõ</);
    expect(unknown).toContain("Cần ít nhất hai lần đo cách nhau từ 7 ngày");
  });

  it("HRV Status Thấp được coi là xấu, Cân bằng thì không; thiếu thì nói nhãn chỉ dựa vào tải và VO2 max", () => {
    expect(render(day({ hrvStatus: "LOW", hrvBad: true }))).toContain("được coi là xấu");
    expect(render(day({}))).toContain("không làm nhãn nặng hơn");
    const none = render(day({ hrvStatus: null }));
    expect(none).toContain("Garmin chưa trả HRV Status");
  });

  it("ngày chưa có dòng điểm: trạng thái trống, không có số bịa", () => {
    const html = render(day(null));
    expect(html).toContain("Chưa có trạng thái tập luyện cho ngày này");
    expect(html).not.toContain("training-load");
  });
});

describe("explainRule: câu giải thích theo luật (Spec §19.2)", () => {
  const base = { acwr: 1.05, chainDays: 40, validSessions14d: 6, hrvStatus: "BALANCED", hrvBad: false, vo2: kinetiq.vo2 };
  it("luật 1: chuỗi ngắn hoặc thiếu buổi", () => {
    expect(explainRule({ ...base, rule: 1, chainDays: 20 })).toContain("Chuỗi tải mới có 20 ngày");
    expect(explainRule({ ...base, rule: 1, validSessions14d: 2 })).toContain("Chỉ có 2 buổi tập hợp lệ");
  });
  it("luật 2: ACWR cao, hoặc ACWR vượt 1,3 cùng HRV xấu", () => {
    expect(explainRule({ ...base, rule: 2, acwr: 1.67 })).toContain("lớn hơn 1,5");
    expect(explainRule({ ...base, rule: 2, acwr: 1.39, hrvStatus: "LOW", hrvBad: true })).toBe(
      "ACWR 1,39 lớn hơn 1,3 và HRV Status của Garmin ở mức thấp.",
    );
  });
  it("luật 3: VO2 max giảm, HRV xấu, hoặc cả hai", () => {
    const down = { trend: "down" as const, delta: -0.7, first: null, last: null };
    expect(explainRule({ ...base, rule: 3, vo2: down })).toBe("ACWR 1,05 ở mức đủ tải (từ 0,8 trở lên) nhưng VO2 max giảm 0,7 trong 28 ngày.");
    expect(explainRule({ ...base, rule: 3, hrvStatus: "POOR", hrvBad: true })).toContain("HRV Status của Garmin ở mức kém");
    expect(explainRule({ ...base, rule: 3, vo2: down, hrvStatus: "LOW", hrvBad: true })).toContain("và HRV Status");
  });
  it("luật 4 đến 7", () => {
    expect(explainRule({ ...base, rule: 4, acwr: 0.33 })).toContain("nhỏ hơn 0,5");
    expect(explainRule({ ...base, rule: 4, acwr: 0.56, vo2: { trend: "down", delta: -0.9, first: null, last: null } })).toContain("VO2 max giảm 0,9");
    expect(explainRule({ ...base, rule: 5, acwr: 0.56 })).toContain("nhỏ hơn 0,8");
    expect(explainRule({ ...base, rule: 6, acwr: 0.83 })).toContain("từ 0,8 đến dưới 1,0");
    expect(explainRule({ ...base, rule: 7, acwr: 1.08 })).toContain("từ 1,0 đến 1,3");
    expect(explainRule({ ...base, rule: 7, acwr: 1.4 })).toContain("từ 1,0 đến 1,5");
  });
});

describe("ACWR trong câu giải thích không tự mâu thuẫn với ngưỡng so sánh", () => {
  const base = { chainDays: 40, validSessions14d: 6, hrvStatus: "BALANCED", hrvBad: false, vo2: kinetiq.vo2 };

  it("giá trị làm tròn hai chữ số bằng đúng ngưỡng thì hiện ba chữ số", () => {
    expect(explainRule({ ...base, rule: 5, acwr: 0.7963 })).toBe("ACWR 0,796 nhỏ hơn 0,8: tải 7 ngày nhẹ hơn nền 28 ngày.");
    expect(explainRule({ ...base, rule: 3, acwr: 0.8037, vo2: { trend: "down", delta: -0.7, first: null, last: null } })).toContain("ACWR 0,804 ở mức đủ tải (từ 0,8 trở lên)");
    expect(explainRule({ ...base, rule: 2, acwr: 1.5042 })).toContain("ACWR 1,504 lớn hơn 1,5");
    expect(explainRule({ ...base, rule: 4, acwr: 0.4961 })).toContain("ACWR 0,496 nhỏ hơn 0,5");
  });

  it("ba chữ số vẫn trùng ngưỡng thì thêm chữ số nữa", () => {
    expect(acwrText(0.7998, [0.8])).toBe("0,7998");
    expect(acwrText(1.2996, [1.0, 1.3])).toBe("1,2996");
  });

  it("giá trị không sát ngưỡng giữ hai chữ số", () => {
    expect(explainRule({ ...base, rule: 5, acwr: 0.7 })).toContain("ACWR 0,70 nhỏ hơn 0,8");
    expect(explainRule({ ...base, rule: 6, acwr: 0.83 })).toContain("ACWR 0,83 từ 0,8");
    expect(explainRule({ ...base, rule: 7, acwr: 1.08 })).toContain("ACWR 1,08 từ 1,0");
    expect(acwrText(1.1, [1.0, 1.3])).toBe("1,10");
  });

  it("đúng bằng ngưỡng: ba chữ số, không kéo dài thêm", () => {
    expect(acwrText(0.8, [0.8])).toBe("0,800");
    expect(acwrText(1.0, [1.0, 1.3])).toBe("1,000");
  });
});

describe("tiện ích hiển thị", () => {
  it("nhãn HRV Status Việt hoá; giá trị lạ hoặc thiếu không hiện", () => {
    expect(hrvStatusLabel("balanced")).toBe("Cân bằng");
    expect(hrvStatusLabel("UNBALANCED")).toBe("Lệch cân bằng");
    expect(hrvStatusLabel("NONE")).toBeNull();
    expect(hrvStatusLabel(null)).toBeNull();
  });
  it("tên buổi theo loại Garmin; loại lạ dùng tên buổi, không lộ mã tiếng Anh", () => {
    expect(sessionTitle("trail_running", null)).toBe("Chạy địa hình");
    expect(sessionTitle("kite_surfing", "Lướt ván diều")).toBe("Lướt ván diều");
    expect(sessionTitle("kite_surfing", null)).toBe("Buổi tập");
  });
  it("holdNote chỉ có khi nhãn thô khác nhãn hiển thị", () => {
    expect(holdNote("recovery", "recovery")).toBeNull();
    expect(holdNote("recovery", "productive")).toContain("hai ngày liên tiếp");
  });
  it("vo2Detail thiếu số đo thì giải thích cần gì", () => {
    expect(vo2Detail({ trend: "unknown", delta: null, first: null, last: null })).toContain("hai lần đo");
  });
});
