"use client";

import { useEffect, useState } from "react";
import { readIsStandalone } from "@/lib/pwa/display-mode";
import { ProbeButton, ProbeCard, ProbeList, UNAVAILABLE, yesNo } from "./probe-ui";

interface DisplaySnapshot {
  readonly standalone: boolean;
  readonly navigatorStandalone: string;
  readonly displayMode: string;
  readonly userAgent: string;
  readonly viewport: string;
  readonly safeArea: string;
  readonly secureContext: boolean;
  readonly serviceWorker: string;
}

/** Đo safe-area bằng một phần tử tạm có padding env(); biến CSS tự định nghĩa không tự tính ra px. */
function measureSafeArea(): string {
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)";
  document.body.append(probe);
  const style = getComputedStyle(probe);
  const value = `trên ${style.paddingTop} · phải ${style.paddingRight} · dưới ${style.paddingBottom} · trái ${style.paddingLeft}`;
  probe.remove();
  return value;
}

function describeServiceWorker(): string {
  if (!("serviceWorker" in navigator)) return "Trình duyệt không hỗ trợ";
  return navigator.serviceWorker.controller ? "Đang điều khiển trang" : "Chưa điều khiển trang";
}

function measure(): DisplaySnapshot {
  const navigatorStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  const modes = ["standalone", "fullscreen", "minimal-ui", "browser"] as const;
  return {
    standalone: readIsStandalone(),
    navigatorStandalone: navigatorStandalone === undefined ? "không có" : String(navigatorStandalone),
    displayMode: modes.find((mode) => window.matchMedia(`(display-mode: ${mode})`).matches) ?? "không khớp",
    userAgent: navigator.userAgent,
    viewport: `${window.innerWidth}×${window.innerHeight} CSS px · màn ${screen.width}×${screen.height} · DPR ${window.devicePixelRatio}`,
    safeArea: measureSafeArea(),
    secureContext: window.isSecureContext,
    serviceWorker: describeServiceWorker(),
  };
}

export function DisplayProbe() {
  const [snapshot, setSnapshot] = useState<DisplaySnapshot | null>(null);

  useEffect(() => {
    const update = () => setSnapshot(measure());
    const frame = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    navigator.serviceWorker?.addEventListener("controllerchange", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      navigator.serviceWorker?.removeEventListener("controllerchange", update);
    };
  }, []);

  return (
    <ProbeCard id="thu-hien-thi" title="Chế độ hiển thị">
      <ProbeList
        rows={[
          {
            label: "Đang chạy như",
            value: snapshot ? (snapshot.standalone ? "Ứng dụng độc lập (standalone)" : "Tab trình duyệt") : UNAVAILABLE,
          },
          { label: "navigator.standalone", value: snapshot?.navigatorStandalone ?? UNAVAILABLE },
          { label: "display-mode khớp", value: snapshot?.displayMode ?? UNAVAILABLE },
          { label: "Safe-area đo được", value: snapshot?.safeArea ?? UNAVAILABLE },
          { label: "Cửa sổ", value: snapshot?.viewport ?? UNAVAILABLE },
          { label: "Ngữ cảnh an toàn (HTTPS)", value: snapshot ? yesNo(snapshot.secureContext) : UNAVAILABLE },
          { label: "Service worker", value: snapshot?.serviceWorker ?? UNAVAILABLE },
          { label: "User agent", value: snapshot?.userAgent ?? UNAVAILABLE },
        ]}
      />
      <ProbeButton onClick={() => setSnapshot(measure())}>Đo lại</ProbeButton>
    </ProbeCard>
  );
}
