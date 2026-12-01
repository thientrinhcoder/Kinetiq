"use client";

import { useEffect, useState } from "react";
import { AddToHomeScreenSheet } from "@/components/pwa/add-to-home-screen-sheet";
import { A2HS_DISMISSED_KEY } from "@/lib/pwa/platform";
import { readStorage, removeStorage, writeStorage } from "@/lib/pwa/safe-storage";
import { ProbeButton, ProbeCard, ProbeList, UNAVAILABLE } from "./probe-ui";

export function InstallGuideProbe() {
  const [isOpen, setIsOpen] = useState(false);
  const [dismissed, setDismissed] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setDismissed(readStorage(A2HS_DISMISSED_KEY)));
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <ProbeCard id="thu-huong-dan" title="Hướng dẫn Thêm vào MH chính">
      <ProbeList
        rows={[
          {
            label: "Đã đóng hướng dẫn (kinetiq.a2hs.dismissed)",
            value: dismissed === undefined ? UNAVAILABLE : dismissed === null ? "Chưa" : "Rồi",
          },
        ]}
      />
      <ProbeButton onClick={() => setIsOpen(true)}>Mở hướng dẫn cài đặt</ProbeButton>
      <ProbeButton
        onClick={() => {
          removeStorage(A2HS_DISMISSED_KEY);
          setDismissed(readStorage(A2HS_DISMISSED_KEY));
        }}
      >
        Cho hướng dẫn tự hiện lại
      </ProbeButton>
      {isOpen ? (
        <AddToHomeScreenSheet
          onClose={() => {
            writeStorage(A2HS_DISMISSED_KEY, "1");
            setDismissed(readStorage(A2HS_DISMISSED_KEY));
            setIsOpen(false);
          }}
        />
      ) : null}
    </ProbeCard>
  );
}
