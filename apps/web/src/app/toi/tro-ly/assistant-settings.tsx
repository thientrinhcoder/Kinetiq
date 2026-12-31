"use client";

import { ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useOnline } from "@/components/journal/use-online";
import { ErrorState, LoadingState, OfflineState } from "@/components/states";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { keySavedMessage } from "./ai-settings-logic";
import { CoachProfileCard } from "./coach-profile-card";
import { ConsentCard } from "./consent-card";
import { MemoriesCard } from "./memories-card";
import { SourceCard } from "./source-card";
import { useLoaded } from "./use-loaded";

export interface AssistantSettingsProps {
  scenario?: MockScenario;
  keyHref: string;
  /** Vừa lưu khoá ở `/toi/tro-ly/khoa` (`?da-luu=khoa`). */
  keyJustSaved: boolean;
  assistantHref: string;
  fromAssistant: boolean;
}

export function AssistantSettings({ scenario, keyHref, keyJustSaved, assistantHref, fromAssistant }: AssistantSettingsProps) {
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const settings = useLoaded(() => dataSource.getAiSettings());
  const profile = useLoaded(() => dataSource.getAiCoachProfile());
  const memories = useLoaded(() => dataSource.getAiMemories());
  const offline = !useOnline();
  const [showSaved, setShowSaved] = useState(keyJustSaved);
  const ready = settings.state.status === "ready";

  // Các thẻ chỉ có sau khi tải xong nên trình duyệt chưa cuộn tới neo được. Bỏ `da-luu` để tải lại không báo lần nữa.
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView();
    if (url.searchParams.has("da-luu")) {
      url.searchParams.delete("da-luu");
      window.history.replaceState(null, "", url);
    }
  }, [ready]);

  if (settings.state.status === "loading") {
    return (
      <LoadingState title="Đang tải cài đặt trợ lý…">
        <div className="flex flex-col gap-3">
          <Skeleton shape="block" className="h-64" />
          <Skeleton shape="block" className="h-44" />
          <Skeleton shape="block" className="h-40" />
        </div>
      </LoadingState>
    );
  }
  if (settings.state.status === "error") {
    return (
      <ErrorState
        layout="page"
        title="Không tải được cài đặt trợ lý"
        onRetry={() => {
          settings.reload();
          if (profile.state.status === "error") profile.reload();
          if (memories.state.status === "error") memories.reload();
        }}
      />
    );
  }

  const value = settings.state.value;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      {offline ? (
        <OfflineState layout="banner" description="Đang xem cài đặt đã lưu. Cần mạng để thay đổi." />
      ) : null}
      <ConsentCard
        settings={value}
        dataSource={dataSource}
        offline={offline}
        onSaved={settings.set}
        assistantHref={assistantHref}
        fromAssistant={fromAssistant}
      />
      <SourceCard
        settings={value}
        dataSource={dataSource}
        offline={offline}
        onSaved={settings.set}
        keyHref={keyHref}
        savedMessage={showSaved ? keySavedMessage(value) : null}
        onDismissSaved={() => setShowSaved(false)}
      />
      <CoachProfileCard
        state={profile.state}
        dataSource={dataSource}
        offline={offline}
        onSaved={profile.set}
        onRetry={profile.reload}
      />
      <ListGroup label="Hồ sơ an toàn">
        <li>
          <ListRow
            icon={<ShieldCheck />}
            title="Giới hạn khi tập"
            description="Thuốc, bệnh nền, chấn thương. Trợ lý dùng cùng hồ sơ này."
            href="/toi#gioi-han"
          />
        </li>
      </ListGroup>
      <MemoriesCard
        state={memories.state}
        dataSource={dataSource}
        offline={offline}
        onChanged={memories.set}
        onRetry={memories.reload}
      />
    </div>
  );
}
