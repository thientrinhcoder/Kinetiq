import { DEFAULT_AGENT_PROFILE, type AgentProfile } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/api";
import {
  buildSafetyRows,
  conditionHints,
  DUPLICATE_INJURY_MESSAGE,
  hasErrors,
  isUnchanged,
  noteCounter,
  NOTE_TOO_LONG_MESSAGE,
  OTHER_NEEDS_NOTE_MESSAGE,
  requestFromDraft,
  saveErrorMessage,
  showsPregnancy,
  toggleCondition,
  validateDraft,
  type SafetyDraft,
} from "./safety-profile-form";

const saved: AgentProfile = {
  hrMedication: "beta_blocker",
  conditions: ["hypertension"],
  injuries: [{ area: "knee", note: "đầu gối phải" }],
  pregnant: false,
  updatedAt: "2026-12-15T13:00:00.000Z",
};

const draft = (patch: Partial<SafetyDraft> = {}): SafetyDraft => ({
  hrMedication: "none",
  conditions: [],
  injuries: [],
  pregnant: false,
  ...patch,
});

describe("dòng hiển thị trong thẻ /toi", () => {
  it("hồ sơ mặc định: Không dùng, Không có, Không có, Thai kỳ Không", () => {
    const rows = buildSafetyRows(DEFAULT_AGENT_PROFILE, "female");
    expect(rows.map((row) => [row.label, row.value])).toEqual([
      ["Thuốc ảnh hưởng nhịp tim", "Không dùng"],
      ["Bệnh nền", "Không có"],
      ["Chấn thương", "Không có"],
      ["Thai kỳ", "Không"],
    ]);
  });

  it("hồ sơ đã khai: nhãn tiếng Việt, ghi chú chấn thương và giải thích thang gắng sức", () => {
    const rows = buildSafetyRows(saved, "female");
    expect(rows[0]).toMatchObject({ value: "Nhóm chẹn beta", explanation: "Lời khuyên dùng mức gắng sức 0–10 thay nhịp/phút." });
    expect(rows[1]?.value).toBe("Tăng huyết áp");
    expect(rows[2]).toMatchObject({ value: "Đầu gối", explanation: "đầu gối phải" });
  });

  it("giới tính nam thì ẩn dòng và ô thai kỳ; chưa rõ giới tính vẫn hiện", () => {
    expect(buildSafetyRows(saved, "male").some((row) => row.key === "pregnant")).toBe(false);
    expect(showsPregnancy("male")).toBe(false);
    expect(showsPregnancy("unspecified")).toBe(true);
    expect(showsPregnancy(null)).toBe(true);
  });
});

describe("ghi chú chấn thương", () => {
  it("đếm ký tự sau khi bỏ khoảng trắng hai đầu", () => {
    expect(noteCounter("  đầu gối phải  ")).toEqual({ text: "12/80", atLimit: false, over: false });
  });

  it("đúng 80 ký tự thì có thông báo đủ, chưa là lỗi", () => {
    const note = "a".repeat(80);
    expect(noteCounter(note)).toMatchObject({ text: "80/80", atLimit: true, over: false });
    expect(hasErrors(validateDraft(draft({ injuries: [{ key: "k1", area: "knee", note }] }), "female"))).toBe(false);
  });

  it("81 ký tự thì báo lỗi và không gửi", () => {
    const errors = validateDraft(draft({ injuries: [{ key: "k1", area: "knee", note: "a".repeat(81) }] }), "female");
    expect(noteCounter("a".repeat(81)).over).toBe(true);
    expect(errors.injuries.k1).toBe(NOTE_TOO_LONG_MESSAGE);
  });

  it("vùng khác cần ghi chú; hai dòng trùng vùng và ghi chú thì báo dòng sau", () => {
    const errors = validateDraft(
      draft({
        injuries: [
          { key: "k1", area: "other", note: "  " },
          { key: "k2", area: "knee", note: "Đầu gối phải" },
          { key: "k3", area: "knee", note: "đầu gối phải " },
        ],
      }),
      "female",
    );
    expect(errors.injuries).toEqual({ k1: OTHER_NEEDS_NOTE_MESSAGE, k3: DUPLICATE_INJURY_MESSAGE });
  });
});

describe("gửi PUT", () => {
  it("cắt khoảng trắng, ô trống gửi null, không gửi khoá dòng", () => {
    const request = requestFromDraft(
      draft({ hrMedication: "beta_blocker", injuries: [{ key: "k1", area: "ankle", note: " " }, { key: "k2", area: "knee", note: " phải " }] }),
      "female",
    );
    expect(request).toEqual({
      hrMedication: "beta_blocker",
      conditions: [],
      injuries: [
        { area: "ankle", note: null },
        { area: "knee", note: "phải" },
      ],
      pregnant: false,
    });
  });

  it("giới tính nam không bao giờ gửi thai kỳ; nếu bản nháp có thì báo lỗi hợp đồng", () => {
    expect(requestFromDraft(draft({ pregnant: true }), "male").pregnant).toBe(false);
    expect(validateDraft(draft({ pregnant: true }), "male").form).toBe("Hồ sơ giới tính nam không đặt được thai kỳ");
  });

  it("không đổi gì so với hồ sơ đang lưu thì không gọi API", () => {
    const same = requestFromDraft(
      draft({ hrMedication: "beta_blocker", conditions: ["hypertension"], injuries: [{ key: "x", area: "knee", note: "đầu gối phải" }] }),
      "female",
    );
    expect(isUnchanged(saved, same)).toBe(true);
    expect(isUnchanged(saved, { ...same, hrMedication: "none" })).toBe(false);
  });

  it("bệnh nền giữ thứ tự hợp đồng và có gợi ý theo lựa chọn", () => {
    expect(toggleCondition(["diabetes"], "cardiovascular")).toEqual(["cardiovascular", "diabetes"]);
    expect(toggleCondition(["cardiovascular", "diabetes"], "cardiovascular")).toEqual(["diabetes"]);
    expect(conditionHints([])).toEqual([]);
    expect(conditionHints(["hypertension", "asthma"])).toEqual([
      "Không kê vùng 4–5, Strain mục tiêu tối đa 12.",
      "Không kê vùng 5, nhắc khởi động 10–15 phút.",
    ]);
  });

  it("lỗi 400 của API giữ câu tiếng Việt; ghi chú dài đổi thành câu của biểu mẫu", () => {
    const male = new ApiClientError({
      kind: "http",
      status: 400,
      serverMessage: "Dữ liệu gửi lên không hợp lệ.",
      details: [{ path: "pregnant", message: "Hồ sơ giới tính nam không đặt được thai kỳ" }],
    });
    expect(saveErrorMessage(male)).toBe("Hồ sơ giới tính nam không đặt được thai kỳ");
    const long = new ApiClientError({
      kind: "http",
      status: 400,
      details: [{ path: "injuries.0.note", message: "Ghi chú chấn thương dài 1–80 ký tự." }],
    });
    expect(saveErrorMessage(long)).toBe(NOTE_TOO_LONG_MESSAGE);
    expect(saveErrorMessage(new Error("x"))).toBe("Chưa lưu được giới hạn khi tập. Vui lòng thử lại.");
  });
});

describe("mục Giới hạn khi tập (giao diện)", () => {
  it.todo("đầu mục có h3 'Giới hạn khi tập', câu 'Kinetiq chỉ dùng các mục này để điều chỉnh khuyến nghị tập luyện…' và nút Sửa");
  it.todo("đang tải hiện bốn dòng khung xương; lỗi GET hiện 'Không tải được giới hạn khi tập' có Thử lại, ẩn nút Sửa");
  it.todo("bấm Sửa mở biểu mẫu ngay trong mục: bốn nhóm thuốc, năm ô tích bệnh nền, danh sách chấn thương, công tắc thai kỳ");
  it.todo("giới tính nam: không có công tắc 'Đang mang thai' trong biểu mẫu và không có dòng Thai kỳ trong thẻ");
  it.todo("Thêm chấn thương đưa tiêu điểm vào ô Vùng mới và đọc 'Đã thêm chấn thương 2'; đủ 10 thì nút bị khoá");
  it.todo("ghi chú 80 ký tự hiện 'Đã đủ 80 ký tự.', 81 ký tự bộ đếm đỏ và lưu thì khối lỗi nhận tiêu điểm");
  it.todo("lưu thành công: PUT /api/me/agent-profile, đóng biểu mẫu, dải 'Đã lưu giới hạn khi tập…' role=status, tiêu điểm về nút Sửa");
  it.todo("lưu beta_blocker xong mở / (Hôm nay) thì kê bài hiện 'Gắng sức …/10', không còn nhịp/phút");
  it.todo("API trả 401 khi lưu thì làm mới phiên; 5xx hoặc mất mạng giữ bản nháp và hiện câu lỗi");
  it.todo("liên kết /toi#gioi-han từ dải an toàn cuộn tới mục; không cuộn ngang ở 402×874 và 430×932, vùng chạm ≥ 44");
});
