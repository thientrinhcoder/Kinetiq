import type { ScoreComponent } from "@kinetiq/contracts";
import { scoreDayLowRecoveryFixture, scoreDayReadyFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it } from "vitest";
import {
  componentEffect,
  describeBaselineDelta,
  describeLoadDiff,
  describeQualityFlags,
  describeRecoveryCap,
  describeSleepNeed,
  describeStrainTargetCap,
  explainComponent,
  formatComponentValue,
} from "./explain";

function component(overrides: Partial<ScoreComponent>): ScoreComponent {
  return { key: "hrv", value: 61, unit: "ms", baseline: 58, z: 0.504, weight: 0.5, contribution: 0.252, ...overrides };
}

describe("explainComponent", () => {
  it("HRV cao hơn nền: câu, trọng số, đóng góp và chiều tác động", () => {
    expect(explainComponent(scoreDayReadyFixture.recovery.components[0]!)).toEqual({
      key: "hrv",
      sentence: "HRV đêm qua 61 ms, cao hơn nền 3 ms",
      effect: "up",
      effectLabel: "Kéo điểm lên",
      weight: "Trọng số 50%",
      contribution: "+0,25",
    });
  });

  it("ngày Hồi phục thấp: mọi thành phần kéo xuống, nhịp tim nghỉ cao hơn nền, dấu trừ U+2212", () => {
    const lines = scoreDayLowRecoveryFixture.recovery.components.map(explainComponent);
    expect(lines.map((line) => line.sentence)).toEqual([
      "HRV đêm qua 49 ms, thấp hơn nền 9 ms",
      "Nhịp tim nghỉ 57 nhịp/phút, cao hơn nền 3 nhịp/phút",
      "Giấc ngủ đêm qua 82%",
      "Nhịp thở khi ngủ 15,2 nhịp thở/phút, cao hơn nền 0,6 nhịp thở/phút",
    ]);
    expect(lines.map((line) => line.effectLabel)).toEqual([
      "Kéo điểm xuống nhiều",
      "Kéo điểm xuống",
      "Gần như không đổi điểm",
      "Kéo điểm xuống",
    ]);
    expect(lines[0]!.contribution).toBe("−0,84");
  });

  it("đóng góp 0 hiện 'Gần như không đổi điểm' và '0,00' không dấu", () => {
    const line = explainComponent(component({ key: "respiration", value: 14.5, unit: "brpm", baseline: 14.6, contribution: 0 }));
    expect(line.sentence).toBe("Nhịp thở khi ngủ 14,5 nhịp thở/phút, thấp hơn nền 0,1 nhịp thở/phút");
    expect(line.effectLabel).toBe("Gần như không đổi điểm");
    expect(line.contribution).toBe("0,00");
  });

  it("thành phần không cộng vào điểm (Giấc ngủ, Strain): không có trọng số và tác động", () => {
    const line = explainComponent(component({ key: "asleep", value: 432, unit: "min", baseline: null, z: null, weight: null, contribution: null }));
    expect(line).toMatchObject({ sentence: "Ngủ thực 7g12p", effect: null, effectLabel: null, weight: null, contribution: null });
  });

  it("ca lỗi: giá trị null hoặc khoá lạ không làm hỏng câu", () => {
    expect(explainComponent(component({ key: "resting_hr", value: null, contribution: null })).sentence).toBe(
      "Nhịp tim nghỉ: không có số đo hợp lệ, không tính vào điểm",
    );
    expect(explainComponent(component({ key: "vo2max", value: 48, unit: "ratio", baseline: null })).sentence).toBe("vo2max 48,00");
  });
});

describe("describeBaselineDelta", () => {
  it("chênh làm tròn về 0 thì nói 'bằng nền'", () => {
    expect(describeBaselineDelta(58.4, 58, "ms")).toBe("bằng nền");
  });

  it("thiếu nền hoặc giá trị không hữu hạn trả null", () => {
    expect(describeBaselineDelta(92, null, "pct")).toBeNull();
    expect(describeBaselineDelta(Number.NaN, 58, "ms")).toBeNull();
  });
});

describe("componentEffect", () => {
  it("biên 0,05 và 0,5", () => {
    expect(componentEffect(0.049)).toBe("neutral");
    expect(componentEffect(-0.05)).toBe("down");
    expect(componentEffect(0.5)).toBe("up_strong");
    expect(componentEffect(null)).toBeNull();
  });
});

describe("định dạng phần Giấc ngủ và Strain", () => {
  it("nhu cầu ngủ tách bốn phần theo Spec §5.1", () => {
    expect(describeSleepNeed(scoreDayReadyFixture.sleep.need)).toEqual([
      { label: "Nền theo tuổi", value: "7g30p" },
      { label: "Bù Strain hôm qua", value: "+17p" },
      { label: "Bù nợ ngủ", value: "+34p" },
      { label: "Trừ ngủ trưa", value: "0p" },
    ]);
    expect(describeSleepNeed({ ...scoreDayReadyFixture.sleep.need, napDeductionMin: 20 })[3]!.value).toBe("−20p");
  });

  it("tải 7/28 ngày theo Spec §7", () => {
    expect(describeLoadDiff(-18)).toBe("Tải 7 ngày thấp hơn 28 ngày 18%");
    expect(describeLoadDiff(12.4)).toBe("Tải 7 ngày cao hơn 28 ngày 12%");
    expect(describeLoadDiff(0.3)).toBe("Tải 7 ngày bằng 28 ngày");
  });

  it("định dạng giá trị theo đơn vị", () => {
    expect(formatComponentValue(111.77, "trimp")).toBe("112");
    expect(formatComponentValue(null, "ms")).toBe("—");
  });
});

describe("cờ chất lượng và trần an toàn", () => {
  it("cờ bằng lời, bỏ trùng, cờ trần an toàn tách sang câu trần", () => {
    expect(describeQualityFlags(["low_wear_coverage", "activities_only", "low_wear_coverage", "cap_illness_signs"])).toEqual([
      "Thiếu dữ liệu đeo: nhịp tim phủ dưới 60% giờ thức",
      "Chỉ tính buổi tập, không có nhịp tim cả ngày",
    ]);
    expect(describeRecoveryCap({ cap: 40, flags: ["cap_illness_signs"] })).toBe(
      "Đã giới hạn Hồi phục ở 40% vì có từ 2 dấu hiệu sắp ốm",
    );
    expect(describeRecoveryCap({ cap: null, flags: [] })).toBeNull();
  });

  it.todo("trần Strain mục tiêu 10 khi Hồi phục đỏ: 'Không quá 10,0 vì Hồi phục ở dải đỏ'");
  it("trần do nhật ký ghi ốm không nói \"hôm nay\", nên đúng cả khi xem lại một ngày cũ", () => {
    expect(describeRecoveryCap({ cap: 50, flags: ["cap_journal_sick"] })).toBe(
      "Đã giới hạn Hồi phục ở 50% vì nhật ký ghi ốm hoặc mệt",
    );
    expect(
      describeStrainTargetCap({
        recovery: { ...scoreDayReadyFixture.recovery, cap: 50, flags: ["cap_journal_sick"] },
        strain: { ...scoreDayReadyFixture.strain, target: { min: 6, max: 8, cap: 8 } },
      }),
    ).toBe("Không quá 8,0 vì nhật ký ghi ốm hoặc mệt");
  });
  it.todo("nhiều cờ trần cùng lúc nối bằng dấu phẩy theo thứ tự cờ trong API");
});

describe("activityTypeLabel", () => {
  it.todo("running → 'Chạy bộ', strength_training → 'Tập sức mạnh'");
  it.todo("ca lỗi: loại lạ hoặc chuỗi rỗng → 'Buổi tập', không hiện khoá tiếng Anh");
});
