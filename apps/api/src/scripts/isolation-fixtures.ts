// Dữ liệu thử của `isolation:check`: tài khoản A, B, C, dữ liệu của B trong mọi bảng cá nhân,
// ảnh chụp trạng thái của B để phát hiện lượt gọi nào làm đổi dữ liệu của B, và dọn dẹp.
import { randomBytes, randomUUID } from "node:crypto";
import {
  account,
  aiConversations,
  aiKeys,
  aiMemories,
  aiMessages,
  aiSettings,
  aiUsage,
  activities,
  agentProfiles,
  activityDetails,
  bodyMeasurements,
  cycleDays,
  dailyMetrics,
  daySeries,
  derivedDays,
  fitnessMetrics,
  healthSchema,
  historyBackfills,
  historyExtensions,
  hrSamples,
  journalDays,
  journalEntries,
  journalItems,
  labExtractUsage,
  labResults,
  notificationPrefs,
  passkey,
  proactiveAlerts,
  profiles,
  rawPayloads,
  recommendations,
  scores,
  session,
  sleeps,
  sourceConnections,
  sourceHrProfiles,
  syncRuns,
  user,
  weeklySummaries,
  withUserContext,
  type Database,
  type DaySeriesPoint,
  type UserTransaction,
} from "@kinetiq/db";
import {
  ADVICE_SECTION_KINDS,
  AI_CONSENT_VERSION,
  DayAdviceSchema,
  EnergyDaySchema,
  RecommendationAlertSchema,
  StressDaySchema,
  WeeklySummarySchema,
  energyBandOf,
  energyCalibrationForDay,
  stressBandOf,
  type StoredRecoveryComponents,
  type StoredStrainComponents,
} from "@kinetiq/contracts";
import { asc, eq, getTableName, inArray, like, sql } from "drizzle-orm";

/** Ngày B có điểm trong dữ liệu thử. */
const SCORE_DATE = "2026-12-07";
const MANUAL_BODY_DATE = "2026-12-06";

/** Mọi tài khoản thử dùng miền này; lượt chạy sau dọn mọi tài khoản còn sót của lượt trước. */
export const TEST_EMAIL_DOMAIN = "isolation-check.kinetiq.local";

export interface TestAccount {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
  /** Chỉ Admin có mật khẩu; thành viên vào bằng link mời. */
  password?: string;
  /** Token đã ký ở header `set-auth-token`, dùng làm bearer. */
  bearer: string;
  /** Token phiên thô, như Better Auth lưu trong bảng `session`. */
  sessionToken: string;
}

export interface SeededData {
  passkeyId: string;
  /** Ngày B có dòng `scores` (tham số `:date` của `GET /api/scores/:date`). */
  scoreDate: string;
  /** Dấu riêng của lượt chạy, nằm trong dữ liệu văn bản của B. */
  marker: string;
  /**
   * Ngày B có lần khám tự nhập và cũng có nhật ký đã ghi (tham số `:date` của `/api/me/body-measurements/:date`
   * và `/api/me/journal/days/:date`).
   */
  manualBodyDate: string;
  /** Mã hoạt động (Garmin) của B, tham số `:id` của `GET /api/activities/:id`. */
  activityId: string;
  rowIds: Record<string, string>;
  /** Chuỗi chỉ có trong dữ liệu của B; thấy ở phản hồi cho A là lộ. */
  secretsInData: Array<{ label: string; value: string }>;
}

/** Mật khẩu ngẫu nhiên đạt quy tắc 4 (có chữ và số, đủ dài); không bao giờ in. */
export function randomPassword(): string {
  return `Kq${randomBytes(18).toString("base64url")}7a`;
}

export function testEmail(label: string, runId: string): string {
  return `${label}-${runId}@${TEST_EMAIL_DOMAIN}`;
}

/** Xoá mọi tài khoản thử (cascade cả phiên, passkey và mọi bảng cá nhân) và bộ đếm đăng nhập sai. */
export async function deleteTestAccounts(db: Database): Promise<number> {
  const pattern = `%@${TEST_EMAIL_DOMAIN}`;
  const removed = await db.delete(user).where(like(user.email, pattern)).returning({ id: user.id });
  await db.execute(sql`delete from login_throttle where email like ${pattern}`);
  return removed.length;
}

/**
 * Passkey giả (bảng auth, không RLS): cho B để kiểm route passkey nhận mã của người khác, và cho thành
 * viên vừa vào bằng link mời để qua cổng `PASSKEY_REQUIRED` như người đã tạo passkey thật.
 */
export async function seedPasskey(db: Database, userId: string, marker: string): Promise<string> {
  const id = randomUUID();
  await db.insert(passkey).values({
    id,
    name: `iPhone của Minh Anh ${marker}`,
    publicKey: `pk-${marker}-${randomBytes(16).toString("base64url")}`,
    userId,
    credentialID: `cred-${marker}-${randomBytes(16).toString("base64url")}`,
    counter: 0,
    deviceType: "multiDevice",
    backedUp: true,
    transports: "internal",
  });
  return id;
}

/** Một dòng của B trong mỗi bảng cá nhân, ghi bằng `withUserContext` của chính B. */
export async function seedOwnerData(db: Database, owner: Pick<TestAccount, "id">, marker: string): Promise<SeededData> {
  const passkeyId = await seedPasskey(db, owner.id, marker);
  const encryptedKey = randomBytes(48);
  // Giờ kiểm tra riêng của lượt chạy: thấy chuỗi ISO này trong GET /api/sources/garmin của A là lộ.
  const lastCheckedAt = new Date(Date.UTC(2026, 11, 7, 0, 15, 0, randomBytes(2).readUInt16BE() % 1000));
  // Điểm Hồi phục riêng của lượt chạy, 61,0001–67,5535: không trùng số nào trong phản hồi learning của A.
  const recoveryValue = 61 + (randomBytes(2).readUInt16BE() + 1) / 10_000;
  // Số Căng thẳng và Năng lượng riêng của lượt chạy, bốn chữ số thập phân: Căng thẳng 31–36 và 41–46
  // (dải Thấp), Năng lượng lúc dậy 81–86 và lúc đi ngủ 13–18, không trùng số nào trong phản hồi của A.
  const randomLevel = (base: number): number => base + ((randomBytes(2).readUInt16BE() % 50_000) + 1) / 10_000;
  // Sẵn sàng tập 51–56 và ACWR 1–6, bốn chữ số thập phân, riêng của lượt chạy: thấy số này trong
  // GET /api/readiness/:date hay /api/training-status/:date của A là lộ.
  const readinessValue = randomLevel(51);
  const acwrValue = randomLevel(1);
  const stressAvg = randomLevel(31);
  const stressYesterdayAvg = randomLevel(41);
  const energyAtWake = randomLevel(81);
  const energyAtBed = randomLevel(13);
  const rowIds = await withUserContext(db, { userId: owner.id, role: "member" }, async (tx) => {
    const ids: Record<string, string> = {};
    const conn = one(await tx
      .insert(sourceConnections)
      .values({ userId: owner.id, status: "needs_reauth", lastErrorCode: "KEY_EXPIRED", lastCheckedAt, encryptedKey, keyIv: randomBytes(12) })
      .returning({ id: sourceConnections.id }));
    ids.source_connections = conn.id;
    const run = one(await tx
      .insert(syncRuns)
      .values({
        userId: owner.id,
        trigger: "manual",
        status: "failed",
        requestedAt: new Date("2026-12-07T06:15:00+07:00"),
        errorMessage: `Garmin trả 429 lúc 06:15 ${marker}`,
      })
      .returning({ id: syncRuns.id }));
    ids.sync_runs = run.id;
    const raw = one(await tx
      .insert(rawPayloads)
      .values({
        userId: owner.id,
        endpoint: "sleep-daily",
        windowStart: "2026-12-07",
        windowEnd: "2026-12-07",
        payload: { sleepTimeSeconds: 26_100, note: marker },
        payloadHash: `hash-${marker}`,
      })
      .returning({ id: rawPayloads.id }));
    ids.raw_payloads = raw.id;
    const metric = one(await tx
      .insert(dailyMetrics)
      .values({ userId: owner.id, metricDate: "2026-12-07", rawPayloadId: raw.id, hrvNightAvgMs: 41.7, restingHrBpm: 57, steps: 8_432 })
      .returning({ id: dailyMetrics.id }));
    ids.daily_metrics = metric.id;
    const night = one(await tx
      .insert(sleeps)
      .values({
        userId: owner.id,
        sleepDate: "2026-12-07",
        rawPayloadId: raw.id,
        sleepStart: new Date("2026-12-06T22:40:00+07:00"),
        sleepEnd: new Date("2026-12-07T05:55:00+07:00"),
        asleepSeconds: 26_100,
        deepSeconds: 5_220,
        remSeconds: 6_060,
      })
      .returning({ id: sleeps.id }));
    ids.sleeps = night.id;
    await tx.insert(hrSamples).values({ userId: owner.id, ts: new Date("2026-12-07T07:02:00+07:00"), bpm: 63, rawPayloadId: raw.id });
    const activity = one(await tx
      .insert(activities)
      .values({
        userId: owner.id,
        sourceActivityId: `act-${marker}`,
        activityType: "running",
        name: `Chạy bộ Hồ Tây ${marker}`,
        startAt: new Date("2026-12-07T05:30:00+07:00"),
        durationSeconds: 2_730,
        distanceM: 6_120,
        avgHrBpm: 148,
      })
      .returning({ id: activities.id }));
    ids.activities = activity.id;
    ids.activity_details = one(await tx
      .insert(activityDetails)
      .values({
        userId: owner.id,
        sourceActivityId: `act-${marker}`,
        startAt: new Date("2026-12-07T05:30:00+07:00"),
        detailFetched: true,
        teAerobic: 3.2,
        teLabel: `TEMPO ${marker}`,
        cadenceAvgSpm: 171,
        splits: [{ type: "INTERVAL_ACTIVE", durationSec: 342, distanceM: 1000, avgSpeedMps: 2.92, avgHr: 146, maxHr: 158, avgPowerW: null, avgCadence: 171, elevationGainM: 4, kcal: 71 }],
      })
      .returning({ id: activityDetails.id })).id;
    ids.day_series = one(await tx
      .insert(daySeries)
      .values({ userId: owner.id, metricDate: "2026-12-07", kind: "body_battery", rawPayloadId: raw.id, points: [[0, 31], [360, 84], [420, 81]] })
      .returning({ id: daySeries.id })).id;
    // Căng thẳng và Năng lượng tự tính của B theo đúng dạng `derived_days` đã lưu (qua được schema của
    // contracts, nên API thật đọc và trả được): Căng thẳng hôm trước và đúng ngày SCORE_DATE, Năng lượng
    // ngày SCORE_DATE. Số riêng của lượt chạy; thấy một trong các số này ở phản hồi cho A là lộ.
    const stressDay = (date: string, avg: number) => {
      const day = StressDaySchema.parse({
        date,
        algoVersion: "1.1.0",
        avg,
        max: Math.min(100, avg + 20),
        sleepAvg: 12,
        band: stressBandOf(avg),
        durations: { rest: 3_600, low: 7_200, medium: 3_600, high: 1_200, activity: 600, unmeasured: 0 },
        coveragePct: 100,
        lowWear: false,
        calibration: { stage: "full", daysCollected: 28, daysRequired: 14 },
        series: [[480, avg], [482, avg]],
        gaps: [],
        updatedAt: "2026-12-07T22:00:00+07:00",
      });
      const { calibration, series, ...summary } = day;
      return { summary: { ...summary, note: marker }, calibration, series };
    };
    const insertDerived = async (kind: "stress" | "energy", date: string, parts: { summary: Record<string, unknown>; calibration: Record<string, unknown>; series: DaySeriesPoint[] }) =>
      one(await tx
        .insert(derivedDays)
        .values({ userId: owner.id, metricDate: date, kind, algoVersion: "1.1.0", ...parts })
        .returning({ id: derivedDays.id })).id;
    ids.derived_days = await insertDerived("stress", SCORE_DATE, stressDay(SCORE_DATE, stressAvg));
    await insertDerived("stress", "2026-12-06", stressDay("2026-12-06", stressYesterdayAvg));
    const energyDay = EnergyDaySchema.parse({
      date: SCORE_DATE,
      algoVersion: "1.1.0",
      atWake: energyAtWake,
      atBed: energyAtBed,
      min: 9,
      current: energyAtBed,
      charged: 71.5,
      drained: 58.5,
      band: energyBandOf(energyAtBed),
      calibration: energyCalibrationForDay(22),
      series: [[480, energyAtWake], [840, 27]],
      gaps: [],
      updatedAt: "2026-12-07T22:30:00+07:00",
    });
    const { calibration: energyCalibration, series: energySeries, ...energySummary } = energyDay;
    await insertDerived("energy", SCORE_DATE, { summary: { ...energySummary, note: marker }, calibration: energyCalibration, series: energySeries });
    ids.fitness_metrics = one(await tx
      .insert(fitnessMetrics)
      .values({ userId: owner.id, metricDate: "2026-12-07", vo2max: 47.3, fitnessAge: 33.4, chronologicalAge: 39 })
      .returning({ id: fitnessMetrics.id })).id;
    ids.body_measurements = one(await tx
      .insert(bodyMeasurements)
      .values({ userId: owner.id, measureDate: "2026-12-07", measuredAt: new Date("2026-12-07T06:30:00+07:00"), weightKg: 54.6, bodyFatPct: 24.1 })
      .returning({ id: bodyMeasurements.id })).id;
    // Lần khám tự nhập của B, cùng bảng nhưng nguồn `manual` (tham số `:date` của `/api/me/body-measurements`).
    ids.body_measurements_manual = one(await tx
      .insert(bodyMeasurements)
      .values({ userId: owner.id, source: "manual", measureDate: MANUAL_BODY_DATE, weightKg: 54.2, bodyFatPct: 23.7, muscleMassKg: 39.4 })
      .returning({ id: bodyMeasurements.id })).id;
    ids.cycle_days = one(await tx
      .insert(cycleDays)
      .values({ userId: owner.id, cycleDate: "2026-12-07", phase: "luteal", dayInCycle: 21, cycleStart: "2026-11-17", predicted: false })
      .returning({ id: cycleDays.id })).id;
    // Điểm của B ngày SCORE_DATE theo đúng dạng lưu `scores.components`: Hồi phục mang giá trị riêng của
    // lượt chạy, Strain mang tên buổi tập có dấu dữ liệu. Thấy một trong hai ở phản hồi cho A là lộ.
    const recoveryComponents: StoredRecoveryComponents = {
      band: "green",
      cap: null,
      components: [{ key: "hrv", value: 63, unit: "ms", baseline: 58, z: 0.84, weight: 0.5, contribution: 0.42 }],
      flags: [],
    };
    const strainComponents: StoredStrainComponents = {
      trimp: 96.4,
      activities: [
        {
          activityId: `act-${marker}`,
          type: "running",
          name: `Chạy bộ Hồ Tây ${marker}`,
          startAt: "2026-12-07T05:30:00+07:00",
          durationMin: 45.5,
          trimp: 96.4,
          strain: 10.42,
          muscularLoadKg: 0,
        },
      ],
      target: null,
      load: null,
      components: [],
      flags: [],
    };
    const score = one(await tx
      .insert(scores)
      .values({
        userId: owner.id,
        scoreDate: SCORE_DATE,
        kind: "recovery",
        value: recoveryValue,
        algoVersion: "1.1.0",
        confidence: "full",
        components: recoveryComponents,
      })
      .returning({ id: scores.id }));
    ids.scores = score.id;
    await tx.insert(scores).values({
      userId: owner.id,
      scoreDate: SCORE_DATE,
      kind: "strain",
      value: 10.42,
      algoVersion: "1.1.0",
      confidence: "full",
      components: strainComponents,
    });
    await tx.insert(scores).values({
      userId: owner.id,
      scoreDate: SCORE_DATE,
      kind: "readiness",
      value: readinessValue,
      algoVersion: "1.1.0",
      confidence: "full",
      components: {
        band: "ready",
        parts: [
          { key: "recovery", value: recoveryValue, score: recoveryValue, weight: 0.3, share: 0.4, contribution: 24.4 },
          { key: "sleep_score", value: 85, score: 85, weight: 0.1, share: 0.1333, contribution: 11.333 },
          { key: "sleep_debt", value: 33.5, score: 44.167, weight: 0.1, share: 0.1333, contribution: 5.889 },
          { key: "recovery_time", value: 24, score: 50, weight: 0.25, share: 0.3333, contribution: 16.667 },
        ],
        missing: ["load", "stress"],
        recoveryHours: 24,
        recoverySessions: [],
        wakeAt: "2026-12-07T23:00:00.000Z",
        flags: ["readiness_uncalibrated"],
      },
    });
    await tx.insert(scores).values({
      userId: owner.id,
      scoreDate: SCORE_DATE,
      kind: "training_status",
      value: acwrValue,
      algoVersion: "1.1.0",
      confidence: "full",
      components: {
        label: "productive",
        rawLabel: "productive",
        rule: 7,
        acwr: acwrValue,
        acuteLoad: 41.3,
        chronicLoad: 39.3,
        chainDays: 81,
        validSessions14d: 4,
        hrvStatus: "BALANCED",
        hrvBad: false,
        vo2: { trend: "unknown", delta: null, first: null, last: null },
        sessions: [],
        flags: [],
      },
    });
    await tx.insert(notificationPrefs).values({
      userId: owner.id,
      morningTime: "06:15",
      telegramEnabled: true,
      journalReminderTime: "21:47",
      journalAutoPrompt: false,
      weeklySummaryTime: "20:47",
    });
    // Nhật ký của B: một mục riêng và ngày đã ghi trùng ngày lần khám tự nhập (tham số `:date` của
    // `/api/me/journal/days/:date`), ghi chú mang dấu của lượt chạy.
    const journalItem = one(await tx
      .insert(journalItems)
      .values({ userId: owner.id, name: "Sắt", category: "supplement", kind: "dose", defaultAmount: 65, unit: "mg", sortOrder: 0 })
      .returning({ id: journalItems.id }));
    ids.journal_items = journalItem.id;
    const journalNote = one(await tx
      .insert(journalItems)
      .values({ userId: owner.id, name: "Ghi chú", category: "tracking", kind: "note", sortOrder: 1 })
      .returning({ id: journalItems.id }));
    ids.journal_items_note = journalNote.id;
    await tx.insert(journalDays).values({ userId: owner.id, date: MANUAL_BODY_DATE, status: "filled" });
    await tx.insert(journalEntries).values([
      { userId: owner.id, date: MANUAL_BODY_DATE, itemId: journalItem.id, amount: 65, unit: "mg" },
      { userId: owner.id, date: MANUAL_BODY_DATE, itemId: journalNote.id, text: `Đau đầu nhẹ buổi chiều ${marker}` },
    ]);
    await tx.insert(profiles).values({ userId: owner.id, birthYear: 1987, sex: "female", sleepNeedBaseMin: 495 });
    // Hồ sơ an toàn, lời khuyên sáng, tổng kết tuần và cảnh báo chủ động của B theo đúng dạng hợp đồng (qua được
    // schema của contracts, nên API thật đọc và trả được), chữ mang dấu của lượt chạy.
    await tx.insert(agentProfiles).values({
      userId: owner.id,
      hrMedication: "beta_blocker",
      conditions: ["hypertension"],
      injuries: [{ area: "knee", note: `Đầu gối phải ${marker}` }],
    });
    const advice = DayAdviceSchema.parse({
      date: SCORE_DATE,
      window: "morning",
      availableWindows: ["morning"],
      source: "rules",
      generatedAt: "2026-12-07T07:02:00+07:00",
      algoVersion: "1.1.0",
      headline: `Hồi phục ${Math.round(recoveryValue)}%: hôm nay tập vừa sức ${marker}`,
      alerts: [],
      safety: [{ code: "hr_medication", note: `Dùng thang gắng sức thay cho nhịp tim ${marker}` }],
      sections: ADVICE_SECTION_KINDS.map((kind) => ({
        kind,
        title: kind,
        lines: [`Đạp xe 40–50 phút ở mức gắng sức 3–4/10 ${marker}`],
        reason: { text: "HRV đêm qua 63 ms", figures: [{ label: "HRV đêm qua", value: 63, unit: "ms", display: "63 ms" }] },
      })),
      prescription: {
        sport: "cycling",
        label: "Đạp xe",
        durationMin: { min: 40, max: 50 },
        intensity: { mode: "rpe", zone: 2, rpe: { min: 3, max: 4 }, talkTest: true },
        targetStrain: { min: 9.5, max: 12 },
        strainSoFar: null,
      },
      summary: null,
    });
    await tx.insert(recommendations).values({
      userId: owner.id,
      date: SCORE_DATE,
      source: "rules",
      payload: advice,
      facts: { recoveryScore: Math.round(recoveryValue), note: marker },
      algoVersion: "1.1.0",
    });
    const weekly = WeeklySummarySchema.parse({
      weekStart: "2026-11-30",
      weekEnd: "2026-12-06",
      generatedAt: "2026-12-06T21:00:00+07:00",
      averages: {
        recovery: { thisWeek: recoveryValue, lastWeek: null },
        sleep: { thisWeek: 81.4, lastWeek: null },
        hrv: { thisWeek: 61.2, lastWeek: null },
      },
      strainTotal: 64.3,
      intensityWeek: null,
      journalDaysFilled: 1,
      habits: [],
      alerts: [],
      messageText: `Tổng kết tuần 30/11–06/12/2026 ${marker}`,
    });
    await tx.insert(weeklySummaries).values({ userId: owner.id, weekStart: weekly.weekStart, payload: weekly, messageText: weekly.messageText });
    const spo2Alert = RecommendationAlertSchema.parse({ code: "spo2_low", series: [89, 88], unit: "pct", baseline: null });
    await tx.insert(proactiveAlerts).values({
      userId: owner.id,
      date: SCORE_DATE,
      code: spo2Alert.code,
      payload: spo2Alert,
      messageText: `SpO2 khi ngủ dưới 90% hai đêm liền, nên kiểm tra với bác sĩ ${marker}`,
    });
    await tx.insert(sourceHrProfiles).values({
      userId: owner.id,
      rawPayloadId: raw.id,
      hrMaxUsedBpm: 186,
      hrRestUsedBpm: 56,
      lthrBpm: 167,
      zone1FloorBpm: 93,
      zone2FloorBpm: 112,
      zone3FloorBpm: 130,
      zone4FloorBpm: 149,
      zone5FloorBpm: 168,
    });
    const backfill = one(await tx
      .insert(historyBackfills)
      .values({
        userId: owner.id,
        status: "failed",
        windowFrom: "2026-11-10",
        windowTo: "2026-12-07",
        daysTotal: 28,
        daysLoaded: 7,
        nextChunkFrom: "2026-11-17",
        lastError: `Garmin vẫn giới hạn số lần gọi ${marker}`,
        lastRunId: run.id,
      })
      .returning({ id: historyBackfills.id }));
    ids.history_backfills = backfill.id;
    const extension = one(await tx
      .insert(historyExtensions)
      .values({
        userId: owner.id,
        status: "paused",
        windowFrom: "2026-08-12",
        windowTo: "2026-11-09",
        daysTotal: 90,
        daysLoaded: 28,
        nextChunkTo: "2026-10-12",
        lastError: `Garmin đang giới hạn số lần gọi ${marker}`,
        lastRunId: run.id,
      })
      .returning({ id: historyExtensions.id }));
    ids.history_extensions = extension.id;
    const lab = one(await tx
      .insert(labResults)
      .values({
        userId: owner.id,
        measuredOn: "2026-12-05",
        analyte: "hba1c",
        value: 6.1,
        unit: "%",
        refHigh: 5.7,
        labName: `Bệnh viện Đa khoa Hà Đông ${marker}`,
        source: "manual",
      })
      .returning({ id: labResults.id }));
    ids.lab_results = lab.id;
    await tx.insert(labExtractUsage).values({ userId: owner.id, day: SCORE_DATE, count: 3 });
    // Trợ lý AI của B: khoá là byte ngẫu nhiên, mô hình, mục tiêu, ghi nhớ và hội thoại mang dấu của lượt chạy.
    await tx.insert(aiSettings).values({
      userId: owner.id,
      consentProcessing: true,
      consentHistory: true,
      consentVersion: AI_CONSENT_VERSION,
      consentAt: lastCheckedAt,
      goal: `Chạy 10 km vào tháng 3 ${marker}`,
      addressForm: "chi",
    });
    await tx.insert(aiKeys).values({
      userId: owner.id,
      provider: "openrouter",
      model: `deepseek/${marker}`,
      encryptedKey: randomBytes(48),
      keyIv: randomBytes(12),
      keyLast4: randomBytes(2).toString("hex"),
      lastCheckedAt,
    });
    const conversation = one(await tx
      .insert(aiConversations)
      .values({ userId: owner.id, title: `Đêm qua ngủ thế nào ${marker}` })
      .returning({ id: aiConversations.id }));
    ids.ai_conversations = conversation.id;
    ids.ai_messages = one(await tx
      .insert(aiMessages)
      .values({ userId: owner.id, conversationId: conversation.id, role: "user", status: "complete", content: `Đêm qua tôi ngủ thế nào? ${marker}` })
      .returning({ id: aiMessages.id })).id;
    ids.ai_memories = one(await tx
      .insert(aiMemories)
      .values({ userId: owner.id, content: `Tập buổi sáng ${marker}` })
      .returning({ id: aiMemories.id })).id;
    await tx.insert(aiUsage).values({ userId: owner.id, day: SCORE_DATE, kind: "chat", count: 3 });
    return ids;
  });
  return {
    passkeyId,
    scoreDate: SCORE_DATE,
    manualBodyDate: MANUAL_BODY_DATE,
    marker,
    activityId: `act-${marker}`,
    rowIds,
    secretsInData: [
      { label: "dấu dữ liệu của lượt chạy", value: marker },
      { label: "key mã hoá (base64)", value: encryptedKey.toString("base64") },
      { label: "key mã hoá (hex)", value: encryptedKey.toString("hex") },
      { label: "mã passkey", value: passkeyId },
      { label: "giờ kiểm tra kết nối Garmin của B", value: lastCheckedAt.toISOString() },
      { label: "điểm Hồi phục của B", value: String(recoveryValue) },
      { label: "điểm Sẵn sàng tập của B", value: String(readinessValue) },
      { label: "ACWR Trạng thái tập luyện của B", value: String(acwrValue) },
      { label: "Căng thẳng trung bình ngày xem của B", value: String(stressAvg) },
      { label: "Căng thẳng trung bình hôm qua của B", value: String(stressYesterdayAvg) },
      { label: "Năng lượng lúc dậy của B", value: String(energyAtWake) },
      { label: "Năng lượng lúc đi ngủ của B", value: String(energyAtBed) },
      ...Object.entries(rowIds).map(([table, id]) => ({ label: `mã dòng ${table}`, value: id })),
    ],
  };
}

const HEALTH_TABLES = Object.values(healthSchema);
/** Số bảng cá nhân mà B có dữ liệu thử. */
export const HEALTH_TABLE_COUNT = HEALTH_TABLES.length;

/** Bảng chỉ chính chủ đọc được: vai trò admin cũng phải thấy 0 dòng. */
export const OWNER_ONLY_TABLES: ReadonlySet<string> = new Set(
  [aiSettings, aiKeys, aiConversations, aiMessages, aiMemories, aiUsage].map((table) => getTableName(table)),
);

/** Số dòng của `ownerId` trong từng bảng cá nhân, đọc qua `run` (ngữ cảnh của người gọi). */
export async function countRowsByTable(
  run: (fn: (tx: UserTransaction) => Promise<Record<string, number>>) => Promise<Record<string, number>>,
  ownerId: string,
): Promise<Record<string, number>> {
  return run(async (tx) => {
    const counts: Record<string, number> = {};
    for (const table of HEALTH_TABLES) {
      const result = await tx.execute<{ n: number }>(sql`select count(*)::int as n from ${table} where user_id = ${ownerId}`);
      counts[tableName(table)] = result.rows[0]?.n ?? 0;
    }
    return counts;
  });
}

function tableName(table: (typeof HEALTH_TABLES)[number]): string {
  return getTableName(table);
}

/** Dòng duy nhất mà `insert … returning` trả về. */
function one<T>(rows: T[]): T {
  const [row] = rows;
  if (row === undefined) throw new Error("insert không trả về dòng nào");
  return row;
}

/**
 * Trạng thái mà A không được phép làm đổi: hồ sơ, vai trò, mật khẩu băm, passkey, phiên của B; vai
 * trò và trạng thái khoá của A và C; dấu băm toàn bộ dòng của B trong mọi bảng cá nhân.
 */
export async function snapshotProtectedState(
  db: Database,
  accounts: { a: TestAccount; b: TestAccount; c: TestAccount },
): Promise<Record<string, unknown>> {
  const ids = [accounts.a.id, accounts.b.id, accounts.c.id];
  const users = await db
    .select({ id: user.id, name: user.name, email: user.email, role: user.role, banned: user.banned, mustChangePassword: user.mustChangePassword })
    .from(user)
    .where(inArray(user.id, ids))
    .orderBy(asc(user.id));
  const byId = new Map(users.map((row) => [row.id, row]));
  const a = byId.get(accounts.a.id);
  const c = byId.get(accounts.c.id);
  const bAccounts = await db
    .select({ providerId: account.providerId, password: account.password })
    .from(account)
    .where(eq(account.userId, accounts.b.id))
    .orderBy(asc(account.providerId));
  const bPasskeys = await db.select({ id: passkey.id, name: passkey.name }).from(passkey).where(eq(passkey.userId, accounts.b.id)).orderBy(asc(passkey.id));
  const bSessions = await db.select({ token: session.token }).from(session).where(eq(session.userId, accounts.b.id)).orderBy(asc(session.token));
  const bTables = await withUserContext(db, { userId: accounts.b.id, role: "member" }, async (tx) => {
    const hashes: Record<string, string> = {};
    for (const table of HEALTH_TABLES) {
      const result = await tx.execute<{ h: string }>(
        sql`select md5(coalesce(string_agg(t::text, '|' order by t::text), '')) as h from ${table} t`,
      );
      hashes[tableName(table)] = result.rows[0]?.h ?? "";
    }
    return hashes;
  });
  return {
    "hồ sơ B": byId.get(accounts.b.id) ?? null,
    "vai trò và khoá của A": a ? { role: a.role, banned: a.banned } : null,
    "vai trò và khoá của C": c ? { role: c.role, banned: c.banned } : null,
    "mật khẩu của B": bAccounts,
    "passkey của B": bPasskeys,
    "phiên của B": bSessions.map((row) => row.token),
    "bảng cá nhân của B": bTables,
  };
}

/** Tên các phần trạng thái khác nhau giữa hai ảnh chụp. */
export function diffSnapshots(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return Object.keys(before).filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}
