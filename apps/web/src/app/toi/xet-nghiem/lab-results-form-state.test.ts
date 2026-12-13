import type { LabResult } from "@kinetiq/contracts";
import { CreateLabResultsRequestSchema, UpdateLabResultRequestSchema } from "@kinetiq/contracts";
import { extractLabResultsFixture } from "@kinetiq/contracts/fixtures";
import { describe, expect, it } from "vitest";
import {
  buildCreateRequest,
  buildUpdatePatch,
  changeAnalyte,
  countErrors,
  emptyRow,
  formatInputNumber,
  hasErrors,
  initialFormState,
  mapApiFieldErrors,
  rowFieldId,
  rowFromInitial,
  rowFromResult,
  submitLabel,
  summarizeErrors,
  validateForm,
  validateRow,
  validateVisit,
  type LabRowState,
} from "./lab-results-form-state";

const TODAY = "2026-12-13";

function row(overrides: Partial<LabRowState> = {}): LabRowState {
  return { ...emptyRow(1), analyte: "ldl_c", unit: "mmol/L", value: "3,1", ...overrides };
}

const saved: LabResult = {
  id: "7d1c3c1e-5d0a-4a43-9b8e-2f6f1f0d2a03",
  measuredOn: "2026-12-05",
  labName: "Medlatec",
  source: "manual",
  analyte: "ldl_c",
  name: null,
  value: 3.6,
  unit: "mmol/L",
  refLow: null,
  refHigh: 3.4,
  refText: "< 3,4",
  outOfRange: true,
  createdAt: "2026-12-05T10:42:00+07:00",
  updatedAt: "2026-12-05T10:42:00+07:00",
};

describe("validateVisit", () => {
  describe("ca thường", () => {
    it("ngày hợp lệ không lỗi, kể cả đúng hôm nay", () => {
      expect(validateVisit({ measuredOn: "2026-12-05", labName: "" }, TODAY)).toEqual({});
      expect(validateVisit({ measuredOn: TODAY, labName: "Medlatec" }, TODAY)).toEqual({});
    });
  });
  describe("ca biên", () => {
    it("ngày mai là tương lai: báo kèm ngày hôm nay 13/12/2026", () => {
      expect(validateVisit({ measuredOn: "2026-12-14", labName: "" }, TODAY).measuredOn).toBe(
        "Ngày đo không được sau hôm nay (13/12/2026).",
      );
    });
    it("nơi khám dài quá 120 ký tự báo lỗi", () => {
      expect(validateVisit({ measuredOn: TODAY, labName: "a".repeat(121) }, TODAY).labName).toBe(
        "Nơi khám tối đa 120 ký tự.",
      );
    });
  });
  describe("ca lỗi", () => {
    it("ngày trống hoặc không có thật (30/02) báo 'Chọn ngày làm xét nghiệm.'", () => {
      expect(validateVisit({ measuredOn: "", labName: "" }, TODAY).measuredOn).toBe("Chọn ngày làm xét nghiệm.");
      expect(validateVisit({ measuredOn: "2026-02-30", labName: "" }, TODAY).measuredOn).toBe(
        "Chọn ngày làm xét nghiệm.",
      );
    });
  });
});

describe("validateRow", () => {
  describe("ca thường", () => {
    it("dòng đủ chỉ số, giá trị, đơn vị không lỗi", () => {
      expect(validateRow(row())).toEqual({});
    });
    it("nhận dấu phẩy và dấu chấm thập phân", () => {
      expect(validateRow(row({ value: "5,8" }))).toEqual({});
      expect(validateRow(row({ value: "5.8" }))).toEqual({});
    });
    it("chỉ số một đơn vị (huyết áp) hợp lệ khi đơn vị là mmHg", () => {
      expect(validateRow(row({ analyte: "bp_systolic", unit: "mmHg", value: "128" }))).toEqual({});
    });
    it("other cần tên; đơn vị tự do, có thể trống", () => {
      expect(validateRow(row({ analyte: "other", name: "Vitamin D", unit: "", value: "24" }))).toEqual({});
    });
  });

  describe("ca biên", () => {
    it("khoảng tham chiếu bằng nhau (cận dưới = cận trên) hợp lệ", () => {
      expect(validateRow(row({ refLow: "3,4", refHigh: "3,4" }))).toEqual({});
    });
    it("cận trên nhỏ hơn cận dưới: lỗi đặt ở ô Đến, đúng câu của hợp đồng", () => {
      expect(validateRow(row({ refLow: "5,2", refHigh: "3,9" })).refHigh).toBe(
        "Cận trên phải lớn hơn hoặc bằng cận dưới",
      );
    });
    it("giá trị âm hoặc 0 vẫn là số hợp lệ (API quyết định)", () => {
      expect(validateRow(row({ value: "0" }))).toEqual({});
      expect(validateRow(row({ value: "-1,5" }))).toEqual({});
    });
    it("số quá lớn tới mức không hữu hạn bị từ chối", () => {
      expect(validateRow(row({ value: "9".repeat(400) })).value).toBe("Giá trị phải là số, ví dụ 5,8.");
    });
    it("tên chỉ số khác dài quá 120 ký tự và đơn vị dài quá 20 ký tự báo lỗi", () => {
      const errors = validateRow(row({ analyte: "other", name: "a".repeat(121), unit: "b".repeat(21) }));
      expect(errors.name).toBe("Tên chỉ số tối đa 120 ký tự.");
      expect(errors.unit).toBe("Đơn vị tối đa 20 ký tự.");
    });
  });

  describe("ca lỗi", () => {
    it("chưa chọn chỉ số: 'Chọn chỉ số cho dòng này.'", () => {
      expect(validateRow(emptyRow(1)).analyte).toBe("Chọn chỉ số cho dòng này.");
    });
    it("giá trị trống: 'Nhập giá trị in trên phiếu.'; chữ: 'Giá trị phải là số, ví dụ 5,8.'", () => {
      expect(validateRow(row({ value: "" })).value).toBe("Nhập giá trị in trên phiếu.");
      expect(validateRow(row({ value: "   " })).value).toBe("Nhập giá trị in trên phiếu.");
      expect(validateRow(row({ value: "năm phẩy tám" })).value).toBe("Giá trị phải là số, ví dụ 5,8.");
      expect(validateRow(row({ value: "1.234,5" })).value).toBe("Giá trị phải là số, ví dụ 5,8.");
    });
    it("other thiếu tên: 'Cần nhập tên chỉ số' (câu hợp đồng)", () => {
      expect(validateRow(row({ analyte: "other", name: "  " })).name).toBe("Cần nhập tên chỉ số");
    });
    it("chỉ số hai đơn vị chưa chọn đơn vị: báo ở ô Đơn vị", () => {
      expect(validateRow(row({ unit: "" })).unit).toBe("Chọn đơn vị in trên phiếu.");
    });
    it("khoảng tham chiếu không phải số báo ở đúng ô", () => {
      const errors = validateRow(row({ refLow: "thấp", refHigh: "cao" }));
      expect(errors.refLow).toBe("Khoảng tham chiếu phải là số, ví dụ 3,9.");
      expect(errors.refHigh).toBe("Khoảng tham chiếu phải là số, ví dụ 3,9.");
    });
  });
});

describe("validateForm và tóm tắt lỗi", () => {
  it("gom lỗi lần khám và từng dòng; chỉ giữ dòng có lỗi", () => {
    const rows = [row({ key: 1 }), row({ key: 2, value: "" }), row({ key: 3, analyte: "", unit: "" })];
    const errors = validateForm({ measuredOn: "", labName: "" }, rows, TODAY);
    expect(Object.keys(errors.rows)).toEqual(["2", "3"]);
    expect(hasErrors(errors)).toBe(true);
  });

  it("thứ tự tóm tắt: lần khám trước, rồi dòng theo thứ tự trên màn; nhãn có số thứ tự dòng", () => {
    const rows = [row({ key: 7, value: "" }), row({ key: 9, analyte: "", unit: "", value: "x" })];
    const errors = validateForm({ measuredOn: "", labName: "" }, rows, TODAY);
    const entries = summarizeErrors(errors, rows);
    expect(entries.map((entry) => entry.label)).toEqual([
      "Ngày đo",
      "Chỉ số 1: Giá trị",
      "Chỉ số 2: Chỉ số",
      "Chỉ số 2: Giá trị",
    ]);
    expect(entries[1]?.id).toBe(rowFieldId(7, "value"));
    expect(countErrors(errors, rows)).toBe(4);
  });

  it("biểu mẫu hợp lệ không có lỗi", () => {
    const errors = validateForm({ measuredOn: "2026-12-05", labName: "" }, [row()], TODAY);
    expect(hasErrors(errors)).toBe(false);
  });
});

describe("mapApiFieldErrors", () => {
  const rows = [row({ key: 11 }), row({ key: 12 }), row({ key: 13 })];

  it("items.2.unit gắn vào dòng thứ 3 (đếm từ 0), ô Đơn vị, giữ nguyên câu của API", () => {
    const errors = mapApiFieldErrors(
      [{ path: "items.2.unit", message: "Dòng 3: Đơn vị phải là một trong: mmol/L, mg/dL" }],
      rows,
    );
    expect(errors.rows[13]?.unit).toBe("Dòng 3: Đơn vị phải là một trong: mmol/L, mg/dL");
    expect(errors.unmapped).toEqual([]);
  });

  it("measuredOn và labName gắn vào ô của lần khám", () => {
    const errors = mapApiFieldErrors(
      [
        { path: "measuredOn", message: "Ngày đo phải có dạng YYYY-MM-DD, ví dụ 2026-12-05." },
        { path: "labName", message: "Nơi khám phải có từ 1 đến 120 ký tự, hoặc null để xoá." },
      ],
      rows,
    );
    expect(errors.visit.measuredOn).toContain("Ngày đo");
    expect(errors.visit.labName).toContain("Nơi khám");
  });

  it("một ô nhận nhiều lỗi giữ câu đầu tiên", () => {
    const errors = mapApiFieldErrors(
      [
        { path: "items.0.value", message: "Dòng 1: Giá trị phải là một số." },
        { path: "items.0.value", message: "câu thứ hai" },
      ],
      rows,
    );
    expect(errors.rows[11]?.value).toBe("Dòng 1: Giá trị phải là một số.");
  });

  it("lỗi không gắn được vào ô (items, refText, dòng không còn) vào danh sách chưa gắn", () => {
    const errors = mapApiFieldErrors(
      [
        { path: "items", message: "Cần gửi từ 1 đến 40 dòng kết quả." },
        { path: "items.0.refText", message: "Dòng 1: Khoảng tham chiếu nguyên văn phải có từ 1 đến 100 ký tự, hoặc null." },
        { path: "items.9.value", message: "Dòng 10: Giá trị phải là một số." },
      ],
      rows,
    );
    expect(errors.unmapped).toHaveLength(3);
    expect(hasErrors(errors)).toBe(true);
  });

  it("khi sửa một dòng, đường dẫn không tiền tố (value, unit) gắn vào dòng duy nhất", () => {
    const only = [row({ key: 1 })];
    const errors = mapApiFieldErrors([{ path: "unit", message: "Đơn vị phải là một trong: mmol/L, mg/dL" }], only);
    expect(errors.rows[1]?.unit).toContain("Đơn vị");
  });

  it("đường dẫn không tiền tố khi có nhiều dòng không đoán dòng nào: vào danh sách chưa gắn", () => {
    expect(mapApiFieldErrors([{ path: "value", message: "x" }], rows).unmapped).toEqual(["x"]);
  });
});

describe("buildCreateRequest", () => {
  it("dòng hợp lệ qua được schema của hợp đồng; số có dấu phẩy thành số", () => {
    const rows = [
      row({ key: 1, analyte: "glucose_fasting", value: "5,8", refLow: "3,9", refHigh: "6,4" }),
      row({ key: 2, analyte: "other", name: " Ferritin ", unit: " ng/mL ", value: "148" }),
      row({ key: 3, analyte: "bp_systolic", unit: "mmHg", value: "128" }),
    ];
    const request = buildCreateRequest({ measuredOn: "2026-12-05", labName: "  " }, rows, "manual");
    expect(request).not.toBeNull();
    expect(CreateLabResultsRequestSchema.safeParse(request).success).toBe(true);
    expect(request?.labName).toBeNull();
    expect(request?.items[0]).toMatchObject({ analyte: "glucose_fasting", name: null, value: 5.8, refLow: 3.9, refHigh: 6.4 });
    expect(request?.items[1]).toMatchObject({ analyte: "other", name: "Ferritin", unit: "ng/mL", value: 148 });
    expect(request?.source).toBe("manual");
  });

  it("source photo và refText từ phiếu đi theo dòng", () => {
    const request = buildCreateRequest(
      { measuredOn: "2026-12-05", labName: "Medlatec" },
      [row({ refText: "< 3,4" })],
      "photo",
    );
    expect(request?.source).toBe("photo");
    expect(request?.items[0]?.refText).toBe("< 3,4");
  });

  it("còn dòng chưa hợp lệ thì không dựng thân", () => {
    expect(buildCreateRequest({ measuredOn: "2026-12-05", labName: "" }, [row({ value: "" })], "manual")).toBeNull();
  });

  it("40 dòng vẫn qua schema, 41 dòng thì không", () => {
    const make = (count: number) =>
      buildCreateRequest(
        { measuredOn: "2026-12-05", labName: "" },
        Array.from({ length: count }, (_, index) => row({ key: index + 1 })),
        "manual",
      );
    expect(CreateLabResultsRequestSchema.safeParse(make(40)).success).toBe(true);
    expect(CreateLabResultsRequestSchema.safeParse(make(41)).success).toBe(false);
  });
});

describe("buildUpdatePatch", () => {
  const visit = { measuredOn: saved.measuredOn, labName: saved.labName ?? "" };

  it("không đổi gì thì thân rỗng (không gọi API)", () => {
    expect(buildUpdatePatch(saved, visit, rowFromResult(saved))).toEqual({});
  });

  it("chỉ gửi trường đã đổi", () => {
    const patch = buildUpdatePatch(saved, visit, { ...rowFromResult(saved), value: "3,1" });
    expect(patch).toEqual({ value: 3.1 });
    expect(UpdateLabResultRequestSchema.safeParse(patch).success).toBe(true);
  });

  it("xoá nơi khám gửi labName: null; xoá cận trên gửi refHigh: null", () => {
    const patch = buildUpdatePatch(saved, { ...visit, labName: "  " }, { ...rowFromResult(saved), refHigh: "" });
    expect(patch).toEqual({ labName: null, refHigh: null });
  });

  it("đổi ngày đo gửi measuredOn mới", () => {
    expect(buildUpdatePatch(saved, { ...visit, measuredOn: "2026-12-06" }, rowFromResult(saved))).toEqual({
      measuredOn: "2026-12-06",
    });
  });

  it("đổi từ chỉ số khác sang chỉ số danh mục thì gửi name: null cùng analyte và unit", () => {
    const original: LabResult = { ...saved, analyte: "other", name: "Ferritin", unit: "ng/mL" };
    const changed = changeAnalyte(rowFromResult(original), "ldl_c");
    const patch = buildUpdatePatch(original, visit, { ...changed, value: "3,6" });
    expect(patch).toMatchObject({ analyte: "ldl_c", name: null, unit: "mmol/L" });
    expect(UpdateLabResultRequestSchema.safeParse(patch).success).toBe(true);
  });

  it("số lưu nhiều chữ số thập phân hơn ô hiển thị: giữ nguyên ô thì không gửi lại giá trị đã cắt", () => {
    const precise: LabResult = { ...saved, value: 5.123456789 };
    expect(buildUpdatePatch(precise, visit, rowFromResult(precise))).toEqual({});
  });
});

describe("changeAnalyte", () => {
  it("đổi chỉ số đặt đơn vị về đơn vị đầu của chỉ số mới, giữ giá trị và khoảng", () => {
    const next = changeAnalyte(row({ analyte: "ldl_c", unit: "mg/dL", value: "130", refHigh: "100" }), "hba1c");
    expect(next).toMatchObject({ analyte: "hba1c", unit: "%", value: "130", refHigh: "100" });
  });

  it("sang chỉ số khác: đơn vị về rỗng; về 'Chọn chỉ số': đơn vị rỗng", () => {
    expect(changeAnalyte(row(), "other").unit).toBe("");
    expect(changeAnalyte(row(), "").unit).toBe("");
  });

  it("chỉ số một đơn vị lấy luôn đơn vị đó", () => {
    expect(changeAnalyte(row(), "alt").unit).toBe("U/L");
  });
});

describe("rowFromInitial và initialFormState (đưa kết quả đọc phiếu vào biểu mẫu)", () => {
  it("không có giá trị điền sẵn: một dòng trống, ngày trống", () => {
    const state = initialFormState(undefined);
    expect(state.rows).toHaveLength(1);
    expect(state.rows[0]?.analyte).toBe("");
    expect(state.visit).toEqual({ measuredOn: "", labName: "" });
  });

  it("kết quả đọc phiếu mẫu: dòng chắc không cần soát, dòng 'low' cần soát và giá trị để trống", () => {
    const state = initialFormState(extractLabResultsFixture);
    expect(state.visit).toEqual({ measuredOn: "2026-12-05", labName: "Medlatec" });
    expect(state.rows.map((item) => item.needsReview)).toEqual([false, false, true]);
    expect(state.rows[0]).toMatchObject({ value: "5,8", unit: "mmol/L", refLow: "3,9", refHigh: "6,4" });
    expect(state.rows[0]?.rawText).toBe("Glucose 5,8 mmol/L 3,9 - 6,4");
    expect(state.rows[2]).toMatchObject({ value: "", rawText: "Triglycerid 2,?1 mmol/L < 1,7" });
  });

  it("ngày phiếu không đọc được (null) để ô ngày trống", () => {
    expect(initialFormState({ measuredOn: null, labName: null, items: [] }).visit.measuredOn).toBe("");
  });

  it("chỉ số danh mục thiếu đơn vị cần soát và để chọn đơn vị; chỉ số một đơn vị tự có đơn vị", () => {
    const base = { name: null, value: 5, refLow: null, refHigh: null, refText: null };
    expect(rowFromInitial({ ...base, analyte: "ldl_c", unit: null }, 1)).toMatchObject({ unit: "", needsReview: true });
    expect(rowFromInitial({ ...base, analyte: "alt", unit: null }, 1)).toMatchObject({ unit: "U/L", needsReview: false });
    expect(rowFromInitial({ ...base, analyte: "ldl_c", unit: "ml/ph" }, 1)).toMatchObject({ unit: "", needsReview: true });
  });

  it("dòng other giữ tên và đơn vị tự do", () => {
    const item = rowFromInitial(
      { analyte: "other", name: "Vitamin D (25-OH)", value: 24, unit: "ng/mL", refLow: 30, refHigh: 100, refText: null },
      4,
    );
    expect(item).toMatchObject({ key: 4, name: "Vitamin D (25-OH)", unit: "ng/mL", needsReview: false });
  });

  it("nhiều hơn 40 dòng điền sẵn bị cắt ở 40", () => {
    const item = { analyte: "ldl_c" as const, name: null, value: 3, unit: "mmol/L", refLow: null, refHigh: null, refText: null };
    expect(initialFormState({ measuredOn: null, labName: null, items: Array.from({ length: 45 }, () => item) }).rows).toHaveLength(40);
  });
});

describe("định dạng", () => {
  it("số vào ô nhập dùng dấu phẩy, không nhóm nghìn, không cắt chữ số quan trọng", () => {
    expect(formatInputNumber(5.8)).toBe("5,8");
    expect(formatInputNumber(1234)).toBe("1234");
    expect(formatInputNumber(1.24)).toBe("1,24");
    expect(formatInputNumber(null)).toBe("");
  });

  it("chữ nút lưu theo số dòng", () => {
    expect(submitLabel(1)).toBe("Lưu 1 kết quả");
    expect(submitLabel(6)).toBe("Lưu 6 kết quả");
  });
});
