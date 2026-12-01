import type { ReactNode } from "react";

// Khối dựng riêng của trang thử; không dùng components/ui (luồng khác đang dựng).

export function ProbeCard({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-lg bg-surface p-4">
      <h2 id={id} className="text-headline">
        {title}
      </h2>
      <div className="mt-2 flex flex-col gap-3">{children}</div>
    </section>
  );
}

export interface ProbeRow {
  readonly label: string;
  readonly value: ReactNode;
}

export function ProbeList({ rows }: { rows: readonly ProbeRow[] }) {
  return (
    <dl className="flex flex-col gap-2">
      {rows.map(({ label, value }) => (
        <div key={label} className="min-w-0 rounded-md bg-surface-raised p-3">
          <dt className="text-caption text-text-muted">{label}</dt>
          <dd className="mt-1 font-numeric text-body break-words text-text tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProbeNote({ children }: { children: ReactNode }) {
  return <p className="text-footnote text-text-muted">{children}</p>;
}

export function ProbeButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-touch w-full rounded-md bg-surface-raised px-4 text-headline text-text transition-transform duration-(--duration-instant) active:scale-(--press-scale) active:bg-surface-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}

export const UNAVAILABLE = "Chưa đo";

export function yesNo(value: boolean): string {
  return value ? "Có" : "Không";
}
