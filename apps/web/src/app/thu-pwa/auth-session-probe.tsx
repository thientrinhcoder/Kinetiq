"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getAuthClient } from "@/lib/auth";
import { signInHref } from "@/lib/auth/route-guard";
import type { SessionResult } from "@/lib/auth/types";
import { DATA_SOURCE_KIND } from "@/lib/data-source";
import { formatDate, formatTime } from "@/lib/format";
import { readIsStandalone } from "@/lib/pwa/display-mode";
import { ProbeButton, ProbeCard, ProbeList, ProbeNote, UNAVAILABLE, yesNo } from "./probe-ui";

interface AuthSnapshot {
  readonly checkedAt: number;
  readonly result: SessionResult;
  readonly standalone: boolean;
  /** Cookie phiên đọc được bằng JavaScript: phải là `false` vì cookie là HttpOnly. */
  readonly sessionCookieVisible: boolean;
  /** Số khoá `kinetiq*` trong sessionStorage: phải là 0 vì phiên không dựa vào đó. */
  readonly sessionStorageKeys: number | null;
}

/** Tên cookie phiên của Better Auth (`kinetiq.session_token`, có tiền tố `__Secure-` khi HTTPS). */
export function hasReadableSessionCookie(cookieHeader: string): boolean {
  return cookieHeader.split(";").some((part) => part.trim().split("=")[0]?.endsWith("kinetiq.session_token"));
}

function countKinetiqSessionKeys(): number | null {
  try {
    let count = 0;
    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      if (window.sessionStorage.key(index)?.startsWith("kinetiq")) count += 1;
    }
    return count;
  } catch {
    return null;
  }
}

/** Lời cho kết quả `GET /api/me`. */
export function describeSession(result: SessionResult): string {
  switch (result.kind) {
    case "authenticated":
      return "Đã đăng nhập";
    case "anonymous":
      return "Chưa đăng nhập (401)";
    case "offline":
      return "Ngoại tuyến, chưa kiểm được";
    case "unavailable":
      return result.status ? `Máy chủ lỗi (${result.status})` : "Máy chủ lỗi";
  }
}

async function measure(): Promise<AuthSnapshot> {
  const result = await getAuthClient().getSession();
  return {
    checkedAt: Date.now(),
    result,
    standalone: readIsStandalone(),
    sessionCookieVisible: hasReadableSessionCookie(document.cookie),
    sessionStorageKeys: countKinetiqSessionKeys(),
  };
}

/**
 * Phiên đăng nhập thật qua `GET /api/me` (chế độ mock: phiên giả). Dùng để kiểm trên iPhone: đăng
 * nhập, đóng hẳn PWA rồi mở lại, phiên vẫn còn.
 */
export function AuthSessionProbe() {
  const [snapshot, setSnapshot] = useState<AuthSnapshot | null>(null);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async () => {
    setChecking(true);
    try {
      setSnapshot(await measure());
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const update = () =>
      void measure().then((value) => {
        if (!cancelled) setSnapshot(value);
      });
    update();
    // Mở lại app từ nền: kiểm lại phiên.
    const onVisible = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const user = snapshot?.result.kind === "authenticated" ? snapshot.result.user : null;
  return (
    <ProbeCard id="thu-phien-that" title="Phiên đăng nhập thật">
      <ProbeNote>
        Đăng nhập, vuốt app lên để đóng hẳn khỏi bộ chuyển ứng dụng, mở lại từ màn hình chính và xem dòng
        Trạng thái phiên. Phiên chỉ nằm ở cookie HttpOnly 30 ngày do máy chủ đặt.
      </ProbeNote>
      <ProbeList
        rows={[
          { label: "Trạng thái phiên (GET /api/me)", value: snapshot ? describeSession(snapshot.result) : UNAVAILABLE },
          { label: "Tài khoản", value: user ? `${user.email} · ${user.role === "admin" ? "Admin" : "Thành viên"}` : "—" },
          { label: "Đã có passkey (hasPasskey)", value: user ? yesNo(user.hasPasskey) : "—" },
          { label: "Phải đổi mật khẩu (mustChangePassword)", value: user ? yesNo(user.mustChangePassword) : "—" },
          { label: "Chạy như app đã cài (standalone)", value: snapshot ? yesNo(snapshot.standalone) : UNAVAILABLE },
          {
            label: "JavaScript đọc được cookie phiên",
            value: snapshot ? (snapshot.sessionCookieVisible ? "Có (sai: cookie phải là HttpOnly)" : "Không (đúng: HttpOnly)") : UNAVAILABLE,
          },
          {
            label: "Khoá kinetiq trong sessionStorage",
            value: snapshot ? (snapshot.sessionStorageKeys === null ? "Không đọc được" : String(snapshot.sessionStorageKeys)) : UNAVAILABLE,
          },
          { label: "Nguồn dữ liệu", value: DATA_SOURCE_KIND },
          {
            label: "Kiểm lúc",
            value: snapshot ? `${formatTime(snapshot.checkedAt)} ${formatDate(snapshot.checkedAt)}` : UNAVAILABLE,
          },
        ]}
      />
      <ProbeButton onClick={() => void check()}>{checking ? "Đang kiểm…" : "Kiểm lại phiên"}</ProbeButton>
      {snapshot?.result.kind === "anonymous" ? (
        <Link
          href={signInHref("/thu-pwa")}
          className="flex min-h-touch w-full items-center justify-center rounded-md bg-surface-raised px-4 text-headline text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Đăng nhập rồi quay lại đây
        </Link>
      ) : null}
    </ProbeCard>
  );
}
