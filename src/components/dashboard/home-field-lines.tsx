import type { ReactNode } from "react";

/**
 * Lines inside an Inicio field (gaps, clubs that need something, sections that
 * owe the report). Long territory names never truncate: below `sm` the value
 * goes under the name; from `sm` up they share the row.
 */
export function HomeFieldLines({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-primary-track">{children}</ul>;
}

export function HomeFieldLine({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <li className="flex min-h-10 flex-col justify-center gap-0.5 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="min-w-0 font-medium break-words text-foreground">{label}</span>
      <span className="text-muted-foreground tabular-nums sm:shrink-0 sm:text-right">{value}</span>
    </li>
  );
}
