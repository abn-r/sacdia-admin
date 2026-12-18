"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type CatalogMobileItem = {
  key: string | number;
  /** Line 1: the name. */
  title: ReactNode;
  /** Line 2: the secondary facts, already joined. */
  subtitle?: ReactNode;
  /** Right edge of line 1: the status chip or a count. */
  trailing?: ReactNode;
  /** The row menu. */
  actions?: ReactNode;
  /** Tapping the row opens the edit dialog (same as «Editar»). */
  onOpen?: (() => void) | undefined;
};

/**
 * The phone version of a catalog table: one row per record, name on the first
 * line and the key secondary fields on the second; tapping it opens the
 * editor and the menu sits at the edge. Rows are at least 44 px tall.
 */
export function CatalogMobileList({ label, items, className }: { label: string; items: CatalogMobileItem[]; className?: string }) {
  return (
    <ul aria-label={label} className={cn("md:hidden", className)}>
      {items.map((item) => (
        <li key={item.key} className="flex min-h-14 items-center gap-1 border-b last:border-b-0">
          {item.onOpen ? (
            <button
              type="button"
              onClick={item.onOpen}
              className="flex min-h-14 min-w-0 flex-1 flex-col justify-center gap-0.5 py-2 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <MobileLines item={item} />
            </button>
          ) : (
            <div className="flex min-h-14 min-w-0 flex-1 flex-col justify-center gap-0.5 py-2">
              <MobileLines item={item} />
            </div>
          )}
          {item.actions ? <div className="shrink-0 [&_button]:size-11">{item.actions}</div> : null}
        </li>
      ))}
    </ul>
  );
}

function MobileLines({ item }: { item: CatalogMobileItem }) {
  return (
    <>
      <span className="flex min-w-0 items-center justify-between gap-3">
        <b className="min-w-0 truncate text-sm font-medium">{item.title}</b>
        {item.trailing ? <span className="shrink-0">{item.trailing}</span> : null}
      </span>
      {item.subtitle ? <small className="block min-w-0 truncate text-[13px] text-muted-foreground">{item.subtitle}</small> : null}
    </>
  );
}
