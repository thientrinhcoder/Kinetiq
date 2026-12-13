import { describe, expect, it } from "vitest";
import { ApiException } from "../common/api-exception.js";
import { CreateLabResultsBodyPipe, LAB_FIELD_MESSAGES, LAB_NOT_OBJECT_MESSAGE, UpdateLabResultBodyPipe } from "./lab-results-body.pipe.js";

type Details = Array<{ path: string; message: string }>;

function detailsOf(run: () => unknown): Details {
  try {
    run();
  } catch (error) {
    if (error instanceof ApiException) {
      expect(error.getStatus()).toBe(400);
      const payload = error.getResponse() as { error: { code: string; details?: Details } };
      expect(payload.error.code).toBe("VALIDATION_FAILED");
      return payload.error.details ?? [];
    }
    throw error;
  }
  throw new Error("pipe lẽ ra phải từ chối thân này");
}

const hba1c = { analyte: "hba1c", value: 6.1, unit: "%", refHigh: 5.7 } as const;
const create = (body: unknown) => new CreateLabResultsBodyPipe().transform(body);
const update = (body: unknown) => new UpdateLabResultBodyPipe().transform(body);

describe("CreateLabResultsBodyPipe", () => {
  it("nhận một lần khám có hai dòng và bỏ trường lạ như userId", () => {
    const parsed = create({
      measuredOn: "2026-12-05",
      labName: "Bệnh viện Đa khoa Hà Đông",
      source: "manual",
      userId: "<mã người B>",
      items: [hba1c, { analyte: "ldl_c", value: 3.4, unit: "mmol/L", refHigh: 3.4 }],
    });
    expect(parsed).not.toHaveProperty("userId");
    expect(parsed.items).toHaveLength(2);
  });

  it("từ chối đơn vị ngoài danh mục ở đúng dòng, bằng câu của hợp đồng có tiền tố số dòng", () => {
    const details = detailsOf(() =>
      create({ measuredOn: "2026-12-05", source: "manual", items: [hba1c, { analyte: "ldl_c", value: 130, unit: "mg" }] }),
    );
    expect(details).toEqual([{ path: "items.1.unit", message: "Dòng 2: Đơn vị phải là một trong: mmol/L, mg/dL" }]);
  });

  it("chỉ số other thiếu tên bị từ chối ở dòng đó", () => {
    const details = detailsOf(() =>
      create({ measuredOn: "2026-12-05", source: "photo", items: [{ analyte: "other", value: 12, unit: "" }] }),
    );
    expect(details).toEqual([{ path: "items.0.name", message: "Dòng 1: Cần nhập tên chỉ số" }]);
  });

  it("từ chối cận trên nhỏ hơn cận dưới", () => {
    const details = detailsOf(() =>
      create({ measuredOn: "2026-12-05", source: "manual", items: [{ ...hba1c, refLow: 6, refHigh: 5 }] }),
    );
    expect(details[0]?.path).toBe("items.0.refHigh");
  });

  it("từ chối mọi lỗi theo từng trường bằng tiếng Việt, không lộ câu tiếng Anh của Zod", () => {
    const details = detailsOf(() =>
      create({ measuredOn: "05/12/2026", source: "scan", items: [{ analyte: "glucose", value: "5.6", unit: "mmol/L" }] }),
    );
    expect(details.map((d) => d.path).sort()).toEqual(["items.0.analyte", "items.0.value", "measuredOn", "source"]);
    expect(details.find((d) => d.path === "measuredOn")?.message).toBe(LAB_FIELD_MESSAGES.measuredOn);
    expect(details.find((d) => d.path === "items.0.value")?.message).toBe(`Dòng 1: ${LAB_FIELD_MESSAGES.value}`);
  });

  it("biên: 40 dòng được nhận, 41 dòng và 0 dòng bị từ chối với câu về số dòng", () => {
    const items = (n: number) => Array.from({ length: n }, () => hba1c);
    expect(create({ measuredOn: "2026-12-05", source: "manual", items: items(40) }).items).toHaveLength(40);
    for (const n of [0, 41]) {
      expect(detailsOf(() => create({ measuredOn: "2026-12-05", source: "manual", items: items(n) }))).toEqual([
        { path: "items", message: LAB_FIELD_MESSAGES.items },
      ]);
    }
  });

  it("thân không phải đối tượng nhận câu về đối tượng JSON", () => {
    expect(detailsOf(() => create(null))).toEqual([{ path: "", message: LAB_NOT_OBJECT_MESSAGE }]);
  });
});

describe("UpdateLabResultBodyPipe", () => {
  it("nhận thân một trường và giữ null tường minh", () => {
    expect(update({ value: 5.9 })).toEqual({ value: 5.9 });
    expect(update({ refHigh: null, labName: null })).toEqual({ refHigh: null, labName: null });
  });

  it("source không đổi được: thân chỉ có source coi như thân rỗng", () => {
    expect(detailsOf(() => update({ source: "photo" }))).toEqual([{ path: "", message: "Cần ít nhất một trường để cập nhật" }]);
  });

  it("thân rỗng bị từ chối", () => {
    expect(detailsOf(() => update({}))).toEqual([{ path: "", message: "Cần ít nhất một trường để cập nhật" }]);
  });

  it("đổi sang other mà không gửi tên thì pipe cho qua, API kiểm trên dòng sau khi gộp", () => {
    expect(update({ analyte: "other" })).toEqual({ analyte: "other" });
  });

  it("từ chối giá trị không phải số và ngày sai định dạng", () => {
    const details = detailsOf(() => update({ value: "6.1", measuredOn: "2026-13-40" }));
    expect(details).toHaveLength(2);
    expect(details).toContainEqual({ path: "measuredOn", message: LAB_FIELD_MESSAGES.measuredOn });
    expect(details).toContainEqual({ path: "value", message: LAB_FIELD_MESSAGES.value });
  });
});
