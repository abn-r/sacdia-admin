import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** One card of the request detail: title (with an optional count), a line under it and an action. */
export function DetailCard({
  id,
  title,
  count,
  subline,
  action,
  children,
  className,
}: {
  id: string;
  title: string;
  count?: number;
  subline?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("min-w-0 overflow-hidden rounded-xl border bg-card", className)}>
      <header className="flex min-h-[52px] items-center justify-between gap-3 border-b px-4 py-2">
        <div className="flex min-w-0 flex-col">
          <h2 id={id} className="font-semibold text-[15px] leading-5 tracking-tight">
            {title}
            {count !== undefined ? (
              <>
                {" "}
                <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
              </>
            ) : null}
          </h2>
          {subline ? <small className="text-muted-foreground text-xs leading-4">{subline}</small> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
