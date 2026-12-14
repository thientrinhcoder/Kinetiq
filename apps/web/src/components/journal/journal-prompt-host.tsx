"use client";

import type { JournalDay, JournalItem, JournalSettings } from "@kinetiq/contracts";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, resolveMockScenario, type DataSource } from "@/lib/data-source";
import { BACKFILL_DESCRIPTION, JournalBackfillChoices, backfillTitle } from "./journal-backfill";
import { JournalForm, type JournalPrefill } from "./journal-form";
import {
  currentJournalDate,
  describeJournalFailure,
  fullDate,
  journalFormTitle,
  journalPromptOwner,
  promptStorageKey,
  savedMessage,
  shouldOpenJournalPrompt,
  staleJournalPromptKeys,
} from "./journal-logic";
import { JournalSavedNotice } from "./journal-saved-notice";

type OpenPrompt =
  | { kind: "evening"; date: string; items: JournalItem[]; day: JournalDay; settings: JournalSettings }
  | {
      kind: "backfill";
      date: string;
      items: JournalItem[];
      day: JournalDay;
      settings: JournalSettings;
      suggestion: JournalDay | null;
      /** `choice`: ba nút; `form`: thân tấm đã đổi sang form ngày điền bù. */
      mode: "choice" | "form";
      prefill: JournalPrefill | null;
    };

function readStorage(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    // Safari riêng tư có thể chặn localStorage: coi như chưa đóng, server vẫn quyết định có nhắc hay không.
    return false;
  }
}

function writeStorage(key: string): void {
  try {
    window.localStorage.setItem(key, new Date().toISOString());
  } catch {
    // Không ghi được thì lần mở sau có thể hỏi lại; không chặn người dùng.
  }
}

/** Xoá dấu "đã đóng" cũ hơn 7 ngày (và khoá kiểu cũ chưa gắn người dùng) để `localStorage` không phình theo ngày. */
function pruneStorage(): void {
  try {
    const storage = window.localStorage;
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
      (key): key is string => key !== null,
    );
    for (const key of staleJournalPromptKeys(keys, currentJournalDate())) storage.removeItem(key);
  } catch {
    // Không đọc được localStorage thì cũng không có gì để dọn.
  }
}

/** Ở chế độ mock, kịch bản lấy từ `?kich-ban=` của trang đang mở; chế độ api bỏ qua. */
function hostDataSource(): DataSource {
  const raw = new URLSearchParams(window.location.search).get("kich-ban") ?? undefined;
  return getDataSource({ scenario: resolveMockScenario(raw) });
}

/**
 * Tự mở tấm nhật ký khi mở app hoặc quay lại từ nền: form tối (từ giờ nhắc tới 03:59) hoặc điền bù (từ 04:00 tới
 * giờ nhắc), theo `GET /me/journal/prompt`. Không mở ở `/nhat-ky` (trang đã có form và thẻ điền bù), khi danh mục
 * không có mục bật, hay khi người này đã đóng lời nhắc đó trên máy này (`localStorage`).
 *
 * Toàn bộ state nằm trong `JournalPromptForUser` gắn `key` theo id người dùng: đổi người dùng, hết phiên hay đăng
 * xuất thì state cũ bị bỏ hẳn, máy dùng chung không bao giờ hiện danh mục hay ngày của người trước.
 */
export function JournalPromptHost() {
  const { session } = useSession();
  const userId = journalPromptOwner(session);
  if (!userId) return null;
  return <JournalPromptForUser key={userId} userId={userId} />;
}

function JournalPromptForUser({ userId }: { userId: string }) {
  const { refresh } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState<OpenPrompt | null>(null);
  const [locked, setLocked] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const checkingRef = useRef(false);
  const openRef = useRef<OpenPrompt | null>(null);
  const pathnameRef = useRef(pathname);
  const dataSource = useMemo(() => hostDataSource(), []);
  const storageKey = useCallback(
    (prompt: Pick<OpenPrompt, "kind" | "date">) => promptStorageKey(userId, prompt.kind, prompt.date),
    [userId],
  );

  useEffect(pruneStorage, []);

  useEffect(() => {
    openRef.current = open;
  }, [open]);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const check = useCallback(async () => {
    const current = openRef.current;
    // Tấm đang mở (và chưa bị đóng ngầm khi sang `/nhat-ky`) thì không hỏi lại.
    if (checkingRef.current || (current && !readStorage(storageKey(current)))) return;
    if (pathnameRef.current.startsWith("/nhat-ky")) return;
    checkingRef.current = true;
    try {
      const prompt = await dataSource.getJournalPrompt();
      if (!prompt || readStorage(storageKey(prompt))) return;
      const [items, settings, day, suggestion] = await Promise.all([
        dataSource.getJournalItems(),
        dataSource.getJournalSettings(),
        dataSource.getJournalDay(prompt.date),
        prompt.kind === "backfill" ? dataSource.getJournalSuggestion(prompt.date) : Promise.resolve(null),
      ]);
      if (!shouldOpenJournalPrompt({ pathname: pathnameRef.current, items, day })) return;
      setProblem(null);
      setOpen(
        prompt.kind === "evening"
          ? { kind: "evening", date: prompt.date, items, day, settings }
          : { kind: "backfill", date: prompt.date, items, day, settings, suggestion, mode: "choice", prefill: null },
      );
    } catch (error) {
      // Lời nhắc là phụ: lỗi mạng hay máy chủ thì im lặng, người dùng vẫn ghi được ở tab Nhật ký.
      if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
    } finally {
      checkingRef.current = false;
    }
  }, [dataSource, refresh, storageKey]);

  useEffect(() => {
    void Promise.resolve().then(check);
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [dataSource, check]);

  const dismiss = useCallback(() => {
    const current = openRef.current;
    if (current) writeStorage(storageKey(current));
    setOpen(null);
    setLocked(false);
  }, [storageKey]);

  // Đi sang `/nhat-ky` khi tấm đang mở (ví dụ bấm tab): trang đã có form, coi như "Để sau" và ẩn tấm.
  const onJournalPage = pathname === "/nhat-ky" || pathname.startsWith("/nhat-ky/");
  useEffect(() => {
    const current = openRef.current;
    if (current && onJournalPage) writeStorage(storageKey(current));
  }, [open, onJournalPage, storageKey]);

  const closeLocked = locked || skipping;
  const onClose = () => {
    if (!closeLocked) dismiss();
  };

  const finish = (message: string | null) => {
    setOpen(null);
    setLocked(false);
    if (message) setNotice(message);
    router.refresh();
  };

  const skip = async (date: string) => {
    setSkipping(true);
    setProblem(null);
    try {
      await dataSource.skipJournalDay(date);
      finish(null);
    } catch (error) {
      if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
      setProblem(describeJournalFailure(error, "Chưa bỏ qua được ngày này. Hãy thử lại."));
    } finally {
      setSkipping(false);
    }
  };

  let sheet = null;
  if (open && !onJournalPage && !readStorage(storageKey(open))) {
    const showForm = open.kind === "evening" || open.mode === "form";
    const title =
      open.kind === "evening"
        ? journalFormTitle({
            date: open.date,
            journalDate: currentJournalDate(),
            reminderTime: open.settings.reminderTime,
          })
        : showForm
          ? `Nhật ký ngày ${fullDate(open.date)}`
          : backfillTitle(open.date);
    sheet = (
      <BottomSheet
        key={showForm ? "form" : "choice"}
        title={title}
        description={showForm ? undefined : BACKFILL_DESCRIPTION}
        closeLabel="Để sau"
        onClose={onClose}
      >
        {showForm ? (
          <JournalForm
            variant="sheet"
            date={open.date}
            items={open.items}
            day={open.day}
            prefill={open.kind === "backfill" ? open.prefill : null}
            dataSource={dataSource}
            onSaved={(saved) => finish(savedMessage(saved.date))}
            onSkipped={() => finish(null)}
            onLockedChange={setLocked}
            onLeave={dismiss}
            onUnauthorized={() => void refresh()}
          />
        ) : open.kind === "backfill" ? (
          <JournalBackfillChoices
            items={open.items}
            suggestion={open.suggestion}
            skipping={skipping}
            problem={problem}
            onFillNow={() => setOpen({ ...open, mode: "form", prefill: null })}
            onReuse={() =>
              setOpen({
                ...open,
                mode: "form",
                prefill: open.suggestion ? { fromDate: open.suggestion.date, entries: open.suggestion.entries } : null,
              })
            }
            onSkip={() => void skip(open.date)}
          />
        ) : null}
      </BottomSheet>
    );
  }

  return (
    <>
      {sheet}
      {notice ? <JournalSavedNotice floating message={notice} onDismiss={() => setNotice(null)} /> : null}
    </>
  );
}
