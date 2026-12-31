import type { ReactNode } from "react";

import { DataTableShell } from "@/components/shared/data-table-shell";
import { cn } from "@/lib/utils";

/**
 * Card of a «Progreso anual» tab: heading with its meta line (and an action or a
 * read-only note), then a table or a list. Mockup `card` + `card-head`.
 */
export function ProgressPanel({
  title,
  meta,
  action,
  note,
  children,
  className,
}: {
  title: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <DataTableShell className={className}>
      <section>
        <header className="space-y-1.5 border-b px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            <div className="flex flex-wrap items-center gap-3">
              {meta ? <p className="text-sm text-muted-foreground">{meta}</p> : null}
              {action}
            </div>
          </div>
          {note ? <div className="flex items-center gap-1.5 text-sm text-muted-foreground">{note}</div> : null}
        </header>
        <div className={cn("min-w-0")}>{children}</div>
      </section>
    </DataTableShell>
  );
}
