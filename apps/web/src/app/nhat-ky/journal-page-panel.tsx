"use client";

import type { JournalDay, JournalItem, JournalSettings } from "@kinetiq/contracts";
import { ListChecks } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { JournalBackfillCard } from "@/components/journal/journal-backfill";
import { JournalForm, type JournalPrefill } from "@/components/journal/journal-form";
import { JournalHistory, type JournalHistoryState } from "@/components/journal/journal-history";
import { HabitImpactEntry, type HabitImpactEntryState } from "@/components/journal/habit-impact-entry";
import { WeeklySummaryCard, type WeeklySummaryState } from "@/components/journal/weekly-summary-card";
import {
  currentJournalDate,
  describeJournalFailure,
  historyRange,
  journalDayHref,
  journalFormTitle,
  resolveJournalDate,
  savedMessage,
} from "@/components/journal/journal-logic";
import { JournalSavedNotice } from "@/components/journal/journal-saved-notice";
import { ErrorState, LoadingState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button-variants";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiClientError } from "@/lib/api";
import { habitImpacts, weeklySummaries } from "@/lib/api/journal-insights";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, resolveMockScenario } from "@/lib/data-source";
import { cn } from "@/lib/utils";

interface Loaded {
  items: JournalItem[];
  settings: JournalSettings;
  day: JournalDay;
  prefill: JournalPrefill | null;
  /** Thẻ điền bù: ngày hôm qua còn trống, chỉ hiện khi đang xem ngày nhật ký hiện tại. */
  backfill: { date: string; suggestion: JournalDay | null } | null;
}

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; data: Loaded };

export interface JournalPagePanelProps {
  /** `?ngay=` thô; sai dạng, tương lai hay quá 60 ngày thì mở ngày nhật ký hiện tại. */
  rawDate?: string;
  /** `&dung-lai=1`: điền sẵn từ ngày gần nhất đã điền. */
  reuse: boolean;
  /** `?kich-ban=` thô, chỉ dùng ở chế độ mock. */
  scenario?: string;
}

function PageSkeleton() {
  return (
    <LoadingState title="Đang tải nhật ký…">
      <div className="flex flex-col gap-3">
        <Skeleton shape="title" />
        {Array.from({ length: 3 }, (_, group) => (
          <div key={group} className="flex flex-col gap-px overflow-hidden rounded-lg">
            {Array.from({ length: 3 }, (_, row) => (
              <Skeleton key={row} shape="block" className="h-13 rounded-none" />
            ))}
          </div>
        ))}
      </div>
    </LoadingState>
  );
}

/** Nội dung `/nhat-ky`: thẻ điền bù, form của ngày đang mở, tổng kết tuần, lối vào tác động thói quen và lịch sử 14 ngày. */
export function JournalPagePanel({ rawDate, reuse, scenario }: JournalPagePanelProps) {
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario: resolveMockScenario(scenario) }), [scenario]);
  // Ngày nhật ký tính một lần khi mở trang (từ 00:00 tới 03:59 vẫn là hôm qua).
  const [journalDate] = useState(() => currentJournalDate());
  const date = resolveJournalDate(rawDate, journalDate);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [history, setHistory] = useState<JournalHistoryState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [formVersion, setFormVersion] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [backfillSkipping, setBackfillSkipping] = useState(false);
  const [backfillProblem, setBackfillProblem] = useState<string | null>(null);
  const [weekly, setWeekly] = useState<WeeklySummaryState>({ status: "loading" });
  const [weeklyAttempt, setWeeklyAttempt] = useState(0);
  const [habitEntry, setHabitEntry] = useState<HabitImpactEntryState>({ status: "loading" });

  const onUnauthorized = useCallback(() => void refresh(), [refresh]);

  useEffect(() => {
    let cancelled = false;
    const load = async (): Promise<Loaded> => {
      const showBackfill = date === journalDate;
      const [items, settings, day, prompt, reused] = await Promise.all([
        dataSource.getJournalItems(),
        dataSource.getJournalSettings(),
        dataSource.getJournalDay(date),
        showBackfill ? dataSource.getJournalPrompt() : Promise.resolve(null),
        reuse ? dataSource.getJournalSuggestion(date) : Promise.resolve(null),
      ]);
      const backfillDate = prompt?.kind === "backfill" ? prompt.date : null;
      const suggestion = backfillDate ? await dataSource.getJournalSuggestion(backfillDate) : null;
      return {
        items,
        settings,
        day,
        prefill: reused ? { fromDate: reused.date, entries: reused.entries } : null,
        backfill: backfillDate ? { date: backfillDate, suggestion } : null,
      };
    };
    load().then(
      (data) => {
        if (!cancelled) setState({ status: "ready", data });
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource, date, journalDate, reuse, attempt, refresh]);

  useEffect(() => {
    let cancelled = false;
    dataSource.getJournalDays(historyRange(journalDate)).then(
      (days) => {
        if (!cancelled) setHistory({ status: "ready", days });
      },
      () => {
        if (!cancelled) setHistory({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource, journalDate, historyAttempt]);

  // Tổng kết tuần và tác động thói quen luôn đọc API thật (kết quả tính từ dữ liệu đã lưu, không có bản mẫu).
  useEffect(() => {
    let cancelled = false;
    weeklySummaries().then(
      (summaries) => {
        if (!cancelled) setWeekly({ status: "ready", summaries });
      },
      () => {
        if (!cancelled) setWeekly({ status: "error", retrying: false });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [weeklyAttempt]);

  // Đọc lại sau mỗi lần lưu ngày (`formVersion` đổi) để mô tả dòng Thói quen theo nhật ký mới nhất.
  useEffect(() => {
    let cancelled = false;
    habitImpacts().then(
      (response) => {
        if (!cancelled) setHabitEntry({ status: "ready", items: response.items });
      },
      () => {
        if (!cancelled) setHabitEntry({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [formVersion]);

  const replaceHistoryDay = (day: JournalDay) =>
    setHistory((current) =>
      current.status === "ready"
        ? { status: "ready", days: current.days.map((d) => (d.date === day.date ? day : d)) }
        : current,
    );

  const updateDay = (day: JournalDay, message: string | null) => {
    setState((current) =>
      current.status === "ready" ? { status: "ready", data: { ...current.data, day, prefill: null } } : current,
    );
    setFormVersion((version) => version + 1);
    replaceHistoryDay(day);
    setNotice(message);
  };

  const skipBackfill = async (backfillDate: string) => {
    setBackfillSkipping(true);
    setBackfillProblem(null);
    try {
      await dataSource.skipJournalDay(backfillDate);
      setState((current) =>
        current.status === "ready" ? { status: "ready", data: { ...current.data, backfill: null } } : current,
      );
      replaceHistoryDay({ date: backfillDate, status: "skipped", entries: [] });
    } catch (error) {
      if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
      setBackfillProblem(describeJournalFailure(error, "Chưa bỏ qua được ngày này. Hãy thử lại."));
    } finally {
      setBackfillSkipping(false);
    }
  };

  const items = state.status === "ready" ? state.data.items : [];

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-title-2">Nhật ký</h1>
        <Link
          href={`/toi/nhat-ky${scenario ? `?kich-ban=${encodeURIComponent(scenario)}` : ""}`}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        >
          <ListChecks aria-hidden="true" />
          Danh mục
        </Link>
      </div>

      {notice ? <JournalSavedNotice message={notice} onDismiss={() => setNotice(null)} /> : null}

      {state.status === "loading" ? (
        <PageSkeleton />
      ) : state.status === "error" ? (
        <ErrorState
          layout="section"
          title="Không tải được nhật ký"
          onRetry={() => {
            setState({ status: "loading" });
            setAttempt((value) => value + 1);
          }}
        />
      ) : (
        <>
          {state.data.backfill ? (
            <JournalBackfillCard
              date={state.data.backfill.date}
              suggestion={state.data.backfill.suggestion}
              fillHref={journalDayHref(state.data.backfill.date, { scenario })}
              reuseHref={journalDayHref(state.data.backfill.date, { reuse: true, scenario })}
              skipping={backfillSkipping}
              problem={backfillProblem}
              onSkip={() => void skipBackfill(state.data.backfill?.date ?? "")}
            />
          ) : null}
          <section aria-labelledby="tieu-de-form-nhat-ky" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="tieu-de-form-nhat-ky" className="text-title-3">
                {journalFormTitle({ date, journalDate, reminderTime: state.data.settings.reminderTime })}
              </h2>
              {state.data.day.status === "filled" && !state.data.prefill ? (
                <p className="text-footnote text-text-muted">
                  {`Đã ghi ${state.data.day.entries.length} mục. Sửa rồi bấm Lưu thay đổi.`}
                </p>
              ) : state.data.day.status === "skipped" ? (
                <p className="text-footnote text-text-muted">
                  Bạn đã bỏ qua ngày này. Ghi vào thì ngày được tính là đã điền.
                </p>
              ) : null}
            </div>
            <JournalForm
              key={`${date}-${formVersion}`}
              variant="page"
              date={date}
              items={state.data.items}
              day={state.data.day}
              prefill={state.data.prefill}
              dataSource={dataSource}
              onSaved={(saved) => updateDay(saved, savedMessage(saved.date))}
              onSkipped={() => updateDay({ date, status: "skipped", entries: [] }, null)}
              onUnauthorized={onUnauthorized}
            />
          </section>
        </>
      )}

      <WeeklySummaryCard
        state={weekly}
        onRetry={() => {
          setWeekly({ status: "error", retrying: true });
          setWeeklyAttempt((value) => value + 1);
        }}
      />
      <HabitImpactEntry state={habitEntry} />

      <JournalHistory
        state={history}
        items={items}
        journalDate={journalDate}
        openDate={date}
        scenario={scenario}
        onRetry={() => {
          setHistory({ status: "loading" });
          setHistoryAttempt((value) => value + 1);
        }}
      />
    </>
  );
}
