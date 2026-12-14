import type { JournalEntry, JournalItem } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/api";
import {
  addDaysToDate,
  buildFormValues,
  buildPutRequest,
  currentJournalDate,
  describeJournalFailure,
  NETWORK_MESSAGE,
  SAVE_FAILED_MESSAGE,
  groupJournalItems,
  isDefaultPresetSelection,
  journalDayHref,
  journalFormTitle,
  mapEntryApiErrors,
  journalPromptOwner,
  promptStorageKey,
  reuseLabel,
  resolveJournalDate,
  setDose,
  shouldOpenJournalPrompt,
  shortDate,
  staleJournalPromptKeys,
  summarizeEntries,
  visibleFormItems,
  weekdayDateLabel,
} from "./journal-logic";

let idCounter = 0;
function item(partial: Partial<JournalItem> & Pick<JournalItem, "name" | "category" | "kind">): JournalItem {
  idCounter += 1;
  return {
    id: `00000000-0000-4000-8000-${idCounter.toString(16).padStart(12, "0")}`,
    key: null,
    defaultAmount: null,
    unit: null,
    enabled: true,
    isPrivate: false,
    sortOrder: idCounter,
    archived: false,
    ...partial,
  };
}

const zinc = item({ key: "zinc", name: "Kẽm", category: "supplement", kind: "dose", defaultAmount: 15, unit: "mg" });
const magnesium = item({
  key: "magnesium",
  name: "Magie",
  category: "supplement",
  kind: "dose",
  defaultAmount: 400,
  unit: "mg",
});
const coffee = item({
  key: "coffee",
  name: "Cà phê",
  category: "supplement",
  kind: "dose",
  defaultAmount: 1,
  unit: "tach",
});
const alcohol = item({ key: "alcohol", name: "Rượu bia", category: "activity", kind: "check", isPrivate: true });
const stretching = item({ key: "stretching", name: "Giãn cơ", category: "activity", kind: "check" });
const sick = item({ key: "sick", name: "Ốm / mệt", category: "activity", kind: "check" });
const energy = item({ key: "energy", name: "Năng lượng", category: "tracking", kind: "scale" });
const water = item({ key: "water", name: "Nước", category: "tracking", kind: "quantity", unit: "ml" });
const note = item({
  key: "note",
  name: "Ghi chú",
  category: "tracking",
  kind: "note",
  isPrivate: true,
  enabled: false,
});
const ITEMS = [zinc, magnesium, coffee, alcohol, stretching, sick, energy, water, note];

function entry(itemId: string, partial: Partial<JournalEntry> = {}): JournalEntry {
  return { itemId, amount: null, unit: null, value: null, text: null, ...partial };
}

describe("ngày nhật ký", () => {
  it("22:10 giờ Việt Nam ngày 14/12 là ngày 2026-12-14", () => {
    expect(currentJournalDate(new Date("2026-12-14T15:10:00Z"))).toBe("2026-12-14");
  });
  it("01:30 sáng 15/12 vẫn ghi cho ngày 2026-12-14", () => {
    expect(currentJournalDate(new Date("2026-12-14T18:30:00Z"))).toBe("2026-12-14");
  });
  it("04:00 sáng 15/12 sang ngày 2026-12-15", () => {
    expect(currentJournalDate(new Date("2026-12-14T21:00:00Z"))).toBe("2026-12-15");
  });
  it("cộng trừ ngày qua tháng và năm", () => {
    expect(addDaysToDate("2026-12-01", -1)).toBe("2026-11-30");
    expect(addDaysToDate("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("?ngay= hợp lệ trong 60 ngày được giữ; tương lai, quá 60 ngày, sai dạng về ngày nhật ký hiện tại", () => {
    expect(resolveJournalDate("2026-12-12", "2026-12-14")).toBe("2026-12-12");
    expect(resolveJournalDate("2026-10-15", "2026-12-14")).toBe("2026-10-15");
    expect(resolveJournalDate("2026-10-14", "2026-12-14")).toBe("2026-12-14");
    expect(resolveJournalDate("2026-12-15", "2026-12-14")).toBe("2026-12-14");
    expect(resolveJournalDate("14/12/2026", "2026-12-14")).toBe("2026-12-14");
    expect(resolveJournalDate("2026-02-30", "2026-12-14")).toBe("2026-12-14");
    expect(resolveJournalDate(undefined, "2026-12-14")).toBe("2026-12-14");
  });
  it("ngày ngắn dd/mm và nhãn thứ", () => {
    expect(shortDate("2026-12-09")).toBe("09/12");
    expect(weekdayDateLabel("2026-12-12")).toBe("Thứ Bảy, 12/12");
    expect(weekdayDateLabel("2026-12-13")).toBe("Chủ Nhật, 13/12");
  });
});

describe("tiêu đề form", () => {
  const base = { journalDate: "2026-12-14", reminderTime: "22:00" };
  it("hôm nay, đã qua giờ nhắc: Nhật ký tối nay", () => {
    expect(journalFormTitle({ ...base, date: "2026-12-14", now: new Date("2026-12-14T15:10:00Z") })).toBe(
      "Nhật ký tối nay · 14/12/2026",
    );
  });
  it("hôm nay, trước giờ nhắc: Nhật ký hôm nay", () => {
    expect(journalFormTitle({ ...base, date: "2026-12-14", now: new Date("2026-12-14T00:40:00Z") })).toBe(
      "Nhật ký hôm nay · 14/12/2026",
    );
  });
  it("00:00–03:59: Nhật ký tối qua", () => {
    expect(
      journalFormTitle({
        journalDate: "2026-12-13",
        reminderTime: "22:00",
        date: "2026-12-13",
        now: new Date("2026-12-13T18:30:00Z"),
      }),
    ).toBe("Nhật ký tối qua · 13/12/2026");
  });
  it("điền bù hoặc mở từ lịch sử: Nhật ký ngày", () => {
    expect(journalFormTitle({ ...base, date: "2026-12-10", now: new Date("2026-12-14T15:10:00Z") })).toBe(
      "Nhật ký ngày 10/12/2026",
    );
  });
});

describe("nhóm và thứ tự", () => {
  it("ba nhóm theo thứ tự Thực phẩm chức năng, Hành động, Theo dõi thêm; trong nhóm theo sortOrder", () => {
    const shuffled = [water, sick, zinc, energy, alcohol, coffee];
    const groups = groupJournalItems(shuffled);
    expect(groups.map((g) => g.category)).toEqual(["supplement", "activity", "tracking"]);
    expect(groups[0]?.items.map((i) => i.key)).toEqual(["zinc", "coffee"]);
    expect(groups[1]?.items.map((i) => i.key)).toEqual(["alcohol", "sick"]);
  });
  it("nhóm không có mục bị bỏ khi chỉ lấy nhóm có mục", () => {
    const groups = groupJournalItems([zinc], { skipEmpty: true });
    expect(groups.map((g) => g.category)).toEqual(["supplement"]);
  });
  it("form hiện mục đang bật và cả mục đã tắt nhưng ngày đó có ghi", () => {
    expect(visibleFormItems(ITEMS, []).some((i) => i.key === "note")).toBe(false);
    expect(visibleFormItems(ITEMS, [entry(note.id, { text: "Ngủ sớm" })]).some((i) => i.key === "note")).toBe(true);
  });
  it("mục mặc định khi chỉ bật Cà phê, Rượu bia, Giãn cơ, Ốm / mệt và chưa có mục riêng", () => {
    const presets = [{ ...coffee }, { ...alcohol }, { ...stretching }, { ...sick }, { ...zinc, enabled: false }];
    expect(isDefaultPresetSelection(presets)).toBe(true);
    expect(
      isDefaultPresetSelection([...presets, item({ name: "Vitamin C", category: "supplement", kind: "check" })]),
    ).toBe(false);
    expect(isDefaultPresetSelection(presets.map((p) => (p.key === "zinc" ? { ...p, enabled: true } : p)))).toBe(false);
  });
});

describe("giá trị form", () => {
  it("dựng từ danh mục khi ngày trống: chưa tích, chip liều lấy liều mặc định", () => {
    const values = buildFormValues([zinc, water, energy], []);
    expect(values[zinc.id]).toMatchObject({ checked: false, amount: 15, unit: "mg" });
    expect(values[water.id]?.amountText).toBe("");
    expect(values[energy.id]?.value).toBeNull();
  });
  it("dựng từ entry đã có: tích, giữ liều đã ghi, số lượng và thang", () => {
    const values = buildFormValues(
      [zinc, water, energy],
      [
        entry(zinc.id, { amount: 25, unit: "mg" }),
        entry(water.id, { amount: 1800, unit: "ml" }),
        entry(energy.id, { value: 4 }),
      ],
    );
    expect(values[zinc.id]).toMatchObject({ checked: true, amount: 25, unit: "mg" });
    expect(values[water.id]?.amountText).toBe("1800");
    expect(values[energy.id]?.value).toBe(4);
  });
  it("đổi liều trong form chỉ đổi entry của ngày và tự tích mục", () => {
    const values = buildFormValues([zinc], []);
    const next = setDose(values, zinc.id, 25, "mg");
    expect(next[zinc.id]).toMatchObject({ checked: true, amount: 25, unit: "mg" });
    expect(zinc.defaultAmount).toBe(15);
    expect(values[zinc.id]?.amount).toBe(15);
  });
});

describe("form sang request PUT", () => {
  it("chỉ gửi mục được tích, có số, có chọn, có chữ", () => {
    const values = buildFormValues([zinc, magnesium, alcohol, stretching, energy, water, note], []);
    values[zinc.id] = { ...values[zinc.id]!, checked: true };
    values[stretching.id] = { ...values[stretching.id]!, checked: true };
    values[energy.id] = { ...values[energy.id]!, value: 4 };
    values[water.id] = { ...values[water.id]!, amountText: "1.800,5" };
    values[note.id] = { ...values[note.id]!, text: "  Ngủ sớm  " };
    const result = buildPutRequest([zinc, magnesium, alcohol, stretching, energy, water, note], values);
    // "1.800,5" có hai dấu thập phân nên là lỗi, không gửi
    expect(result.ok).toBe(false);
    values[water.id] = { ...values[water.id]!, amountText: "1800,5" };
    const ok = buildPutRequest([zinc, magnesium, alcohol, stretching, energy, water, note], values);
    expect(ok).toEqual({
      ok: true,
      request: {
        entries: [
          { itemId: zinc.id, amount: 15, unit: "mg" },
          { itemId: stretching.id },
          { itemId: energy.id, value: 4 },
          { itemId: water.id, amount: 1800.5, unit: "ml" },
          { itemId: note.id, text: "Ngủ sớm" },
        ],
      },
    });
  });
  it("không tích gì vẫn hợp lệ, entries rỗng", () => {
    expect(buildPutRequest([zinc, alcohol], buildFormValues([zinc, alcohol], []))).toEqual({
      ok: true,
      request: { entries: [] },
    });
  });
  it("số lượng bằng 0, quá 100.000 hay chữ báo lỗi theo mục", () => {
    const values = buildFormValues([water], []);
    for (const text of ["0", "100001", "abc"]) {
      values[water.id] = { ...values[water.id]!, amountText: text };
      const result = buildPutRequest([water], values);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors[water.id]).toBeTruthy();
    }
  });
  it("làm tròn số lượng tới hai chữ số thập phân", () => {
    const values = buildFormValues([water], []);
    values[water.id] = { ...values[water.id]!, amountText: "2,555" };
    const result = buildPutRequest([water], values);
    expect(result.ok && result.request.entries[0]?.amount).toBe(2.56);
  });
  it("lỗi 400 entries.N.amount gắn về đúng mục", () => {
    const request = { entries: [{ itemId: zinc.id }, { itemId: water.id, amount: 5 }] };
    const mapped = mapEntryApiErrors(
      [
        { path: "entries.1.amount", message: "Số quá lớn" },
        { path: "date", message: "Ngày không hợp lệ" },
      ],
      request,
    );
    expect(mapped.fields).toEqual({ [water.id]: "Số quá lớn" });
    expect(mapped.unmapped).toEqual(["Ngày không hợp lệ"]);
  });
});

describe("tóm tắt ngày", () => {
  it("ba mục đầu theo thứ tự danh mục rồi 'và N mục khác'", () => {
    const entries = [
      entry(stretching.id),
      entry(zinc.id, { amount: 15, unit: "mg" }),
      entry(magnesium.id, { amount: 400, unit: "mg" }),
      entry(coffee.id, { amount: 2, unit: "tach" }),
      entry(alcohol.id),
      entry(energy.id, { value: 4 }),
    ];
    expect(summarizeEntries(ITEMS, entries)).toBe("Kẽm 15 mg, Magie 400 mg, Cà phê 2 tách và 3 mục khác");
  });
  it("Ốm / mệt luôn đứng đầu; số lượng có dấu nghìn, thang dạng 4/5", () => {
    const entries = [
      entry(water.id, { amount: 2100, unit: "ml" }),
      entry(energy.id, { value: 2 }),
      entry(sick.id),
      entry(zinc.id, { amount: 15, unit: "mg" }),
    ];
    expect(summarizeEntries(ITEMS, entries)).toBe("Ốm / mệt, Kẽm 15 mg, Năng lượng 2/5, Nước 2.100 ml");
  });
  it("bốn mục trở xuống thì kể hết, không viết 'và 1 mục khác'", () => {
    expect(summarizeEntries(ITEMS, [entry(alcohol.id), entry(stretching.id)])).toBe("Rượu bia, Giãn cơ");
  });
  it("ghi chú hiện tên mục, không hiện nội dung", () => {
    expect(summarizeEntries(ITEMS, [entry(note.id, { text: "Bí mật" })])).toBe("Ghi chú");
  });
  it("ngày không có mục nào: Không có mục nào", () => {
    expect(summarizeEntries(ITEMS, [])).toBe("Không có mục nào");
  });
});

describe("câu lỗi khi lưu", () => {
  it("mất mạng, 503 dùng câu máy chủ, còn lại câu chung giữ lựa chọn", () => {
    expect(describeJournalFailure(new ApiClientError({ kind: "network", offline: true }))).toBe(NETWORK_MESSAGE);
    expect(
      describeJournalFailure(
        new ApiClientError({ kind: "http", status: 503, serverMessage: "Hàng đợi đang bận, hãy thử lại." }),
      ),
    ).toBe("Hàng đợi đang bận, hãy thử lại.");
    expect(describeJournalFailure(new ApiClientError({ kind: "http", status: 500 }))).toBe(SAVE_FAILED_MESSAGE);
    expect(describeJournalFailure(new Error("lạ"))).toBe(SAVE_FAILED_MESSAGE);
  });
});

describe("khoá localStorage của lời nhắc", () => {
  it("theo người dùng, loại và ngày", () => {
    expect(promptStorageKey("u-chong", "evening", "2026-12-14")).toBe(
      "kinetiq:journal-prompt:u-chong:evening:2026-12-14",
    );
    expect(promptStorageKey("u-vo", "backfill", "2026-12-13")).toBe("kinetiq:journal-prompt:u-vo:backfill:2026-12-13");
  });

  it("người dùng khác trên cùng máy có khoá riêng: chồng đóng lời nhắc thì vợ vẫn được nhắc", () => {
    expect(promptStorageKey("u-chong", "evening", "2026-12-14")).not.toBe(
      promptStorageKey("u-vo", "evening", "2026-12-14"),
    );
  });

  it("dọn khoá cũ hơn 7 ngày của mọi người dùng, giữ khoá trong 7 ngày và khoá của ứng dụng khác", () => {
    const keys = [
      "kinetiq:journal-prompt:u-chong:evening:2026-12-14",
      "kinetiq:journal-prompt:u-vo:backfill:2026-12-07",
      "kinetiq:journal-prompt:u-vo:backfill:2026-12-06",
      "kinetiq:journal-prompt:u-chong:evening:2026-11-20",
      "kinetiq:theme",
      "khac:journal-prompt:u-chong:evening:2026-11-20",
    ];
    expect(staleJournalPromptKeys(keys, "2026-12-14")).toEqual([
      "kinetiq:journal-prompt:u-vo:backfill:2026-12-06",
      "kinetiq:journal-prompt:u-chong:evening:2026-11-20",
    ]);
  });

  it("dọn mọi khoá kiểu cũ không có người dùng, vì không còn ai đọc", () => {
    expect(
      staleJournalPromptKeys(
        ["kinetiq:journal-prompt:evening:2026-12-14", "kinetiq:journal-prompt:backfill:2026-12-01"],
        "2026-12-14",
      ),
    ).toEqual(["kinetiq:journal-prompt:evening:2026-12-14", "kinetiq:journal-prompt:backfill:2026-12-01"]);
  });

  it("ca lỗi: khoá có ngày hỏng thì dọn, không ném lỗi", () => {
    expect(staleJournalPromptKeys(["kinetiq:journal-prompt:u-vo:evening:2026-13-40"], "2026-12-14")).toEqual([
      "kinetiq:journal-prompt:u-vo:evening:2026-13-40",
    ]);
  });
});

describe("danh tính của tấm nhắc theo phiên", () => {
  it("đã đăng nhập thì là id người dùng", () => {
    expect(journalPromptOwner({ status: "authenticated", user: { id: "u-chong" } })).toBe("u-chong");
  });

  it("phiên hết hạn, đăng xuất, mất mạng hay đang tải thì không có ai: tấm và dữ liệu cũ phải bị bỏ", () => {
    expect(journalPromptOwner({ status: "anonymous" })).toBeNull();
    expect(journalPromptOwner({ status: "offline" })).toBeNull();
    expect(journalPromptOwner({ status: "loading" })).toBeNull();
  });
});

describe("nhãn nút Dùng lại", () => {
  it("ghi ngày nguồn và số mục sẽ chép", () => {
    expect(reuseLabel({ date: "2026-12-05", entries: [zinc, magnesium, coffee, stretching, energy, water].map((i) => entry(i.id)) })).toBe(
      "Dùng lại như ngày 05/12 (6 mục)",
    );
  });

  it("một mục vẫn ghi \"1 mục\"", () => {
    expect(reuseLabel({ date: "2026-12-12", entries: [entry(zinc.id)] })).toBe(
      "Dùng lại như ngày 12/12 (1 mục)",
    );
  });
});

describe("đường dẫn ngày", () => {
  it("?ngay=, dùng lại và kịch bản mock", () => {
    expect(journalDayHref("2026-12-13")).toBe("/nhat-ky?ngay=2026-12-13");
    expect(journalDayHref("2026-12-13", { reuse: true })).toBe("/nhat-ky?ngay=2026-12-13&dung-lai=1");
    expect(journalDayHref("2026-12-12", { scenario: "no-data" })).toBe("/nhat-ky?ngay=2026-12-12&kich-ban=no-data");
  });
});

describe("host lời nhắc", () => {
  const empty = { status: "empty" };
  it("không mở ở /nhat-ky và trang con", () => {
    expect(shouldOpenJournalPrompt({ pathname: "/nhat-ky", items: ITEMS, day: empty })).toBe(false);
    expect(shouldOpenJournalPrompt({ pathname: "/", items: ITEMS, day: empty })).toBe(true);
    expect(shouldOpenJournalPrompt({ pathname: "/toi/nhat-ky", items: ITEMS, day: empty })).toBe(true);
  });
  it("không mở khi danh mục không có mục bật hoặc ngày đã ghi, đã bỏ qua", () => {
    expect(
      shouldOpenJournalPrompt({ pathname: "/", items: ITEMS.map((i) => ({ ...i, enabled: false })), day: empty }),
    ).toBe(false);
    expect(shouldOpenJournalPrompt({ pathname: "/", items: ITEMS, day: { status: "filled" } })).toBe(false);
    expect(shouldOpenJournalPrompt({ pathname: "/", items: ITEMS, day: { status: "skipped" } })).toBe(false);
  });
  it.todo("đóng tấm bằng ×, nền mờ, Esc hay vuốt ghi khoá localStorage; mở lại trong ngày không hiện");
  it.todo("Bỏ qua gọi POST skip rồi đóng tấm; Lưu xong hiện 'Đã lưu nhật ký 14/12/2026' và router.refresh()");
  it.todo("Dùng lại gọi suggestion rồi điền sẵn form ngày điền bù, chưa lưu");
});

describe("thành phần form (kiểm bằng mắt và Playwright)", () => {
  it.todo("dòng dose có chip liều 'Sửa liều Kẽm, đang là 15 mg', bấm mở tấm sửa liều của ngày");
  it.todo("thang 1–5 có năm radio, mỗi radio aria-label 'Năng lượng 4 trên 5'; chạm lại ô đang chọn thì bỏ chọn");
  it.todo("mọi nút, ô tích, chip, công tắc, ô thang có vùng chạm ≥ 44×44 ở 402×874");
  it.todo("tấm form tám mục vừa 85dvh không cuộn; thanh Bỏ qua và Lưu nhật ký dính đáy");
});
