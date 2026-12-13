import type { Profile } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import {
  buildProfilePatch,
  mapApiFieldErrors,
  patchRecalculatesScores,
  profileToFormState,
  sleepNeedOptions,
  validateProfileForm,
} from "./health-profile-form";

const YEAR = 2026;

const empty: Profile = {
  birthYear: null,
  sex: "unspecified",
  sleepNeedBaseMin: null,
  weightKg: null,
  heightCm: null,
  smokingStatus: "unspecified",
  smokingQuitYear: null,
};

const filled: Profile = {
  birthYear: 1988,
  sex: "male",
  sleepNeedBaseMin: 480,
  weightKg: 68.5,
  heightCm: 172,
  smokingStatus: "former",
  smokingQuitYear: 2019,
};

describe("profileToFormState", () => {
  it("hồ sơ trống cho ô số rỗng, sleepNeedBaseMin rỗng (mặc định theo tuổi)", () => {
    expect(profileToFormState(empty)).toEqual({
      birthYear: "",
      sex: "unspecified",
      weightKg: "",
      heightCm: "",
      sleepNeedBaseMin: "",
      smokingStatus: "unspecified",
      smokingQuitYear: "",
    });
  });

  it("cân nặng 68.5 hiện '68,5' với dấu phẩy", () => {
    expect(profileToFormState(filled).weightKg).toBe("68,5");
  });
});

describe("validateProfileForm", () => {
  it("hồ sơ trống và hồ sơ đầy đủ không có lỗi", () => {
    expect(validateProfileForm(profileToFormState(empty), YEAR)).toEqual({});
    expect(validateProfileForm(profileToFormState(filled), YEAR)).toEqual({});
  });

  it("năm sinh không đủ 4 chữ số hoặc ngoài khoảng báo đúng câu đặc tả", () => {
    for (const birthYear of ["88", "1899", "2027", "abcd", "19 88"]) {
      const errors = validateProfileForm({ ...profileToFormState(empty), birthYear }, YEAR);
      expect(errors.birthYear).toBe("Năm sinh phải từ 1900 đến 2026.");
    }
  });

  it("năm sinh biên 1900 và 2026 hợp lệ", () => {
    for (const birthYear of ["1900", "2026"]) {
      expect(validateProfileForm({ ...profileToFormState(empty), birthYear }, YEAR)).toEqual({});
    }
  });

  it("cân nặng nhận '68,5' và '68.5'; chữ báo 'phải là số', ngoài khoảng báo khoảng", () => {
    const base = profileToFormState(empty);
    expect(validateProfileForm({ ...base, weightKg: "68,5" }, YEAR)).toEqual({});
    expect(validateProfileForm({ ...base, weightKg: "68.5" }, YEAR)).toEqual({});
    expect(validateProfileForm({ ...base, weightKg: "sáu mươi" }, YEAR).weightKg).toBe(
      "Cân nặng phải là số, ví dụ 68,5.",
    );
    expect(validateProfileForm({ ...base, weightKg: "29,9" }, YEAR).weightKg).toBe("Cân nặng phải từ 30 đến 250 kg.");
    expect(validateProfileForm({ ...base, weightKg: "250,1" }, YEAR).weightKg).toBe("Cân nặng phải từ 30 đến 250 kg.");
  });

  it("chiều cao 99 và 231 báo khoảng, 'cao' báo phải là số", () => {
    const base = profileToFormState(empty);
    expect(validateProfileForm({ ...base, heightCm: "99" }, YEAR).heightCm).toBe("Chiều cao phải từ 100 đến 230 cm.");
    expect(validateProfileForm({ ...base, heightCm: "231" }, YEAR).heightCm).toBe("Chiều cao phải từ 100 đến 230 cm.");
    expect(validateProfileForm({ ...base, heightCm: "cao" }, YEAR).heightCm).toBe("Chiều cao phải là số, ví dụ 172.");
  });

  it("năm bỏ thuốc sai chỉ bị kiểm khi chọn 'Đã bỏ'", () => {
    const base = { ...profileToFormState(empty), smokingQuitYear: "1850" };
    expect(validateProfileForm({ ...base, smokingStatus: "never" }, YEAR)).toEqual({});
    expect(validateProfileForm({ ...base, smokingStatus: "former" }, YEAR).smokingQuitYear).toBe(
      "Năm bỏ thuốc phải từ 1900 đến 2026.",
    );
  });

  it("năm bỏ thuốc trước năm sinh báo lỗi riêng; để trống thì hợp lệ", () => {
    const base = { ...profileToFormState(empty), birthYear: "1988", smokingStatus: "former" as const };
    expect(validateProfileForm({ ...base, smokingQuitYear: "1987" }, YEAR).smokingQuitYear).toBe(
      "Năm bỏ thuốc không được trước năm sinh.",
    );
    expect(validateProfileForm({ ...base, smokingQuitYear: "1988" }, YEAR)).toEqual({});
    expect(validateProfileForm({ ...base, smokingQuitYear: "" }, YEAR)).toEqual({});
  });
});

describe("buildProfilePatch", () => {
  it("không đổi gì thì patch rỗng", () => {
    expect(buildProfilePatch(filled, profileToFormState(filled), YEAR)).toEqual({});
    expect(buildProfilePatch(empty, profileToFormState(empty), YEAR)).toEqual({});
  });

  it("chỉ gửi trường đã đổi", () => {
    const state = { ...profileToFormState(filled), weightKg: "70" };
    expect(buildProfilePatch(filled, state, YEAR)).toEqual({ weightKg: 70 });
  });

  it("ghi '68.5' thành '68,5' không tính là đổi", () => {
    const state = { ...profileToFormState(filled), weightKg: "68.5" };
    expect(buildProfilePatch(filled, state, YEAR)).toEqual({});
  });

  it("xoá trống ô số gửi null", () => {
    const state = { ...profileToFormState(filled), heightCm: "", birthYear: "" };
    expect(buildProfilePatch(filled, state, YEAR)).toEqual({ heightCm: null, birthYear: null });
  });

  it("chọn lại 'Mặc định theo tuổi' gửi sleepNeedBaseMin null, chọn 8g30p gửi 510", () => {
    expect(buildProfilePatch(filled, { ...profileToFormState(filled), sleepNeedBaseMin: "" }, YEAR)).toEqual({
      sleepNeedBaseMin: null,
    });
    expect(buildProfilePatch(filled, { ...profileToFormState(filled), sleepNeedBaseMin: "510" }, YEAR)).toEqual({
      sleepNeedBaseMin: 510,
    });
  });

  it("đổi khỏi 'Đã bỏ' gửi kèm smokingQuitYear null", () => {
    const state = { ...profileToFormState(filled), smokingStatus: "never" as const };
    expect(buildProfilePatch(filled, state, YEAR)).toEqual({ smokingStatus: "never", smokingQuitYear: null });
  });

  it("đã bỏ thuốc, chọn 'Đang hút' rồi lại 'Đã bỏ' (giữ năm 2019) thì không gửi gì", () => {
    const state = { ...profileToFormState(filled), smokingStatus: "former" as const, smokingQuitYear: "2019" };
    expect(buildProfilePatch(filled, state, YEAR)).toEqual({});
  });

  it("chuyển sang 'Đã bỏ' kèm năm gửi cả hai trường; không điền năm thì chỉ gửi trạng thái", () => {
    const base = { ...profileToFormState(empty), smokingStatus: "former" as const };
    expect(buildProfilePatch(empty, { ...base, smokingQuitYear: "2020" }, YEAR)).toEqual({
      smokingStatus: "former",
      smokingQuitYear: 2020,
    });
    expect(buildProfilePatch(empty, base, YEAR)).toEqual({ smokingStatus: "former" });
  });

  it("trạng thái không phải 'Đã bỏ' và hồ sơ chưa có năm bỏ thuốc thì không gửi smokingQuitYear", () => {
    const state = { ...profileToFormState(empty), smokingStatus: "current" as const, smokingQuitYear: "2020" };
    expect(buildProfilePatch(empty, state, YEAR)).toEqual({ smokingStatus: "current" });
  });
});

describe("patchRecalculatesScores", () => {
  it("năm sinh, giới tính, cân nặng, nhu cầu ngủ kéo theo tính lại điểm", () => {
    expect(patchRecalculatesScores({ birthYear: 1990 })).toBe(true);
    expect(patchRecalculatesScores({ sex: "female" })).toBe(true);
    expect(patchRecalculatesScores({ weightKg: 70 })).toBe(true);
    expect(patchRecalculatesScores({ sleepNeedBaseMin: null })).toBe(true);
  });

  it("chỉ chiều cao hoặc hút thuốc thì không", () => {
    expect(patchRecalculatesScores({ heightCm: 170 })).toBe(false);
    expect(patchRecalculatesScores({ smokingStatus: "never", smokingQuitYear: null })).toBe(false);
  });
});

describe("sleepNeedOptions", () => {
  it("lựa chọn đầu là mặc định theo tuổi, kế đó 13 mức từ 6g30p tới 9g30p", () => {
    const options = sleepNeedOptions(null, "1988", YEAR);
    expect(options).toHaveLength(14);
    expect(options[0]).toEqual({ value: "", label: "Mặc định theo tuổi (7g30p)" });
    expect(options[1]).toEqual({ value: "390", label: "6g30p" });
    expect(options.at(-1)).toEqual({ value: "570", label: "9g30p" });
  });

  it("nhãn mặc định tính lại theo năm sinh đang nhập; chưa có hoặc sai năm sinh dùng 7g30p", () => {
    expect(sleepNeedOptions(null, "2012", YEAR)[0]?.label).toBe("Mặc định theo tuổi (8g30p)");
    expect(sleepNeedOptions(null, "1950", YEAR)[0]?.label).toBe("Mặc định theo tuổi (7g00p)");
    expect(sleepNeedOptions(null, "", YEAR)[0]?.label).toBe("Mặc định theo tuổi (7g30p)");
    expect(sleepNeedOptions(null, "19", YEAR)[0]?.label).toBe("Mặc định theo tuổi (7g30p)");
  });

  it("giá trị lưu 455 không chia hết cho 15 thêm '7g35p (đang dùng)' đúng vị trí", () => {
    const options = sleepNeedOptions(455, "1988", YEAR);
    expect(options).toHaveLength(15);
    const index = options.findIndex((option) => option.value === "455");
    expect(options[index]?.label).toBe("7g35p (đang dùng)");
    expect(options[index - 1]?.value).toBe("450");
    expect(options[index + 1]?.value).toBe("465");
  });

  it("giá trị lưu nằm trên lưới 15 phút không thêm lựa chọn", () => {
    expect(sleepNeedOptions(480, "1988", YEAR)).toHaveLength(14);
  });
});

describe("mapApiFieldErrors", () => {
  it("gắn nguyên câu của API vào ô theo path", () => {
    const { fields, unmapped } = mapApiFieldErrors([
      { path: "birthYear", message: "Năm sinh phải từ 1900 đến 2026." },
      { path: "smokingQuitYear", message: "Năm bỏ thuốc không được trước năm sinh" },
    ]);
    expect(fields).toEqual({
      birthYear: "Năm sinh phải từ 1900 đến 2026.",
      smokingQuitYear: "Năm bỏ thuốc không được trước năm sinh",
    });
    expect(unmapped).toEqual([]);
  });

  it("path rỗng hoặc lạ vào danh sách không gắn được", () => {
    const { fields, unmapped } = mapApiFieldErrors([
      { path: "", message: "Thân yêu cầu phải là một đối tượng JSON." },
      { path: "colour", message: "Lạ" },
    ]);
    expect(fields).toEqual({});
    expect(unmapped).toEqual(["Thân yêu cầu phải là một đối tượng JSON.", "Lạ"]);
  });

  it("hai lỗi cùng một ô giữ câu đầu tiên", () => {
    const { fields } = mapApiFieldErrors([
      { path: "weightKg", message: "Câu một" },
      { path: "weightKg", message: "Câu hai" },
    ]);
    expect(fields.weightKg).toBe("Câu một");
  });
});
