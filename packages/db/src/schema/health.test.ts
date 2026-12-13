import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { activities, dailyFitnessAge, dailyMetrics, dailyVo2max, healthSchema, scoreKinds } from "./health.js";

describe("schema health: cột chung của mười hai bảng cá nhân", () => {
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
  it("kind nhận sáu giá trị và migration nới ràng buộc đúng sáu giá trị đó", () => {
    expect(scoreKinds).toEqual(["recovery", "sleep", "strain", "stress", "training_status", "readiness"]);
    const sql = readFileSync(new URL("../../drizzle/0019_scores_readiness_kind.sql", import.meta.url), "utf8");
    expect(sql).toContain(`CHECK ("scores"."kind" in ('recovery', 'sleep', 'strain', 'stress', 'training_status', 'readiness'))`);
    const previous = readFileSync(new URL("../../drizzle/0018_scores_training_status_kind_hrv_status.sql", import.meta.url), "utf8");
    expect(previous).toContain('ADD COLUMN "hrv_status" text');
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
  it.todo("RLS ENABLE + FORCE và bốn policy như profiles; rls:check đạt 12 bảng");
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
});

describe("quyền của role sau migration", () => {
  it.todo("kinetiq_owner sở hữu mười hai bảng cá nhân; kinetiq_app không sở hữu bảng nào");
  it.todo("kinetiq_app có SELECT, INSERT, UPDATE, DELETE trên mười hai bảng cá nhân");
  it.todo("kinetiq_owner và kinetiq_app đều rolbypassrls = false");
  it.todo("lỗi: kinetiq_app chạy CREATE TABLE trong schema public bị từ chối quyền");
});

describe("schema health: cột stress, Training Load và daily_vo2max", () => {
  const checkNames = (table: Parameters<typeof getTableConfig>[0]) => getTableConfig(table).checks.map((c) => c.name);

  it("daily_vo2max nằm trong healthSchema nên RLS phủ nó, khoá chống trùng theo người, nguồn, ngày", () => {
    expect(Object.values(healthSchema)).toContain(dailyVo2max);
    const config = getTableConfig(dailyVo2max);
    expect(config.name).toBe("daily_vo2max");
    expect(config.uniqueConstraints.map((u) => u.columns.map((c) => c.name))).toContainEqual([
      "user_id",
      "source",
      "metric_date",
    ]);
  });

  it("daily_vo2max có CHECK nguồn, giá trị dương và ít nhất một giá trị", () => {
    expect(checkNames(dailyVo2max)).toEqual(
      expect.arrayContaining([
        "daily_vo2max_source_check",
        "daily_vo2max_precise_check",
        "daily_vo2max_value_check",
        "daily_vo2max_has_value_check",
      ]),
    );
  });

  it("daily_fitness_age nằm trong healthSchema, khoá chống trùng theo người, nguồn, ngày, có CHECK tuổi hợp lý", () => {
    expect(Object.values(healthSchema)).toContain(dailyFitnessAge);
    const config = getTableConfig(dailyFitnessAge);
    expect(config.name).toBe("daily_fitness_age");
    expect(config.uniqueConstraints.map((u) => u.columns.map((c) => c.name))).toContainEqual([
      "user_id",
      "source",
      "metric_date",
    ]);
    expect(checkNames(dailyFitnessAge)).toEqual(
      expect.arrayContaining([
        "daily_fitness_age_source_check",
        "daily_fitness_age_fitness_age_check",
        "daily_fitness_age_chronological_age_check",
        "daily_fitness_age_previous_check",
      ]),
    );
    const required = config.columns.filter((c) => c.notNull).map((c) => c.name);
    expect(required).toEqual(expect.arrayContaining(["fitness_age", "chronological_age"]));
    expect(required).not.toContain("previous_fitness_age");
  });

  it("daily_metrics có tám cột stress mới cho phép null kèm CHECK khoảng; activities có training_load", () => {
    const names = getTableConfig(dailyMetrics).columns.map((c) => c.name);
    for (const column of [
      "stress_max_level",
      "stress_rest_seconds",
      "stress_low_seconds",
      "stress_medium_seconds",
      "stress_high_seconds",
      "stress_activity_seconds",
      "stress_uncategorized_seconds",
      "stress_qualifier",
    ]) {
      expect(names).toContain(column);
    }
    expect(getTableConfig(dailyMetrics).columns.filter((c) => c.name.startsWith("stress_") && c.notNull)).toEqual([]);
    expect(checkNames(dailyMetrics)).toEqual(
      expect.arrayContaining(["daily_metrics_stress_max_level_check", "daily_metrics_stress_seconds_check"]),
    );
    expect(getTableConfig(activities).columns.map((c) => c.name)).toContain("training_load");
    expect(checkNames(activities)).toContain("activities_training_load_check");
  });

  it("daily_metrics có cột hrv_status cho phép null", () => {
    const column = getTableConfig(dailyMetrics).columns.find((c) => c.name === "hrv_status");
    expect(column).toBeDefined();
    expect(column?.notNull).toBe(false);
  });
});

describe("schema health: cột calo và mục tiêu phút cường độ", () => {
  it("daily_metrics có bốn cột mới cho phép null kèm CHECK không âm và mục tiêu dương", () => {
    const config = getTableConfig(dailyMetrics);
    const columns = config.columns.filter((c) =>
      ["calories_total", "calories_active", "calories_resting", "intensity_minutes_goal"].includes(c.name),
    );
    expect(columns.map((c) => c.name).sort()).toEqual([
      "calories_active",
      "calories_resting",
      "calories_total",
      "intensity_minutes_goal",
    ]);
    expect(columns.filter((c) => c.notNull)).toEqual([]);
    expect(config.checks.map((c) => c.name)).toEqual(
      expect.arrayContaining(["daily_metrics_calories_check", "daily_metrics_intensity_minutes_goal_check"]),
    );
  });
});
