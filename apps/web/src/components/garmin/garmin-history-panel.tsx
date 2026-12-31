"use client";

import type { GarminHistory, HistoryLoad, HistoryLoadOption, HistoryLoadRange } from "@kinetiq/contracts";
import { CircleCheck, History, Pause, Play, X } from "lucide-react";
import { useId, useState } from "react";
import { AuthNotice } from "@/components/auth/auth-notice";
import { focusRingInset } from "@/components/ui/interaction";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatSyncMoment, GarminBackfillProgress } from "./garmin-connect-result";

const RANGE_LABELS: Readonly<Record<HistoryLoadRange, string>> = { "3m": "3 tháng", "1y": "1 năm", "2y": "2 năm" };

/** `03/10/2026` từ khoá ngày Việt Nam `2026-10-03`. */
const dateText = (key: string): string => formatDate(new Date(`${key}T00:00:00+07:00`));

/** Thời gian nạp nói thẳng: `khoảng 20 phút` khi một phần là xong, không thì số đêm. */
export function historyDurationText(option: Pick<HistoryLoadOption, "estimatedMinutes" | "estimatedNights">): string {
  if (option.estimatedNights === 0) return `khoảng ${option.estimatedMinutes} phút`;
  return `khoảng ${option.estimatedNights} đêm`;
}

/** Dòng dưới thanh tiến độ: đang làm gì và khi nào chạy tiếp. */
/** Đã tới giờ nạp khúc tiếp nhưng máy chủ chưa kịp bắt đầu, như ngay sau khi bấm Nạp tiếp. */
export const isHistoryRunDue = (load: HistoryLoad, now: number = Date.now()): boolean =>
  load.status === "pending" && load.daysLoaded > 0 && load.nextRunAt !== null && new Date(load.nextRunAt).getTime() <= now;

export function historyLoadStatusText(load: HistoryLoad, now: number = Date.now()): string {
  switch (load.status) {
    case "running":
      return "Đang nạp, từ ngày mới về ngày cũ. Bạn có thể đóng ứng dụng.";
    case "pending":
      if (load.lastError && load.nextRunAt) return `${load.lastError} Kinetiq thử lại lúc ${formatSyncMoment(load.nextRunAt)}.`;
      if (isHistoryRunDue(load, now)) return "Sắp nạp tiếp. Bạn có thể đóng ứng dụng.";
      return load.nextRunAt && load.daysLoaded > 0
        ? `Nạp tiếp lúc ${formatSyncMoment(load.nextRunAt)}. Bạn có thể đóng ứng dụng.`
        : "Sắp bắt đầu nạp.";
    case "paused":
      return "Đang tạm dừng. Dữ liệu đã nạp vẫn giữ nguyên.";
    case "cancelled":
      return "Đã huỷ. Dữ liệu đã nạp vẫn giữ nguyên.";
    case "failed":
      return load.lastError ?? "Việc nạp dừng vì lỗi. Dữ liệu đã nạp vẫn giữ nguyên.";
    case "done":
      return load.sourceExhausted
        ? "Đã dừng: 28 ngày liền trước đó Garmin không có dữ liệu. Nếu trước nữa bạn có đeo đồng hồ, hãy chọn khoảng để nạp tiếp."
        : "Đã nạp xong. Điểm các ngày cũ được tính lại sau ít phút.";
  }
}

/** Còn việc đang chờ hoặc đang chạy: màn hỏi lại định kỳ. */
export const isHistoryLoading = (history: GarminHistory | null): boolean =>
  history?.load?.status === "pending" || history?.load?.status === "running";

export type GarminHistoryAction = "start" | "pause" | "resume" | "cancel";

export interface GarminHistoryPanelProps {
  history: GarminHistory;
  /** Yêu cầu đang gửi; mọi nút khác tắt. */
  busy: GarminHistoryAction | null;
  /** Lời lỗi của yêu cầu gần nhất. */
  error: string | null;
  onStart: (range: HistoryLoadRange) => void;
  onAction: (action: Exclude<GarminHistoryAction, "start">) => void;
}

/**
 * Mục "Dữ liệu cũ hơn" ở `/toi/garmin`: chọn khoảng rồi mới gọi Garmin, xem tiến độ, tạm dừng, nạp tiếp, huỷ.
 * Không bao giờ tự bắt đầu; lần nạp đầu chưa xong thì không dựng mục.
 */
export function GarminHistoryPanel({ history, busy, error, onStart, onAction }: GarminHistoryPanelProps) {
  const id = useId();
  const [picked, setPicked] = useState<HistoryLoadRange | null>(null);
  const { load, options, loadedFrom } = history;
  if (history.blockedBy !== null || loadedFrom === null) return null;

  const stopped = load?.status === "paused" || load?.status === "failed";
  const open = isHistoryLoading(history) || stopped;
  const choice = options.find((option) => option.range === picked) ?? options[0];

  return (
    <section aria-labelledby={`${id}-tieu-de`} data-slot="garmin-history" className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={`${id}-tieu-de`} className="text-headline text-text">
          Dữ liệu cũ hơn
        </h2>
        <p className="text-footnote text-text-muted">Kinetiq đang có dữ liệu từ {dateText(loadedFrom)}.</p>
      </div>

      {open && load ? (
        <>
          <GarminBackfillProgress daysLoaded={load.daysLoaded} daysTotal={load.daysTotal} failed={stopped} />
          <p role="status" className="text-footnote text-text-muted">
            {historyLoadStatusText(load)}
          </p>
          <div className="flex min-w-0 flex-wrap gap-2">
            {stopped ? (
              <Button variant="secondary" size="sm" icon={<Play />} loading={busy === "resume"} loadingText="Đang mở lại…" disabled={busy !== null} onClick={() => onAction("resume")}>
                Nạp tiếp
              </Button>
            ) : (
              <Button variant="secondary" size="sm" icon={<Pause />} loading={busy === "pause"} loadingText="Đang dừng…" disabled={busy !== null} onClick={() => onAction("pause")}>
                Tạm dừng
              </Button>
            )}
            <Button variant="ghost" size="sm" icon={<X />} loading={busy === "cancel"} loadingText="Đang huỷ…" disabled={busy !== null} onClick={() => onAction("cancel")}>
              Huỷ nạp
            </Button>
          </div>
        </>
      ) : (
        <>
          {load ? (
            <p role="status" className="flex min-w-0 items-start gap-2 text-footnote text-text">
              <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-text-muted" />
              {historyLoadStatusText(load)}
            </p>
          ) : null}
          {choice ? (
            <>
              <div role="radiogroup" aria-label="Khoảng muốn nạp" className="flex min-w-0 flex-col gap-1">
                {options.map((option) => (
                  <label
                    key={option.range}
                    className={cn(
                      "flex min-h-touch min-w-0 cursor-pointer items-center gap-3 rounded-md bg-surface-raised px-3 py-2",
                      "has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-focus",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-khoang`}
                      value={option.range}
                      checked={option.range === choice.range}
                      onChange={() => setPicked(option.range)}
                      className={cn("size-5 shrink-0 accent-action", focusRingInset)}
                    />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-body text-text">{RANGE_LABELS[option.range]}</span>
                      <span className="text-caption text-text-muted">
                        Từ {dateText(option.from)}, {historyDurationText(option)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="text-footnote text-text-muted">
                Garmin chỉ cho đọc chậm. Kinetiq nạp 28 ngày đầu ngay, mất khoảng 9 phút; phần còn lại nạp mỗi đêm từ 23 giờ
                tới 5 giờ, khoảng 3 tháng một đêm. Điểm các ngày cũ được tính lại sau mỗi phần. Tạm dừng hoặc huỷ lúc nào cũng được.
              </p>
              <Button className="w-full" icon={<History />} loading={busy === "start"} loadingText="Đang bắt đầu…" disabled={busy !== null} onClick={() => onStart(choice.range)}>
                {`Nạp ${RANGE_LABELS[choice.range]} dữ liệu`}
              </Button>
            </>
          ) : (
            <p className="text-footnote text-text-muted">Đã có đủ 2 năm, khoảng dài nhất Kinetiq nạp từ Garmin.</p>
          )}
        </>
      )}
      {error ? <AuthNotice tone="danger" title="Chưa thực hiện được" description={error} /> : null}
    </section>
  );
}
