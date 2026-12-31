"use client";

import { AI_DISCLAIMER, type AdviceInsight, type AdviceWindow, type AiWorkout, type DayAdvice } from "@kinetiq/contracts";
import { ChevronDown, ChevronRight, RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useOnline } from "@/components/journal/use-online";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type DataSource, type MockScenario } from "@/lib/data-source";
import {
  insightEpoch,
  readInsightMark,
  writeInsightMark,
  type InsightFailure,
  type InsightMarkOwner,
} from "@/lib/today/insight-marks";
import { currentVnDate } from "@/lib/today/today-date";
import { cn } from "@/lib/utils";
import {
  failureOfError,
  historyShort,
  INSIGHT_FAILURE_TEXT,
  insightSource,
  outcomeOf,
  type InsightOutcome,
  type InsightPlan,
} from "./advice-insight-logic";
import { sourceLabel } from "./advice-logic";
import { TrainingPrescription } from "./training-prescription";

/*
 * Khối nhận định AI (docs/design/advice-insight.md). Phần luật của thẻ hiện đủ ngay; khối này chừa sẵn 128px và tự xin
 * nhận định sau khi trang hiện, nên đang viết, có chữ hay hỏng đều không đẩy phần luật. Mỗi bản dữ liệu máy chủ (`plan`)
 * chỉ tự gọi nhiều nhất một lần; lần tự gọi đã hỏng trong phiên thì chỉ người dùng bấm "Thử lại" mới gọi tiếp.
 */

/** Quá thời gian này thì coi như hỏng và bỏ lời gọi. */
export const INSIGHT_TIMEOUT_MS = 60_000;

type View =
  | { kind: "none" }
  | { kind: "writing" }
  | { kind: "ready"; insight: AdviceInsight; headline: string }
  | { kind: "failed"; failure: InsightFailure };

type RewriteState = "idle" | "writing" | "failed" | "quota";

interface InsightContextValue {
  view: View;
  plan: InsightPlan;
  rewriteState: RewriteState;
  announcement: string;
  retry: () => void;
  rewrite: () => void;
}

const InsightContext = createContext<InsightContextValue | null>(null);

function useInsight(): InsightContextValue {
  const value = use(InsightContext);
  if (!value) throw new Error("Khối nhận định cần nằm trong <AdviceInsightProvider>.");
  return value;
}

/** Lúc bản dữ liệu hiện lần đầu, và kết quả đã có của nó. */
interface PlanMemory {
  epoch: number;
  day: string;
  view?: View;
}

/**
 * Bấm Quay lại, Next dựng lại màn từ đúng bản dữ liệu cũ (cùng đối tượng `plan`): dùng lại kết quả thay vì gọi lần nữa,
 * trừ khi bản đó đã cũ (`isStale`).
 */
const memory = new WeakMap<InsightPlan, PlanMemory>();

/**
 * Bản dữ liệu máy chủ dựng trước khi đổi người dùng, khoá hay sự đồng ý, hoặc từ ngày hôm trước: lý do hỏng và nhận định
 * của nó có thể không còn đúng, nên không hiện mà xin máy chủ bản mới.
 */
function isStale(plan: InsightPlan): boolean {
  const seen = memory.get(plan);
  if (!seen) return false;
  const boundToDay = plan.mode.kind === "request" || plan.mode.kind === "failed";
  return seen.epoch !== insightEpoch() || (boundToDay && seen.day !== currentVnDate());
}

function plannedView(plan: InsightPlan): View {
  const { mode } = plan;
  if (mode.kind === "none") return mode;
  if (isStale(plan)) return { kind: "writing" };
  return memory.get(plan)?.view ?? (mode.kind === "request" ? { kind: "writing" } : mode);
}

/** `lost`: lời gọi đứt vì mạng hoặc vì rời trang, nên không tính là AI đã hỏng và lần mở sau được tự xin lại. */
type InsightResult =
  | Extract<InsightOutcome, { kind: "ready" }>
  | { kind: "failed"; failure: InsightFailure; lost: boolean };

/** Gọi API một lần, có hạn chờ. Hỏng chưa rõ lý do khi dùng khoá riêng thì đọc trạng thái khoá để nói đúng. */
async function askForInsight(
  dataSource: DataSource,
  asked: { date: string; window: AdviceWindow; force?: boolean },
  ownKey: boolean,
  signal: AbortSignal,
): Promise<InsightResult> {
  const deadline = AbortSignal.timeout(INSIGHT_TIMEOUT_MS);
  let lost = false;
  const outcome = await dataSource.requestAiAdvice(asked, { signal: AbortSignal.any([signal, deadline]) }).then(
    (response) => outcomeOf(response, asked),
    (error: unknown): InsightOutcome => {
      // Tải lại trang hay rớt mạng giữa chừng: chưa biết AI có viết được không.
      lost = !deadline.aborted && isApiClientError(error) && error.kind === "network";
      return { kind: "failed", failure: failureOfError(error) };
    },
  );
  if (outcome.kind === "ready") return outcome;
  if (outcome.failure !== "unknown") return { kind: "failed", failure: outcome.failure, lost };
  const broken =
    ownKey &&
    (await dataSource.getAiSettings().then(
      (settings) => settings.ownKey !== null && settings.ownKey.status !== "active",
      () => false,
    ));
  return { kind: "failed", failure: broken ? "key" : "error", lost };
}

export interface AdviceInsightProviderProps {
  plan: InsightPlan;
  date: string;
  window: AdviceWindow;
  scenario?: MockScenario;
  children: ReactNode;
}

export function AdviceInsightProvider({ plan, date, window: adviceWindow, scenario, children }: AdviceInsightProviderProps) {
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const { session } = useSession();
  const userId = session.status === "authenticated" ? session.user.id : null;
  // Trạng thái gắn với đúng bản dữ liệu máy chủ sinh ra nó: đồng bộ xong có bản mới thì trạng thái cũ tự hết hiệu lực.
  const [local, setLocal] = useState<{ plan: InsightPlan; view: View } | null>(null);
  const [rewriting, setRewriting] = useState<{ plan: InsightPlan; state: RewriteState } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  const view = local?.plan === plan && !isStale(plan) ? local.view : plannedView(plan);
  const rewriteState = rewriting?.plan === plan ? rewriting.state : "idle";

  const mark = (failure: InsightFailure | null) => {
    if (userId === null) return;
    const owner: InsightMarkOwner = { userId, date, window: adviceWindow };
    writeInsightMark(owner, failure);
  };

  const settle = (next: View) => {
    const seen = memory.get(plan);
    if (seen) memory.set(plan, { ...seen, view: next });
    setLocal({ plan, view: next });
  };

  const write = async (asked: "auto" | "retry") => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLocal({ plan, view: { kind: "writing" } });
    setAnnouncement("");
    const outcome = await askForInsight(dataSource, { date, window: adviceWindow }, plan.ownKey, controller.signal);
    if (controller.signal.aborted) return;
    if (outcome.kind === "ready") {
      mark(null);
      settle(outcome);
      setAnnouncement("Đã có nhận định AI.");
      return;
    }
    const { failure, lost } = outcome;
    if (!lost) mark(failure);
    settle({ kind: "failed", failure });
    // Tự gọi mà hỏng thì im lặng: lời khuyên theo luật vẫn đủ.
    if (asked === "retry") setAnnouncement("Chưa có nhận định AI.");
  };

  const rewrite = async () => {
    if (rewriteState === "writing") return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setRewriting({ plan, state: "writing" });
    setAnnouncement("");
    const outcome = await askForInsight(
      dataSource,
      { date, window: adviceWindow, force: true },
      false,
      controller.signal,
    );
    if (controller.signal.aborted) return;
    if (outcome.kind === "ready") {
      settle(outcome);
      setRewriting({ plan, state: "idle" });
      setAnnouncement("Đã có nhận định AI.");
    } else {
      setRewriting({ plan, state: outcome.failure === "quota" ? "quota" : "failed" });
    }
  };

  const startRef = useRef<() => void>(() => {});
  useEffect(() => {
    startRef.current = () => {
      if (isStale(plan)) {
        // Xin trong transition để khối vẽ lại ngay: thôi hiện lý do cũ trong lúc chờ bản mới.
        startRefresh(() => router.refresh());
        return;
      }
      if (plan.mode.kind !== "request" || memory.get(plan)?.view) return;
      const failure = userId === null ? null : readInsightMark({ userId, date, window: adviceWindow });
      if (failure) settle({ kind: "failed", failure });
      else void write("auto");
    };
  });

  useEffect(() => {
    if (!memory.has(plan)) memory.set(plan, { epoch: insightEpoch(), day: currentVnDate() });
    const start = () => startRef.current();
    // Hoãn một nhịp: effect chạy rồi gỡ ngay (React chạy thử hai lần ở chế độ phát triển) thì chưa gọi gì.
    const timer = window.setTimeout(() => {
      if (navigator.onLine) start();
      else window.addEventListener("online", start, { once: true });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", start);
    };
  }, [plan, userId]);

  // App nằm nền qua nửa đêm rồi mở lại: "hết lượt" hôm qua không còn đúng.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine && isStale(plan)) startRef.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [plan]);

  // Đổi khung, đổi ngày, đổi người dùng, rời màn hay có dữ liệu mới: bỏ lời gọi đang chạy của bản cũ.
  useEffect(
    () => () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    },
    [plan, userId],
  );

  const value: InsightContextValue = {
    view,
    plan,
    rewriteState,
    announcement,
    retry: () => void write("retry"),
    rewrite: () => void rewrite(),
  };
  return <InsightContext value={value}>{children}</InsightContext>;
}

/**
 * Câu mở đầu của thẻ: câu của luật, đổi thành câu API trả khi có nhận định. Thẻ có khối AI thì luôn giữ chỗ hai dòng và
 * câu AI không quá hai dòng nhìn thấy, nên đổi câu không đẩy phần bên dưới; trình đọc màn hình vẫn nghe đủ.
 */
export function AdviceHeadline({ children }: { children: string }) {
  const { view, plan } = useInsight();
  const reserved = plan.mode.kind !== "none";
  return (
    <p
      data-part="headline"
      className={cn("text-headline text-text", reserved && "min-h-[2lh]", view.kind === "ready" && "line-clamp-2")}
    >
      {view.kind === "ready" ? view.headline : children}
    </p>
  );
}

/** Chữ nguồn ở chân thẻ: đổi thành "Luật và AI" ngay khi khối có nhận định. */
export function AdviceSourceLabel({
  source,
  generatedAt,
  today,
}: Pick<DayAdvice, "source" | "generatedAt"> & { today: string }) {
  const { view } = useInsight();
  return <span>{sourceLabel({ source, generatedAt }, today, view.kind === "ready")}</span>;
}

/** Buổi tập AI soạn đang hiện; `null` khi chưa có hoặc nơi gọi không nằm trong thẻ khuyến nghị. */
export function useAiWorkout(): AiWorkout | null {
  const view = use(InsightContext)?.view;
  return view?.kind === "ready" ? (view.insight.workout ?? null) : null;
}

/**
 * Phần Hoạt động: buổi tập AI soạn khi đã có, còn lại là kê bài của luật (`children`). Chỉ khối này đổi khi nhận định tới;
 * cảnh báo, dải an toàn và các phần khác đứng yên.
 */
export function AdviceWorkoutSlot({ window: adviceWindow, children }: { window: AdviceWindow; children: ReactNode }) {
  const workout = useAiWorkout();
  if (!workout) return children;
  const { prescription, steps, reason } = workout;
  return (
    <div data-part="ai-workout" className="flex min-w-0 animate-fade-in flex-col gap-2">
      <p className="flex items-center gap-1.5 text-caption text-text-muted">
        <Sparkles aria-hidden="true" className="size-4 shrink-0" />
        AI soạn riêng cho hôm nay
      </p>
      {prescription ? (
        <TrainingPrescription prescription={prescription} window={adviceWindow} />
      ) : (
        <p className="rounded-md bg-surface-raised p-3 text-body font-semibold text-text">Nghỉ hẳn hôm nay</p>
      )}
      <ol className="flex list-decimal flex-col gap-1.5 pl-5">
        {steps.map((step, index) => (
          <li key={`${index}-${step}`} className="text-body break-words text-text">
            {step}
          </li>
        ))}
      </ol>
      <p className="text-footnote break-words text-text-muted">{reason}</p>
    </div>
  );
}

/** Lưu ý an toàn AI viết: luôn mở sẵn, không nằm sau "Xem thêm". Cảnh báo từ số đo đứng riêng ở đầu thẻ. */
export function AdviceWarnings() {
  const { view } = useInsight();
  const id = useId();
  const warnings = view.kind === "ready" ? (view.insight.warnings ?? []) : [];
  if (warnings.length === 0) return null;
  return (
    <section
      aria-labelledby={id}
      data-part="ai-warnings"
      className="flex min-w-0 animate-fade-in items-start gap-3 rounded-md border border-recovery-fair bg-recovery-fair-soft px-3.5 py-3"
    >
      <TriangleAlert aria-hidden="true" className="mt-px size-5 shrink-0 text-recovery-fair" />
      <div className="flex min-w-0 flex-col gap-1 text-footnote text-text">
        <h3 id={id} className="font-semibold">
          Lưu ý an toàn từ AI
        </h3>
        <ul className="flex flex-col gap-1">
          {warnings.map((warning) => (
            <li key={warning} className="break-words">
              {warning}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function InsightTitle({ id, titleRef, children }: { id: string; titleRef: React.Ref<HTMLHeadingElement>; children: ReactNode }) {
  return (
    <h3
      id={id}
      ref={titleRef}
      tabIndex={-1}
      className="flex min-w-0 items-center gap-1.5 text-footnote font-semibold text-text outline-none"
    >
      <Sparkles aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
      <span className="min-w-0">{children}</span>
    </h3>
  );
}

const headerRow = "flex min-h-touch items-center justify-between gap-2";

function ReadyInsight({
  id,
  titleRef,
  insight,
}: {
  id: string;
  titleRef: React.Ref<HTMLHeadingElement>;
  insight: AdviceInsight;
}) {
  const { plan, rewriteState, rewrite } = useInsight();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const online = useOnline();
  const moreId = `${id}-them`;

  const closeOnEscape = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !open) return;
    event.stopPropagation();
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <div className="flex min-w-0 flex-col" onKeyDown={closeOnEscape}>
      <div className={headerRow}>
        <div className="flex min-w-0 flex-col">
          <InsightTitle id={id} titleRef={titleRef}>
            Viết bởi AI
          </InsightTitle>
          <p className="flex min-w-0 pl-5.5 text-caption text-text-muted">
            <span className="truncate py-0.5">{insight.model}</span>
            <span className="shrink-0 py-0.5 whitespace-pre">{` · ${historyShort(insight.historyDays)}`}</span>
          </p>
        </div>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={moreId}
          onClick={() => setOpen((value) => !value)}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-mr-3.5")}
        >
          {open ? "Thu gọn" : "Xem thêm"}
          <span className="sr-only">, nhận định AI</span>
          <ChevronDown
            aria-hidden="true"
            className={cn("transition-transform duration-(--duration-fast) motion-reduce:transition-none", open && "rotate-180")}
          />
        </button>
      </div>
      <p
        key={insight.text}
        data-part="insight-text"
        className={cn("min-h-18 animate-fade-in text-body break-words text-text", !open && "line-clamp-3")}
      >
        {insight.text}
      </p>
      <div id={moreId} hidden={!open} className="flex min-w-0 flex-col gap-3 pt-3">
        {insight.actions.length > 0 ? (
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-footnote font-semibold text-text">Nên làm</p>
            <ul className="flex flex-col gap-1">
              {insight.actions.map((action) => (
                <li key={action} className="flex gap-1.5 text-body text-text">
                  <span aria-hidden="true" className="text-text-subtle">
                    –
                  </span>
                  <span className="min-w-0 break-words">{action}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col items-start">
          <p className="text-caption text-text-muted">
            Viết bằng <span className="break-all">{insight.model}</span>
            {insightSource(insight)}
          </p>
          {insight.historyDays === 0 && plan.suggestHistory ? (
            <Link href="/toi/tro-ly#dong-y" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-3.5")}>
              Cho đọc lịch sử
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : null}
        </div>
        <p className="text-caption text-text-subtle">{AI_DISCLAIMER}</p>
        {plan.canRewrite ? (
          <div className="flex min-w-0 flex-col items-start gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-3.5"
              icon={<RefreshCw />}
              loading={rewriteState === "writing"}
              loadingText="Đang viết lại…"
              disabled={!online}
              onClick={rewrite}
            >
              Viết lại
            </Button>
            <p role="status" className={rewriteState === "failed" || rewriteState === "quota" ? "text-footnote text-text-muted" : "sr-only"}>
              {rewriteState === "failed"
                ? "Chưa viết lại được. Đang giữ nhận định cũ."
                : rewriteState === "quota"
                  ? "Đã hết lượt nhận định hôm nay."
                  : ""}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function WritingInsight({ id, titleRef }: { id: string; titleRef: React.Ref<HTMLHeadingElement> }) {
  return (
    <>
      <div className={headerRow}>
        <InsightTitle id={id} titleRef={titleRef}>
          AI đang viết nhận định…
        </InsightTitle>
      </div>
      <div aria-hidden="true" className="flex h-18 flex-col justify-center gap-2">
        <Skeleton shape="text" className="bg-surface-pressed" />
        <Skeleton shape="text" className="w-[92%] bg-surface-pressed" />
        <Skeleton shape="text" className="w-[64%] bg-surface-pressed" />
      </div>
    </>
  );
}

function FailedInsight({
  id,
  titleRef,
  failure,
  onRetry,
}: {
  id: string;
  titleRef: React.Ref<HTMLHeadingElement>;
  failure: InsightFailure;
  /** Vắng khi ngoại tuyến: bấm cũng không gửi được. */
  onRetry?: () => void;
}) {
  return (
    <>
      <div className={headerRow}>
        <InsightTitle id={id} titleRef={titleRef}>
          Chưa có nhận định AI
        </InsightTitle>
        {failure === "error" && onRetry ? (
          <Button variant="ghost" size="sm" className="-mr-3.5" onClick={onRetry}>
            Thử lại
            <span className="sr-only">, nhận định AI</span>
          </Button>
        ) : null}
        {failure === "key" ? (
          <Link href="/toi/tro-ly#nguon-ai" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-mr-3.5")}>
            Mở cài đặt
          </Link>
        ) : null}
      </div>
      <p className="min-h-18 text-footnote text-text-muted">{INSIGHT_FAILURE_TEXT[failure]}</p>
    </>
  );
}

/** Khối nhận định đứng sau dải an toàn, trước nội dung của khung. */
export function AdviceInsightBlock() {
  const { view, retry, announcement } = useInsight();
  const online = useOnline();
  const id = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const retriedRef = useRef(false);

  // Sau "Thử lại", mỗi trạng thái dựng tiêu đề mới nên tiêu điểm rơi về đầu trang: đưa lại vào khối. Người dùng đã sang
  // chỗ khác, hoặc khối tự đổi trạng thái, thì không giành tiêu điểm.
  useEffect(() => {
    if (retriedRef.current && document.activeElement === document.body) titleRef.current?.focus();
  }, [view.kind]);

  if (view.kind === "none") return null;
  // Chưa có mạng thì chưa gọi: nói thẳng là chưa có, tự xin khi có mạng lại.
  const shown: View = view.kind === "writing" && !online ? { kind: "failed", failure: "error" } : view;

  return (
    <section
      aria-labelledby={id}
      aria-busy={shown.kind === "writing" || undefined}
      data-part="insight"
      data-state={shown.kind}
      className="flex min-w-0 flex-col rounded-md bg-surface-raised px-3.5 pb-3"
    >
      {shown.kind === "ready" ? <ReadyInsight id={id} titleRef={titleRef} insight={shown.insight} /> : null}
      {shown.kind === "writing" ? <WritingInsight id={id} titleRef={titleRef} /> : null}
      {shown.kind === "failed" ? (
        <FailedInsight
          id={id}
          titleRef={titleRef}
          failure={shown.failure}
          onRetry={
            online
              ? () => {
                  retriedRef.current = true;
                  retry();
                }
              : undefined
          }
        />
      ) : null}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
