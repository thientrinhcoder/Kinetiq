"use client";

import { JOURNAL_LIMITS, type JournalItem, type JournalSettings } from "@kinetiq/contracts";
import { CircleAlert, Lock, Plus } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ITEMS_FULL_MESSAGE,
  enabledCountLabel,
  moveAnnouncement,
  moveItem,
  reminderTimeOptions,
} from "@/components/journal/journal-catalog-logic";
import { JournalCatalogRow } from "@/components/journal/journal-catalog-row";
import { JournalItemSheet } from "@/components/journal/journal-item-sheet";
import { NETWORK_MESSAGE, groupJournalItems } from "@/components/journal/journal-logic";
import { JournalSwitch } from "@/components/journal/journal-switch";
import { useOnline } from "@/components/journal/use-online";
import { ErrorState, LoadingState, OfflineState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; items: JournalItem[]; settings: JournalSettings };

type Editor = { mode: "add" } | { mode: "edit"; item: JournalItem };

const CHANGE_FAILED = "Chưa lưu được thay đổi. Danh mục đã trở lại như trước, hãy thử lại.";

function CatalogSkeleton() {
  return (
    <LoadingState title="Đang tải danh mục nhật ký…">
      <div className="flex flex-col gap-px overflow-hidden rounded-lg">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} shape="block" className="h-16 rounded-none" />
        ))}
      </div>
    </LoadingState>
  );
}

/** Nội dung `/toi/nhat-ky`: ba nhóm mục, thêm mục, nhắc nhật ký và câu riêng tư. */
export function JournalCatalogPanel({ scenario }: { scenario?: MockScenario }) {
  const id = useId();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const online = useOnline();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const [reordering, setReordering] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [archiving, setArchiving] = useState<JournalItem | null>(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveProblem, setArchiveProblem] = useState<string | null>(null);
  // Focus cần đặt sau lần dựng tới (không phải state: chỉ đọc trong effect, không gây dựng lại).
  const pendingFocus = useRef<{ id: string; target: "name" | "up" | "down" } | null>(null);
  const nameRefs = useRef(new Map<string, HTMLButtonElement>());
  const arrowRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    let cancelled = false;
    Promise.all([dataSource.getJournalItems(), dataSource.getJournalSettings()]).then(
      ([items, settings]) => {
        if (!cancelled) setState({ status: "ready", items, settings });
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
  }, [dataSource, attempt, refresh]);

  // Focus đi theo nút vừa bấm sau khi sắp xếp, hoặc về nút tên của mục vừa thêm.
  useEffect(() => {
    if (!pendingFocus.current) return;
    const { id: itemId, target } = pendingFocus.current;
    pendingFocus.current = null;
    if (target === "name") {
      nameRefs.current.get(itemId)?.focus();
    } else {
      const same = arrowRefs.current.get(`${itemId}:${target}`);
      const other = arrowRefs.current.get(`${itemId}:${target === "up" ? "down" : "up"}`);
      (same && !same.disabled ? same : other)?.focus();
    }
  });

  const failure = useCallback(
    (error: unknown) => {
      if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
      setProblem(isApiClientError(error) && error.kind === "network" ? NETWORK_MESSAGE : CHANGE_FAILED);
    },
    [refresh],
  );

  if (state.status === "loading") return <CatalogSkeleton />;
  if (state.status === "error") {
    return (
      <ErrorState
        layout="section"
        title="Không tải được danh mục nhật ký"
        onRetry={() => {
          setState({ status: "loading" });
          setAttempt((value) => value + 1);
        }}
      />
    );
  }

  const { items, settings } = state;
  const setItems = (next: JournalItem[]) =>
    setState((current) => (current.status === "ready" ? { ...current, items: next } : current));
  const replaceItem = (saved: JournalItem) =>
    setState((current) =>
      current.status === "ready"
        ? {
            ...current,
            items: current.items.some((i) => i.id === saved.id)
              ? current.items.map((i) => (i.id === saved.id ? saved : i))
              : [...current.items, saved],
          }
        : current,
    );

  const toggle = async (item: JournalItem, enabled: boolean) => {
    setProblem(null);
    setBusyIds((current) => new Set(current).add(item.id));
    try {
      replaceItem(await dataSource.updateJournalItem(item.id, { enabled }));
    } catch (error) {
      failure(error);
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  };

  const move = async (item: JournalItem, direction: "up" | "down") => {
    const result = moveItem(items, item.id, direction);
    if (!result) return;
    const previous = items;
    setProblem(null);
    setItems(result.items);
    pendingFocus.current = { id: item.id, target: direction };
    setAnnouncement(moveAnnouncement(item, direction, result.position));
    setReordering(true);
    try {
      await dataSource.reorderJournalItems({ ids: result.ids });
    } catch (error) {
      setItems(previous);
      setAnnouncement("");
      failure(error);
    } finally {
      setReordering(false);
    }
  };

  const saveSettings = async (next: JournalSettings) => {
    const previous = settings;
    setProblem(null);
    setState((current) => (current.status === "ready" ? { ...current, settings: next } : current));
    try {
      const saved = await dataSource.saveJournalSettings(next);
      setState((current) => (current.status === "ready" ? { ...current, settings: saved } : current));
    } catch (error) {
      setState((current) => (current.status === "ready" ? { ...current, settings: previous } : current));
      failure(error);
    }
  };

  const confirmArchive = async () => {
    if (!archiving) return;
    setArchiveBusy(true);
    setArchiveProblem(null);
    try {
      await dataSource.archiveJournalItem(archiving.id);
      setItems(items.filter((i) => i.id !== archiving.id));
      setArchiving(null);
      setEditor(null);
    } catch (error) {
      if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
      setArchiveProblem(
        isApiClientError(error) && error.kind === "network" ? NETWORK_MESSAGE : "Chưa lưu trữ được mục. Hãy thử lại.",
      );
    } finally {
      setArchiveBusy(false);
    }
  };

  const full = items.length >= JOURNAL_LIMITS.itemsMax;
  const groups = groupJournalItems(items);
  const timeId = `${id}-gio-nhac`;
  const autoId = `${id}-tu-hien`;

  return (
    <>
      {!online ? (
        <OfflineState layout="banner" description="Thay đổi danh mục cần có mạng. Có mạng lại thì thử lại." />
      ) : null}
      {problem ? (
        <p role="alert" className="flex items-start gap-2 text-footnote text-danger">
          <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
          {problem}
        </p>
      ) : null}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {groups.map((group) => {
        const headingId = `${id}-${group.category}`;
        return (
          <section key={group.category} aria-labelledby={headingId} className="flex min-w-0 flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id={headingId} className="text-headline">
                {group.label}
              </h2>
              <span className="text-footnote text-text-muted">{enabledCountLabel(group.items)}</span>
            </div>
            {group.items.length > 0 ? (
              <ul className="flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-lg bg-surface">
                {group.items.map((item, index) => (
                  <JournalCatalogRow
                    key={item.id}
                    item={item}
                    isFirst={index === 0}
                    isLast={index === group.items.length - 1}
                    busy={busyIds.has(item.id)}
                    disabled={!online || reordering}
                    onToggle={(enabled) => void toggle(item, enabled)}
                    onEdit={() => setEditor({ mode: "edit", item })}
                    onMove={(direction) => void move(item, direction)}
                    nameRef={(element) => {
                      if (element) nameRefs.current.set(item.id, element);
                      else nameRefs.current.delete(item.id);
                    }}
                    arrowRef={(direction, element) => {
                      const key = `${item.id}:${direction}`;
                      if (element) arrowRefs.current.set(key, element);
                      else arrowRefs.current.delete(key);
                    }}
                  />
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}

      <div className="flex flex-col gap-2">
        <Button
          variant="secondary"
          className="w-full"
          icon={<Plus />}
          disabled={full || !online}
          onClick={() => setEditor({ mode: "add" })}
        >
          Thêm mục
        </Button>
        <p className="text-footnote text-text-subtle">
          {full ? ITEMS_FULL_MESSAGE : `Bạn đang có ${items.length}/${JOURNAL_LIMITS.itemsMax} mục.`}
        </p>
      </div>

      <section aria-labelledby={`${id}-nhac`} className="flex min-w-0 flex-col gap-2">
        <h2 id={`${id}-nhac`} className="text-headline">
          Nhắc nhật ký
        </h2>
        <ListGroup>
          <li>
            <ListRow
              title={<label htmlFor={timeId}>Giờ nhắc nhật ký</label>}
              description="Từ giờ này tới 03:59 sáng hôm sau, mở Kinetiq sẽ thấy form nếu chưa ghi."
              trailing={
                <span className="relative flex h-11 w-24 items-center rounded-sm border border-border-strong bg-surface has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-solid has-[select:focus-visible]:outline-focus">
                  <select
                    id={timeId}
                    value={settings.reminderTime}
                    disabled={!online}
                    onChange={(event) => void saveSettings({ ...settings, reminderTime: event.target.value })}
                    className="h-full w-full appearance-none bg-transparent text-center font-numeric text-headline text-text tabular-nums outline-none disabled:text-text-subtle"
                  >
                    {reminderTimeOptions(settings.reminderTime).map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>
                </span>
              }
            />
          </li>
          <li>
            <ListRow
              title={<span id={autoId}>Tự hiện nhật ký buổi tối</span>}
              description="Tắt thì chỉ ghi khi bạn bấm Ghi nhật ký."
              trailing={
                <JournalSwitch
                  checked={settings.autoPrompt}
                  labelledBy={autoId}
                  disabled={!online}
                  onCheckedChange={(autoPrompt) => void saveSettings({ ...settings, autoPrompt })}
                />
              }
            />
          </li>
        </ListGroup>
      </section>

      <p className="flex items-start gap-2 text-footnote text-text-muted">
        <Lock aria-hidden="true" className="mt-px size-4 shrink-0" />
        Nhật ký chỉ mình bạn xem được. Mục có khoá còn được giữ kín cả khi sau này bạn chia sẻ dữ liệu với người nhà.
      </p>

      {editor ? (
        <JournalItemSheet
          key={editor.mode === "edit" ? editor.item.id : "them"}
          item={editor.mode === "edit" ? editor.item : undefined}
          dataSource={dataSource}
          locked={archiving !== null}
          onUnauthorized={() => void refresh()}
          onClose={() => setEditor(null)}
          onArchive={() => {
            if (editor.mode === "edit") {
              setArchiveProblem(null);
              setArchiving(editor.item);
            }
          }}
          onSaved={(saved) => {
            const added = editor.mode === "add";
            replaceItem(saved);
            setEditor(null);
            if (added) pendingFocus.current = { id: saved.id, target: "name" };
          }}
        />
      ) : null}

      {archiving ? (
        <ConfirmSheet
          title={`Lưu trữ mục ${archiving.name}?`}
          description={
            archiveProblem ?? "Mục không còn trong danh mục và form nhật ký. Các ngày đã ghi vẫn giữ trong lịch sử."
          }
          confirmLabel="Lưu trữ mục"
          cancelLabel="Giữ lại"
          busy={archiveBusy}
          onConfirm={() => void confirmArchive()}
          onCancel={() => setArchiving(null)}
        />
      ) : null}
    </>
  );
}
