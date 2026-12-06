"use client";

import { useEffect, useState } from "react";
import { formatDate, formatTime } from "@/lib/format";
import { readStorage, removeStorage, writeStorage } from "@/lib/pwa/safe-storage";
import {
  buildExpiredCookie,
  buildSpikeCookie,
  formatAge,
  parseTimestamp,
  readCookie,
  SPIKE_PERSISTENT_COOKIE,
  SPIKE_SESSION_COOKIE,
  SPIKE_STORAGE_KEY,
} from "@/lib/pwa/spike-probes";
import { ProbeButton, ProbeCard, ProbeList, ProbeNote, UNAVAILABLE } from "./probe-ui";

interface SessionSnapshot {
  readonly now: number;
  readonly persistentCookie: string | null;
  readonly sessionCookie: string | null;
  readonly storage: string | null;
  readonly storageReadable: boolean;
}

function storageReadable(): boolean {
  try {
    return typeof window.localStorage !== "undefined";
  } catch {
    return false;
  }
}

function measure(): SessionSnapshot {
  return {
    now: Date.now(),
    persistentCookie: readCookie(document.cookie, SPIKE_PERSISTENT_COOKIE),
    sessionCookie: readCookie(document.cookie, SPIKE_SESSION_COOKIE),
    storage: readStorage(SPIKE_STORAGE_KEY),
    storageReadable: storageReadable(),
  };
}

function describe(raw: string | null, now: number): string {
  const timestamp = parseTimestamp(raw, now);
  if (timestamp === null) return "Mất (không có giá trị)";
  return `Còn · đặt lúc ${formatTime(timestamp)} ${formatDate(timestamp)} · tuổi ${formatAge(now - timestamp)}`;
}

export function SessionProbe() {
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [openedAt, setOpenedAt] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setSnapshot(measure());
    const frame = requestAnimationFrame(() => {
      setOpenedAt(Date.now());
      update();
    });
    // Mở lại app từ nền: đo lại để thấy giá trị sau khi iOS treo hoặc dừng app.
    const onVisible = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const setValues = () => {
    const value = String(Date.now());
    const secure = window.location.protocol === "https:";
    document.cookie = buildSpikeCookie({ name: SPIKE_PERSISTENT_COOKIE, value, persistent: true, secure });
    document.cookie = buildSpikeCookie({ name: SPIKE_SESSION_COOKIE, value, persistent: false, secure });
    writeStorage(SPIKE_STORAGE_KEY, value);
    setSnapshot(measure());
  };

  const clearValues = () => {
    document.cookie = buildExpiredCookie(SPIKE_PERSISTENT_COOKIE);
    document.cookie = buildExpiredCookie(SPIKE_SESSION_COOKIE);
    removeStorage(SPIKE_STORAGE_KEY);
    setSnapshot(measure());
  };

  const now = snapshot?.now ?? 0;
  return (
    <ProbeCard id="thu-phien" title="Cookie và phiên">
      <ProbeNote>
        Bấm Đặt giá trị thử, vuốt app lên để đóng hẳn khỏi bộ chuyển ứng dụng, chờ vài phút rồi mở lại
        từ màn hình chính và xem ba dòng dưới đây.
      </ProbeNote>
      <ProbeList
        rows={[
          { label: "Trang này mở lúc", value: openedAt ? `${formatTime(openedAt)} ${formatDate(openedAt)}` : UNAVAILABLE },
          { label: "Cookie bền 30 ngày (kinetiq_thu_ben)", value: snapshot ? describe(snapshot.persistentCookie, now) : UNAVAILABLE },
          { label: "Cookie phiên, không hạn (kinetiq_thu_phien)", value: snapshot ? describe(snapshot.sessionCookie, now) : UNAVAILABLE },
          {
            label: "localStorage (kinetiq.thu.phien)",
            value: snapshot ? (snapshot.storageReadable ? describe(snapshot.storage, now) : "Không đọc được") : UNAVAILABLE,
          },
        ]}
      />
      <ProbeButton onClick={setValues}>Đặt giá trị thử</ProbeButton>
      <ProbeButton onClick={clearValues}>Xoá giá trị thử</ProbeButton>
      <ProbeNote>
        Cookie ở đây do JavaScript đặt nên không thể là HttpOnly. Cookie phiên thật của Better Auth
        (HttpOnly, Secure, do máy chủ đặt) xem ở khối Phiên đăng nhập thật phía trên.
      </ProbeNote>
    </ProbeCard>
  );
}
