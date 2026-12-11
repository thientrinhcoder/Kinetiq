import type { ScoreDay, ScoreKind } from "@kinetiq/contracts";
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp, Minus, type LucideIcon } from "lucide-react";
import { dayProgress, UNSCORED_REASON_LABELS, unscoredReasons, type ScoreState } from "@/components/score/score-state";
import { explainComponent, type ComponentEffect } from "@/lib/scores/explain";
import { ExplainNote, ExplainSection } from "./explain-section";

/*
 * Mục "Vì sao": lời dẫn cách tính rồi từng thành phần của điểm kèm trọng số và chiều tác động.
 * Chiều tác động có cả chữ và biểu tượng, không dùng màu xanh/đỏ (màu đó dành cho dải Hồi phục).
 */

const EFFECT_ICONS: Record<ComponentEffect, LucideIcon> = {
  up_strong: ChevronsUp,
  up: ArrowUp,
  neutral: Minus,
  down: ArrowDown,
  down_strong: ChevronsDown,
};

const INTROS: Record<ScoreKind, string> = {
  recovery: "Hồi phục so số đo đêm qua với nền 28 ngày của chính bạn. Thành phần có trọng số lớn hơn tác động nhiều hơn.",
  sleep: "Giấc ngủ là thời gian ngủ thực chia cho nhu cầu ngủ đêm đó, tối đa 100%.",
  strain: "Strain đo tải tim mạch cả ngày trên thang 0–21, từ nhịp tim so với dự trữ nhịp tim của bạn.",
};

/** "Thiếu HRV đêm qua" → "thiếu HRV đêm qua": chỉ viết thường chữ đầu, giữ chữ viết tắt. */
function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Lời thay cho danh sách thành phần khi chưa có điểm. */
function missingScoreNote(state: ScoreState): string {
  if (state.kind === "learning") {
    const days = dayProgress(state);
    return `Kinetiq đang học nền cá nhân của bạn: đã có ${days.collected}/${days.required} ngày. Từ ngày thứ 7 có điểm tạm tính, đủ ${days.required} ngày có điểm đầy đủ.`;
  }
  const reasons = unscoredReasons(state).map((reason) => lowerFirst(UNSCORED_REASON_LABELS[reason]));
  if (reasons.length > 0) {
    return `Hôm nay không tính điểm vì ${reasons.join(", ")}. Đeo đồng hồ khi ngủ để có điểm ngày mai.`;
  }
  return "Chưa có điểm cho ngày này.";
}

export function WhySection({ kind, detail, state }: { kind: ScoreKind; detail: ScoreDay[ScoreKind]; state: ScoreState }) {
  const lines = detail.components.map(explainComponent);
  const scored = detail.value !== null && state.kind !== "learning" && state.kind !== "unscored";

  return (
    <ExplainSection id="vi-sao" title="Vì sao" description={scored ? INTROS[kind] : undefined}>
      {!scored || lines.length === 0 ? (
        <ExplainNote>{scored ? "Chưa có thành phần giải thích cho điểm này." : missingScoreNote(state)}</ExplainNote>
      ) : (
        <ul className="flex min-w-0 flex-col">
          {lines.map((line, index) => {
            const Icon = line.effect ? EFFECT_ICONS[line.effect] : null;
            const meta = [line.weight, line.contribution ? `đóng góp ${line.contribution}` : null].filter(Boolean).join(" · ");
            return (
              <li
                key={`${line.key}-${index}`}
                data-component={line.key}
                className={index > 0 ? "flex min-w-0 flex-col gap-1 border-t border-border px-4 py-3" : "flex min-w-0 flex-col gap-1 px-4 py-3"}
              >
                <p className="text-body text-text">{line.sentence}</p>
                {line.effectLabel || meta ? (
                  <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-footnote text-text-muted">
                    {line.effectLabel ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-text">
                        {Icon ? <Icon aria-hidden="true" strokeWidth={2.25} className="size-4 shrink-0" /> : null}
                        {line.effectLabel}
                      </span>
                    ) : null}
                    {meta ? <span className="font-numeric tabular-nums">{meta}</span> : null}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </ExplainSection>
  );
}
