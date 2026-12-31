"use client";

import { History, SquarePen } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ErrorState, LoadingState, OfflineState } from "@/components/states";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { ChatController, INITIAL_CHAT_STATE } from "@/lib/assistant/chat-controller";
import { describeSetup, quotaLine } from "@/lib/assistant/copy";
import { conversationHref, conversationsHref, NEW_CONVERSATION } from "@/lib/assistant/links";
import { getAssistantSource } from "@/lib/assistant/source";
import { useSession } from "@/lib/auth/session-context";
import { resolveMockScenario } from "@/lib/data-source";
import { CallLink } from "./call-link";
import { ChatMessage } from "./chat-message";
import { Composer } from "./composer";
import { EmptyConversation } from "./empty-conversation";
import { SetupCard } from "./setup-card";
import { useKeyboardInset } from "./use-keyboard-inset";
import { useOnline } from "./use-online";
import { useStickToEnd } from "./use-stick-to-end";

/** Chỗ đang đọc khi rời sang màn chi tiết của một dẫn chứng; chỉ ở bộ nhớ, dùng một lần khi quay lại. */
let returnPoint: { conversationId: string; scrollY: number } | null = null;

export function AssistantScreen({ scenario }: { scenario?: string }) {
  const router = useRouter();
  const requested = useSearchParams().get("cuoc");
  const { refresh } = useSession();
  const [text, setText] = useState("");

  // `refresh` không đổi suốt phiên, `scenario` không đổi trong một lần mở màn.
  const [controller] = useState(
    () =>
      new ChatController({
        source: getAssistantSource(resolveMockScenario(scenario)),
        onConversation: (id) => window.history.replaceState(null, "", conversationHref(id, scenario)),
        onUnauthorized: () => void refresh(),
        // Người dùng có thể đã gõ tiếp trong lúc chờ: giữ cả hai.
        onTextBack: (back) => setText((typed) => (typed.trim() === "" ? back : `${back}\n${typed}`)),
      }),
  );
  const state = useSyncExternalStore(controller.subscribe, controller.getState, () => INITIAL_CHAT_STATE);
  const online = useOnline();

  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { entries, active, settings, quota, view, conversationId } = state;
  const hasEntries = entries.length > 0;
  const scroll = useStickToEnd(sectionRef, hasEntries);
  useKeyboardInset(sectionRef, scroll.settle);

  useEffect(() => () => controller.dispose(), [controller]);
  useEffect(() => void controller.open(requested), [controller, requested]);
  useEffect(() => void controller.loadSettings(), [controller]);

  // Quay lại từ màn chi tiết: đứng đúng chỗ đang đọc thay vì về cuối.
  const { restore, toEnd } = scroll;
  useLayoutEffect(() => {
    if (view !== "ready" || !conversationId || !hasEntries) return;
    if (returnPoint?.conversationId === conversationId) restore(returnPoint.scrollY);
    returnPoint = null;
  }, [view, conversationId, hasEntries, restore]);

  const last = entries.at(-1);
  const emergencyLast = last?.emergency ?? false;
  // Câu khẩn cấp phải nằm trọn trong vùng nhìn thấy, kể cả khi đang đọc ở trên.
  const emergencyKey = emergencyLast && last?.fresh ? last.key : null;
  useLayoutEffect(() => {
    if (emergencyKey) toEnd();
  }, [emergencyKey, toEnd]);

  const setup = settings ? describeSetup(settings) : null;
  // Tin cuối đã báo đúng nguyên nhân này kèm nút: không nói hai lần.
  const showSetup = setup !== null && last?.failure !== setup.cause && !active;
  const setupPrimary = !emergencyLast;

  const afterSend = useCallback(() => {
    toEnd();
    const input = inputRef.current;
    if (window.matchMedia("(pointer: coarse)").matches) input?.blur();
    else input?.focus({ preventScroll: true });
  }, [toEnd]);

  const ask = (question: string) => {
    if (!controller.send(question)) return false;
    afterSend();
    return true;
  };
  const resend = useCallback(() => {
    if (controller.resend()) afterSend();
  }, [controller, afterSend]);
  const edit = useCallback(() => {
    setText(controller.lastQuestion()?.content ?? "");
    inputRef.current?.focus();
  }, [controller]);
  const leave = useCallback(() => {
    const { conversationId: id } = controller.getState();
    returnPoint = id ? { conversationId: id, scrollY: window.scrollY } : null;
  }, [controller]);
  const startNew = () => {
    controller.startNew();
    window.history.pushState(null, "", conversationHref(NEW_CONVERSATION, scenario));
    window.scrollTo({ top: 0, behavior: "instant" });
    if (window.matchMedia("(pointer: coarse)").matches) titleRef.current?.focus({ preventScroll: true });
    else inputRef.current?.focus({ preventScroll: true });
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="tieu-de-tro-ly"
      className="-mb-4 flex min-h-[calc(100dvh-var(--header-total)-var(--tabbar-total)-0.5rem)] min-w-0 flex-col pb-[max(0px,calc(var(--keyboard-inset,0px)-var(--tabbar-total)))]"
    >
      <div className="sticky top-(--header-total) z-10 -mx-gutter flex min-h-13 items-center justify-between gap-3 bg-bg px-gutter">
        <div className="flex min-w-0 flex-col">
          <h1 id="tieu-de-tro-ly" ref={titleRef} tabIndex={-1} className="text-title-2 outline-none">
            Trợ lý
          </h1>
          <p className="min-h-4 text-caption text-text-muted">{quotaLine(settings, quota)}</p>
        </div>
        <div className="flex shrink-0">
          <IconButton
            icon={<History />}
            label="Các cuộc trò chuyện"
            onClick={() => router.push(conversationsHref(scenario))}
          />
          {hasEntries || view === "error" ? (
            <IconButton icon={<SquarePen />} label="Cuộc trò chuyện mới" onClick={startNew} />
          ) : null}
        </div>
      </div>

      {online ? null : (
        <OfflineState
          layout="banner"
          className="mt-2"
          description={
            <>
              Trợ lý cần mạng để trả lời. Nếu khẩn cấp, hãy gọi <CallLink />.
            </>
          }
        />
      )}
      {state.notFound ? (
        <p role="status" className="mt-2 rounded-md bg-surface-raised px-3.5 py-3 text-footnote text-text">
          Không tìm thấy cuộc trò chuyện này. Có thể bạn đã xoá nó.
        </p>
      ) : null}

      {view === "loading" ? (
        <LoadingState title="Đang tải cuộc trò chuyện…" className="flex-1 py-4">
          <div className="flex flex-col gap-6">
            <Skeleton shape="block" className="ml-auto h-11 w-3/5" />
            <SkeletonText lines={3} />
          </div>
        </LoadingState>
      ) : view === "error" ? (
        <div className="flex-1 py-4">
          <ErrorState
            layout="section"
            title="Không tải được cuộc trò chuyện"
            onRetry={() => void controller.reopen()}
          />
        </div>
      ) : hasEntries ? (
        <div className="flex min-w-0 flex-1 flex-col gap-6 py-4">
          <ol aria-label="Tin nhắn" className="flex min-w-0 flex-col gap-6">
            {entries.map((entry) => (
              <ChatMessage
                key={entry.key}
                entry={entry}
                latest={entry === last}
                activity={active && entry === last ? active.label : null}
                settings={entry.failure ? settings : null}
                quota={entry.failure ? quota : null}
                onResend={resend}
                onEdit={edit}
                onLeave={leave}
              />
            ))}
          </ol>
          {showSetup ? <SetupCard copy={setup} primary={setupPrimary} /> : null}
        </div>
      ) : (
        <EmptyConversation
          settings={settings}
          loading={state.settingsStatus === "loading" && !settings}
          setup={setup}
          previousHref={state.hasConversations ? conversationsHref(scenario) : null}
          disabled={!online}
          onAsk={ask}
        />
      )}

      <Composer
        inputRef={inputRef}
        text={text}
        onTextChange={setText}
        active={active}
        stopFailed={state.stopFailed}
        blocked={!online || view === "loading"}
        quiet={emergencyLast || (setup !== null && (showSetup || !hasEntries))}
        showJump={scroll.away}
        onJump={toEnd}
        onSend={() => {
          if (ask(text)) setText("");
        }}
        onStop={() => void controller.stop()}
      />
      <p aria-live="polite" className="sr-only">
        {state.announcement}
      </p>
    </section>
  );
}
