"use client";

import { useEffect, useId, useState } from "react";
import { ProbeCard, ProbeList, ProbeNote, UNAVAILABLE } from "./probe-ui";

interface ViewportSnapshot {
  readonly supported: boolean;
  readonly visual: string;
  readonly layoutHeight: number;
  readonly covered: number;
}

function px(value: number): string {
  return `${Math.round(value)} px`;
}

function measure(): ViewportSnapshot {
  const viewport = window.visualViewport;
  if (!viewport) return { supported: false, visual: "Không hỗ trợ", layoutHeight: window.innerHeight, covered: 0 };
  return {
    supported: true,
    visual: `rộng ${px(viewport.width)} · cao ${px(viewport.height)} · offsetTop ${px(viewport.offsetTop)} · pageTop ${px(viewport.pageTop)} · scale ${viewport.scale.toFixed(2)}`,
    layoutHeight: window.innerHeight,
    // Phần cửa sổ bố cục nằm ngoài vùng nhìn thấy, gần đúng chiều cao bàn phím khi bàn phím mở.
    covered: Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop),
  };
}

const INPUT_CLASS =
  "min-h-touch w-full min-w-0 rounded-sm border border-border-strong bg-surface-raised px-3 text-body text-text placeholder:text-text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export function KeyboardProbe() {
  const textId = useId();
  const numberId = useId();
  const [snapshot, setSnapshot] = useState<ViewportSnapshot | null>(null);

  useEffect(() => {
    const update = () => setSnapshot(measure());
    const frame = requestAnimationFrame(update);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <ProbeCard id="thu-ban-phim" title="Bàn phím">
      <ProbeNote>
        Chạm vào ô nhập cuối trang. Xem bàn phím có che ô nhập hay thanh điều hướng đáy không, và số
        đo dưới đây đổi thế nào khi bàn phím mở rồi đóng.
      </ProbeNote>
      <ProbeList
        rows={[
          { label: "visualViewport", value: snapshot?.visual ?? UNAVAILABLE },
          { label: "Chiều cao cửa sổ bố cục (innerHeight)", value: snapshot ? px(snapshot.layoutHeight) : UNAVAILABLE },
          {
            label: "Phần bị che (gần đúng chiều cao bàn phím)",
            value: snapshot ? (snapshot.supported ? px(snapshot.covered) : "Không đo được") : UNAVAILABLE,
          },
        ]}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor={textId} className="text-footnote text-text-muted">
          Ô nhập chữ thử
        </label>
        <input id={textId} type="text" enterKeyHint="done" placeholder="Ví dụ: Chạy nhẹ 45 phút" className={INPUT_CLASS} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={numberId} className="text-footnote text-text-muted">
          Ô nhập số thử (cân nặng, kg)
        </label>
        <input id={numberId} type="text" inputMode="decimal" placeholder="Ví dụ: 62,5" className={INPUT_CLASS} />
      </div>
    </ProbeCard>
  );
}
