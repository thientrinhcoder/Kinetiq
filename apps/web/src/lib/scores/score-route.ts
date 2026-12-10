import { LocalDateSchema, type ScoreKind } from "@kinetiq/contracts";

// Đường dẫn màn giải thích điểm `/diem/[ngay]/[loai]`. Hàm thuần để dễ kiểm thử.

/** Đoạn `loai` trên đường dẫn của từng điểm. */
export const SCORE_KIND_SLUGS: Record<ScoreKind, string> = {
  recovery: "hoi-phuc",
  sleep: "giac-ngu",
  strain: "strain",
};

/** `hoi-phuc` → `recovery`; đoạn lạ (kể cả `recovery` tiếng Anh) → `null`. */
export function parseScoreKindSlug(slug: string): ScoreKind | null {
  for (const [kind, value] of Object.entries(SCORE_KIND_SLUGS) as [ScoreKind, string][]) {
    if (value === slug) return kind;
  }
  return null;
}

/** Ngày `YYYY-MM-DD` có thật trên lịch (`2026-02-30` sai); sai dạng → `null`. */
export function parseScoreDate(raw: string): string | null {
  return LocalDateSchema.safeParse(raw).success ? raw : null;
}

/** `/diem/2026-12-01/hoi-phuc`. */
export function scoreExplainHref(date: string, kind: ScoreKind): string {
  return `/diem/${date}/${SCORE_KIND_SLUGS[kind]}`;
}
