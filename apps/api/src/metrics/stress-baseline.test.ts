import { describe, it } from "vitest";

describe("readStressBaselineAt", () => {
  it.todo("đủ ngày: nền Căng thẳng TB 28 ngày trước end (không gồm end), mean = μ, sd = σ, low = μ − σ, high = μ + σ");
  it.todo("ví dụ μ 31, σ 6 trả { mean 31, sd 6, low 25, high 37 } (chú giải 'Nền của bạn 25–37')");
  it.todo("nền còn learning (ít ngày Căng thẳng): trả null");
  it.todo("chỉ đọc dòng stress của derived_days của chính người dùng qua RLS; ngày avg null bị bỏ khỏi nền");
});
