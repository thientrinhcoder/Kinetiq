import { vietnamToday } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { ApiException } from "../common/api-exception.js";
import {
  BODY_DATE_MESSAGE,
  BODY_EMPTY_MESSAGE,
  BODY_FIELD_MESSAGES,
  BODY_UNKNOWN_FIELD_MESSAGE,
  MeasureDateParamPipe,
  UpsertBodyMeasurementBodyPipe,
} from "./body-measurements-body.pipe.js";

type Details = Array<{ path: string; message: string }>;

function detailsOf(run: () => unknown): Details {
  try {
    run();
  } catch (error) {
    if (error instanceof ApiException) {
      expect(error.getStatus()).toBe(400);
      return (error.getResponse() as { error: { details?: Details } }).error.details ?? [];
    }
    throw error;
  }
  throw new Error("pipe lẽ ra phải từ chối");
}

const body = (value: unknown) => new UpsertBodyMeasurementBodyPipe().transform(value);

describe("UpsertBodyMeasurementBodyPipe", () => {
  it("nhận lần khám có cân nặng, tỷ lệ mỡ, khối lượng cơ", () => {
    expect(body({ weightKg: 68.4, bodyFatPct: 22.5, muscleMassKg: 49.8 })).toEqual({ weightKg: 68.4, bodyFatPct: 22.5, muscleMassKg: 49.8 });
  });

  it("câu tiếng Việt theo trường khi ngoài khoảng", () => {
    expect(detailsOf(() => body({ bodyFatPct: 75 }))).toEqual([{ path: "bodyFatPct", message: BODY_FIELD_MESSAGES.bodyFatPct }]);
    expect(BODY_FIELD_MESSAGES.bodyFatPct).toBe("Tỷ lệ mỡ phải từ 2 đến 70%.");
    expect(BODY_FIELD_MESSAGES.boneMassKg).toBe("Khối lượng xương phải từ 0,5 đến 10 kg.");
    expect(BODY_FIELD_MESSAGES.visceralFat).toBe("Mỡ nội tạng phải là số nguyên từ 1 đến 59.");
  });

  it("thân không có chỉ số nào nhận câu cần ít nhất một chỉ số", () => {
    expect(detailsOf(() => body({}))).toEqual([{ path: "", message: BODY_EMPTY_MESSAGE }]);
  });

  it("trường lạ như userId hay bmi là 400, không lặng lẽ bỏ", () => {
    expect(detailsOf(() => body({ weightKg: 68.4, userId: "<B>", bmi: 23 }))).toEqual([
      { path: "userId", message: BODY_UNKNOWN_FIELD_MESSAGE },
      { path: "bmi", message: BODY_UNKNOWN_FIELD_MESSAGE },
    ]);
  });
});

describe("MeasureDateParamPipe", () => {
  const pipe = new MeasureDateParamPipe();
  it("nhận hôm nay, từ chối ngày không có thật và ngày tương lai", () => {
    expect(pipe.transform(vietnamToday())).toBe(vietnamToday());
    expect(detailsOf(() => pipe.transform("2026-02-30"))).toEqual([{ path: "date", message: BODY_DATE_MESSAGE }]);
    expect(detailsOf(() => pipe.transform("2999-01-01"))).toEqual([{ path: "date", message: BODY_DATE_MESSAGE }]);
  });
});
