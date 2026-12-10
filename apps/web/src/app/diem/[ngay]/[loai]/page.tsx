import type { ScoreKind } from "@kinetiq/contracts";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScoreExplain } from "@/components/score-explain/score-explain";
import { SCORE_LABELS } from "@/components/score/score-state";
import { formatDate } from "@/lib/format";
import { loadScoreDay } from "@/lib/scores/load-score-day";
import { parseScoreSample } from "@/lib/scores/score-samples";
import { parseScoreDate, parseScoreKindSlug } from "@/lib/scores/score-route";

type Props = PageProps<"/diem/[ngay]/[loai]">;

/** Ngày và loại điểm từ đường dẫn; sai dạng → `null`. */
async function readRoute(params: Props["params"]): Promise<{ date: string; kind: ScoreKind } | null> {
  const { ngay, loai } = await params;
  const date = parseScoreDate(ngay);
  const kind = parseScoreKindSlug(loai);
  return date && kind ? { date, kind } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const route = await readRoute(params);
  if (!route) return {};
  return { title: `${SCORE_LABELS[route.kind]} ${formatDate(new Date(`${route.date}T12:00:00+07:00`))}` };
}

// Màn giải thích điểm `/diem/2026-12-01/hoi-phuc`. `?mau=thap | dang-hoc | tin-cay-thap | thieu-hrv |
// tran-an-toan` chọn dữ liệu mẫu khi chưa nối API (mặc định `du`).
export default async function ScoreExplainPage({ params, searchParams }: Props) {
  const route = await readRoute(params);
  if (!route) notFound();
  const { date, kind } = route;
  const sample = parseScoreSample((await searchParams).mau);
  const day = await loadScoreDay(date, { sample });
  return <ScoreExplain day={day} kind={kind} />;
}
