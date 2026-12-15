import { readFileSync } from "node:fs";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import {
  agentProfiles,
  dailyMetrics,
  healthSchema,
  journalEntries,
  journalItems,
  notificationPrefs,
  proactiveAlerts,
  recommendations,
  scoreKinds,
  scores,
  weeklySummaries,
} from "./health.js";

describe("schema health: cột chung của hai mươi bảng cá nhân", () => {
  it.todo("mọi bảng cá nhân có user_id text not null tham chiếu user(id) on delete cascade");
  it.todo("mọi bảng cá nhân có index hoặc khoá bắt đầu bằng user_id");
  it.todo("created_at và updated_at là timestamptz, mặc định now(), lưu và đọc đúng giờ +07:00");
  it.todo("xoá user thì xoá theo toàn bộ dòng của người đó ở cả mười hai bảng trong một câu lệnh");
  it.todo("lỗi: ghi dòng với user_id không tồn tại bị khoá ngoại từ chối");
  it.todo("lỗi: cột source nhận giá trị ngoài 'garmin' bị ràng buộc CHECK từ chối");
});

describe("schema health: source_connections", () => {
  it.todo("mỗi người chỉ một kết nối cho mỗi nguồn: unique (user_id, source)");
  it.todo("encrypted_key và key_iv là bytea, ghi rồi đọc lại đúng từng byte");
  it.todo("status mặc định 'unverified', chỉ nhận 'unverified', 'active', 'invalid', 'needs_reauth'");
  it.todo("lỗi: status 'expired' hay chuỗi lạ bị CHECK source_connections_status_check từ chối (23514)");
  it.todo("last_error_code chỉ nhận 'INVALID_KEY', 'KEY_EXPIRED', 'RATE_LIMITED', 'UPSTREAM_UNAVAILABLE' hoặc null");
  it.todo("lỗi: last_error_code 'invalid_key' (chữ thường) bị CHECK source_connections_last_error_code_check từ chối");
  it.todo("biên: last_checked_at cho phép null khi chưa kiểm tra key lần nào");
  it.todo("migration 0006 chạy trên database đã có dòng 0002: dòng cũ giữ status, last_error_code là null");
});

describe("schema health: sync_runs", () => {
  it.todo("trigger chỉ nhận 'schedule', 'manual', 'morning'");
  it.todo("status mặc định 'queued', chỉ nhận 'queued', 'running', 'succeeded', 'failed'");
  it.todo("requested_at mặc định now(); started_at, finished_at, error_message cho phép null");
  it.todo("lỗi: finished_at sớm hơn started_at bị ràng buộc CHECK từ chối");
});

describe("schema health: raw_payloads", () => {
  it.todo("đồng bộ lại cùng (user_id, source, endpoint, window_start) thì upsert, không tạo bản trùng");
  it.todo("payload jsonb giữ nguyên bản JSON gốc từ nguồn");
  it.todo("lỗi: window_end sớm hơn window_start bị ràng buộc CHECK từ chối");
});

describe("schema health: bảng chuẩn hoá tham chiếu bản thô", () => {
  it.todo("raw_payload_id cho phép null; khi có thì phải là bản thô của chính user_id đó");
  it.todo("lỗi: daily_metrics trỏ tới raw_payloads của người khác bị khoá ngoại ghép từ chối");
  it.todo("lỗi: xoá riêng một raw_payloads đang được tham chiếu bị khoá ngoại từ chối");
});

describe("schema health: daily_metrics", () => {
  it.todo("khoá chống trùng (user_id, source, metric_date): đồng bộ lại cùng ngày thì ghi đè");
  it.todo("metric_date là ngày lịch giờ Asia/Saigon của lần thức dậy, kiểu date không có giờ");
  it.todo("biên: mọi cột chỉ số cho phép null khi đêm đó không đeo đồng hồ");
  it.todo("nap_seconds lưu ngủ trưa của ngày không có giấc ngủ chính, null được, 0 được");
  it.todo("lỗi: nap_seconds âm bị ràng buộc daily_metrics_nap_seconds_check từ chối");
});

describe("schema health: daily_metrics, cột calo, mục tiêu phút cường độ và HRV Status", () => {
  const columns = getTableConfig(dailyMetrics).columns;

  it("có kcal_active, kcal_resting, kcal_total, intensity_minutes_goal và hrv_status, đều cho phép null", () => {
    for (const name of ["kcal_active", "kcal_resting", "kcal_total", "intensity_minutes_goal", "hrv_status"]) {
      const column = columns.find((c) => c.name === name);
      expect(column, name).toBeDefined();
      expect(column?.notNull, name).toBe(false);
    }
  });

  it("calo và mục tiêu là integer, hrv_status là text", () => {
    const typeOf = (name: string) => columns.find((c) => c.name === name)?.getSQLType();
    expect(["kcal_active", "kcal_resting", "kcal_total", "intensity_minutes_goal"].map(typeOf)).toEqual([
      "integer",
      "integer",
      "integer",
      "integer",
    ]);
    expect(typeOf("hrv_status")).toBe("text");
  });
});

describe("schema health: sleeps", () => {
  it.todo("khoá chống trùng (user_id, source, sleep_date): mỗi ngày một giấc ngủ chính");
  it.todo("sleep_start, sleep_end, asleep_seconds bắt buộc; các giai đoạn ngủ cho phép null");
  it.todo("lỗi: sleep_end không sau sleep_start bị ràng buộc CHECK từ chối");
  it.todo("lỗi: asleep_seconds âm bị ràng buộc CHECK từ chối");
});

describe("schema health: hr_samples", () => {
  it.todo("khoá chính (user_id, source, ts): đồng bộ lại cùng mẫu thì không tạo bản trùng");
  it.todo("lỗi: bpm bằng 0 hoặc âm bị ràng buộc CHECK từ chối");
});

describe("schema health: activities", () => {
  it.todo("khoá chống trùng (user_id, source, source_activity_id): buổi tập đồng bộ lại thì ghi đè");
  it.todo("hai người có cùng source_activity_id vẫn lưu được (khoá gồm user_id)");
  it.todo("index (user_id, start_at) phục vụ danh sách buổi tập theo ngày");
  it.todo("biên: distance_m và hr_zone_*_seconds cho phép null với bài tập sức mạnh");
});

describe("schema health: scores", () => {
  it.todo("khoá chống trùng (user_id, score_date, kind, algo_version): tính lại thì ghi đè");
  it.todo("cùng ngày, cùng loại nhưng khác algo_version thì lưu song song hai dòng");
  it("kind nhận đúng năm giá trị và migration 0020 đặt CHECK khớp tập đó", () => {
    expect(scoreKinds).toEqual(["recovery", "sleep", "strain", "training_status", "readiness"]);
    expect(getTableConfig(scores).checks.map((c) => c.name)).toContain("scores_kind_check");
    const sql = readFileSync(new URL("../../drizzle/0020_scores_training_status_readiness_kinds.sql", import.meta.url), "utf8");
    const check = sql.match(/ADD CONSTRAINT "scores_kind_check" CHECK \("scores"\."kind" in \(([^)]*)\)\)/);
    expect(check).not.toBeNull();
    const kinds = [...(check?.[1] ?? "").matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(kinds).toEqual([...scoreKinds]);
  });
  it.todo("confidence chỉ nhận 'provisional', 'full'");
  it.todo("value đọc ra là number; recovery và sleep trong 0–100, strain trong 0–21");
  it.todo("lỗi: strain 21,5 hoặc recovery 101 bị ràng buộc CHECK từ chối");
  it.todo("components jsonb not null mặc định {}; dòng có trước migration 0009 nhận {}");
  it.todo("components giữ nguyên cấu trúc lồng, ví dụ { hrv: { value: 41.7, z: -0.8 }, flags: [\"missing_hrv\"] }");
  it.todo("lỗi: ghi components null bị NOT NULL từ chối (23502)");
});

describe("schema health: profiles", () => {
  it.todo("user_id là khoá chính tham chiếu user(id) on delete cascade: mỗi người tối đa một hồ sơ");
  it.todo("chỉ ghi user_id thì nhận mặc định birth_year null, sex 'unspecified', sleep_need_base_min null");
  it.todo("biên: birth_year 1900 và năm hiện tại giờ Asia/Ho_Chi_Minh được nhận; 00:30 ngày 01/01 giờ Việt Nam đã nhận năm mới");
  it.todo("biên: sleep_need_base_min 390 và 570 được nhận");
  it.todo("lỗi: birth_year 1899 hoặc năm sau bị CHECK profiles_birth_year_check từ chối (23514)");
  it.todo("lỗi: sex 'nam' hoặc 'Male' bị CHECK profiles_sex_check từ chối (23514)");
  it.todo("lỗi: sleep_need_base_min 389 hoặc 571 bị CHECK profiles_sleep_need_base_min_check từ chối (23514)");
  it.todo("RLS ENABLE + FORCE: thành viên chỉ đọc và ghi dòng của mình; Admin đọc được mọi dòng nhưng không ghi dòng người khác");
  it.todo("xoá user thì cascade xoá dòng profiles");
});

describe("schema health: source_hr_profiles", () => {
  it.todo("khoá (user_id, source): mỗi người một hồ sơ nhịp tim cho mỗi nguồn; đồng bộ lại thì upsert");
  it.todo("mọi cột bpm cho phép null; raw_payload_id trỏ bản thô của chính người đó (khoá ngoại ghép)");
  it.todo("biên: hr_max_used_bpm 100 và 240, hr_rest_used_bpm 25 và 120, lthr_bpm 80 và 240, mốc vùng 30 và 240 được nhận");
  it.todo("lỗi: hr_max_used_bpm 99 hoặc 241 bị CHECK source_hr_profiles_hr_max_check từ chối (23514)");
  it.todo("lỗi: zone3_floor_bpm không lớn hơn zone2_floor_bpm bị CHECK source_hr_profiles_zone_order_check từ chối");
  it.todo("lỗi: source ngoài 'garmin' bị CHECK source_hr_profiles_source_check từ chối");
  it.todo("RLS ENABLE + FORCE và bốn policy như profiles; rls:check đạt 20 bảng");
  it.todo("xoá user thì cascade xoá dòng source_hr_profiles");
});

describe("schema health: history_backfills", () => {
  it.todo("khoá (user_id, source): mỗi người một tiến độ nạp lịch sử cho một nguồn");
  it.todo("status chỉ nhận 'pending', 'running', 'done', 'failed'; mặc định pending");
  it.todo("days_total phải bằng số ngày của [window_from, window_to]; days_loaded trong 0–days_total");
  it.todo("next_chunk_from null khi và chỉ khi days_loaded = days_total; nếu có thì nằm trong cửa sổ");
  it.todo("lỗi: status done mà next_chunk_from còn giá trị bị CHECK từ chối");
  it.todo("RLS ENABLE + FORCE và bốn policy select/insert/update/delete như chín bảng cá nhân; rls:check đạt 10 bảng");
  it.todo("xoá user thì cascade xoá dòng history_backfills; xoá source_connections thì giữ nguyên");
});

describe("schema health: sync_runs trigger backfill", () => {
  it.todo("trigger nhận 'backfill' cho khúc nạp lịch sử; giá trị ngoài schedule/manual/morning/backfill bị CHECK từ chối");
});

describe("schema health: notification_prefs", () => {
  it.todo("user_id là khoá chính: mỗi người một dòng cài đặt");
  it.todo("morning_time mặc định 06:30, telegram_enabled mặc định false");
  it("có journal_reminder_time mặc định 22:00 và journal_auto_prompt mặc định true, đều not null", () => {
    const columns = getTableConfig(notificationPrefs).columns;
    const reminder = columns.find((c) => c.name === "journal_reminder_time");
    const autoPrompt = columns.find((c) => c.name === "journal_auto_prompt");
    expect([reminder?.getSQLType(), reminder?.default, reminder?.notNull]).toEqual(["time", "22:00", true]);
    expect([autoPrompt?.getSQLType(), autoPrompt?.default, autoPrompt?.notNull]).toEqual(["boolean", true, true]);
  });
  it.todo("migration 0022 trên database đã có dòng cài đặt: dòng cũ nhận 22:00 và true");
  it("có weekly_summary_time kiểu time, mặc định 21:00, not null", () => {
    const column = getTableConfig(notificationPrefs).columns.find((c) => c.name === "weekly_summary_time");
    expect([column?.getSQLType(), column?.default, column?.notNull]).toEqual(["time", "21:00", true]);
  });
  it.todo("migration 0023 trên database đã có dòng cài đặt: dòng cũ nhận 21:00");
});

describe("schema health: nhật ký hằng ngày", () => {
  it("ba bảng journal_items, journal_days, journal_entries nằm trong healthSchema", () => {
    expect(Object.keys(healthSchema)).toEqual(expect.arrayContaining(["journalItems", "journalDays", "journalEntries"]));
  });

  it("journal_items có unique (user_id, key) và CHECK nhóm, kiểu, đơn vị, liều, kiểu không liều, mục có sẵn không lưu trữ", () => {
    const config = getTableConfig(journalItems);
    expect(config.uniqueConstraints.map((u) => u.name)).toEqual(
      expect.arrayContaining(["journal_items_user_key", "journal_items_user_id_id_key"]),
    );
    expect(config.checks.map((c) => c.name)).toEqual(
      expect.arrayContaining([
        "journal_items_category_check",
        "journal_items_kind_check",
        "journal_items_unit_check",
        "journal_items_default_amount_check",
        "journal_items_kind_amount_check",
        "journal_items_preset_archive_check",
      ]),
    );
  });

  it("journal_entries có khoá ngoại ghép tới ngày (cascade) và tới mục của chính người đó", () => {
    const fks = getTableConfig(journalEntries).foreignKeys.map((fk) => ({ name: fk.getName(), onDelete: fk.onDelete }));
    expect(fks).toEqual(
      expect.arrayContaining([
        { name: "journal_entries_day_fk", onDelete: "cascade" },
        { name: "journal_entries_item_fk", onDelete: "no action" },
      ]),
    );
  });

  it.todo("journal_items: lỗi khi kind 'check' có default_amount hoặc unit (CHECK journal_items_kind_amount_check, 23514)");
  it.todo("journal_items: lỗi khi default_amount 0 hoặc 100000,01; nhận 0,01 và 100000");
  it.todo("journal_items: lỗi khi lưu trữ mục có sẵn như sick (CHECK journal_items_preset_archive_check)");
  it.todo("journal_items: nhiều mục riêng key null của cùng người lưu được; hai dòng cùng key 'zinc' bị unique từ chối");
  it.todo("journal_days: status chỉ nhận filled, skipped; khoá chính (user_id, date) nên ghi lại là upsert");
  it.todo("journal_entries: value ngoài 1–5, text rỗng hoặc dài hơn 500 ký tự, amount 0 bị CHECK từ chối");
  it.todo("journal_entries: xoá dòng journal_days thì xoá theo entry của ngày đó");
  it.todo("journal_entries: lỗi khi trỏ tới mục của người khác (khoá ngoại ghép journal_entries_item_fk)");
  it.todo("journal_entries: xoá mục đang có entry bị khoá ngoại từ chối; lưu trữ thì được");
  it.todo("RLS ENABLE + FORCE và bốn policy như 0014 cho cả ba bảng; người khác đọc 0 dòng, Admin không ghi dòng người khác");
  it.todo("xoá user thì cascade xoá mọi dòng nhật ký của người đó");
});

describe("quyền của role sau migration", () => {
  it.todo("kinetiq_owner sở hữu hai mươi bảng cá nhân; kinetiq_app không sở hữu bảng nào");
  it.todo("kinetiq_app có SELECT, INSERT, UPDATE, DELETE trên hai mươi bảng cá nhân");
  it.todo("kinetiq_owner và kinetiq_app đều rolbypassrls = false");
  it.todo("lỗi: kinetiq_app chạy CREATE TABLE trong schema public bị từ chối quyền");
});

describe("derived_days", () => {
  it.todo("khoá duy nhất (user_id, metric_date, kind, algo_version): ghi lần hai cùng khoá là upsert, không dòng trùng");
  it.todo("CHECK: kind chỉ nhận stress hoặc energy; summary, calibration là object; series là mảng");
  it.todo("CHECK: dòng energy bắt buộc carry là object, dòng stress phải có carry null");
  it.todo("RLS ENABLE + FORCE với bốn policy: người khác đọc 0 dòng, không sửa, không xoá, không chèn dòng mang user_id của người khác");
  it.todo("admin đọc được dòng của thành viên nhưng không ghi được");
  it.todo("xoá người dùng thì cascade xoá dòng derived_days của người đó");
});

describe("schema health: lab_results", () => {
  it.todo("CHECK lab_results_analyte_check nhận đủ 13 mã trong danh mục và từ chối \"glucose\"");
  it.todo("CHECK lab_results_source_check chỉ nhận manual và photo");
  it.todo("value, unit, analyte, source, measured_on là NOT NULL; ref_low, ref_high, ref_text, lab_name, name cho phép null");
  it.todo("chỉ mục lab_results_user_measured_idx sắp (user_id, measured_on desc)");
  it.todo("RLS ENABLE + FORCE và bốn policy như profiles; Admin đọc được dòng của mọi người nhưng không ghi được dòng người khác");
  it.todo("xoá user thì xoá theo mọi dòng lab_results của người đó");
});

describe("schema health: lời khuyên, hồ sơ an toàn, tổng kết tuần", () => {
  it("bốn bảng agent_profiles, recommendations, weekly_summaries, proactive_alerts nằm trong healthSchema (RLS phủ 27 bảng)", () => {
    expect(Object.keys(healthSchema)).toHaveLength(27);
    expect(Object.keys(healthSchema)).toEqual(
      expect.arrayContaining(["agentProfiles", "recommendations", "weeklySummaries", "proactiveAlerts"]),
    );
  });

  it("khoá chính: agent_profiles theo user_id; recommendations (user_id, date, window); weekly_summaries (user_id, week_start); proactive_alerts (user_id, date, code)", () => {
    const pk = (table: Parameters<typeof getTableConfig>[0]) =>
      getTableConfig(table).primaryKeys.flatMap((key) => key.columns.map((c) => c.name));
    expect(getTableConfig(agentProfiles).columns.find((c) => c.name === "user_id")?.primary).toBe(true);
    expect(pk(recommendations)).toEqual(["user_id", "date", "window"]);
    expect(pk(weeklySummaries)).toEqual(["user_id", "week_start"]);
    expect(pk(proactiveAlerts)).toEqual(["user_id", "date", "code"]);
  });

  it("có đủ CHECK của bốn bảng", () => {
    const checks = [agentProfiles, recommendations, weeklySummaries, proactiveAlerts].flatMap((t) =>
      getTableConfig(t).checks.map((c) => c.name),
    );
    expect(checks).toEqual(
      expect.arrayContaining([
        "agent_profiles_hr_medication_check",
        "agent_profiles_conditions_check",
        "agent_profiles_injuries_check",
        "recommendations_window_check",
        "recommendations_source_check",
        "recommendations_model_check",
        "weekly_summaries_week_start_check",
        "proactive_alerts_code_check",
      ]),
    );
  });

  it.todo("agent_profiles: chỉ ghi user_id thì nhận mặc định none, {}, [], false");
  it.todo("agent_profiles: lỗi khi conditions có 'flu' hoặc phần tử null (CHECK agent_profiles_conditions_check, 23514)");
  it.todo("agent_profiles: lỗi khi injuries có area 'hip', thiếu area, note không phải chuỗi hay null, note 81 ký tự; nhận note 80 ký tự");
  it.todo("agent_profiles: lỗi khi injuries có 11 phần tử hoặc không phải mảng");
  it.todo("agent_profiles: lỗi khi hr_medication là 'bisoprolol'");
  it.todo("recommendations: window chỉ nhận morning; source llm phải có model, rules phải không có model");
  it.todo("recommendations: payload hoặc facts không phải object bị CHECK từ chối");
  it.todo("recommendations: ghi lại cùng (user_id, date, window) là upsert, không dòng trùng");
  it.todo("weekly_summaries: week_start Thứ Ba 08/12/2026 bị từ chối, Thứ Hai 07/12/2026 được nhận; message_text toàn khoảng trắng bị từ chối");
  it.todo("proactive_alerts: code chỉ nhận illness, rhr_very_high, spo2_low; cùng (user_id, date, code) không tạo dòng thứ hai");
  it.todo("RLS ENABLE + FORCE và bốn policy như 0022 cho cả bốn bảng; người A đọc recommendations của B được 0 dòng");
  it.todo("xoá user thì cascade xoá dòng của cả bốn bảng");
});
