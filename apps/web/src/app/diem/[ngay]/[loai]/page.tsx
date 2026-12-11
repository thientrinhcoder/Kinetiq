import type { ScoreDay, ScoreKind } from "@kinetiq/contracts";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScoreExplain } from "@/components/score-explain/score-explain";
import { SCORE_LABELS } from "@/components/score/score-state";
import { isApiClientError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { loadScoreDay } from "@/lib/scores/load-score-day";
import { readScoreSample } from "@/lib/scores/score-samples";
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

// Màn giải thích điểm `/diem/2026-12-01/hoi-phuc`, lấy điểm từ `GET /api/scores/:date`. `?mau=du | thap |
// dang-hoc | tin-cay-thap | thieu-hrv | tran-an-toan` dùng dữ liệu mẫu thay cho API (giá trị lạ là `du`).
export default async function ScoreExplainPage({ params, searchParams }: Props) {
  const route = await readRoute(params);
  if (!route) notFound();
  const { date, kind } = route;
  const sample = readScoreSample((await searchParams).mau);
  let day: ScoreDay;
  try {
    day = await loadScoreDay(date, { sample });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    // Cùng cách màn Hôm nay: báo lỗi tại chỗ; 401 thì lớp chặn tuyến phía trình duyệt chuyển về đăng nhập.
    return (
      <section aria-labelledby="tieu-de-diem" className="flex flex-col gap-3">
        <h1 id="tieu-de-diem" className="text-title-2">
          {SCORE_LABELS[kind]}
        </h1>
        <div role="alert" className="rounded-lg bg-surface p-4">
          <h2 className="text-headline">Chưa tải được điểm</h2>
          <p className="mt-1 text-footnote text-text-muted">{error.userMessage}</p>
        </div>
      </section>
    );
  }
  return <ScoreExplain day={day} kind={kind} />;
}
